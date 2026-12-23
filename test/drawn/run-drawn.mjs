// Runs the drawn-chart call's browser tests (drawn-cases.js) in headless Chromium and prints one line per test.
//
// Usage: node test/drawn/run-drawn.mjs --chartjs <path to chart.umd.js> [--port 9611] [--playwright <folder holding node_modules/playwright>]
//
// - Chart.js: the 4.5.1 UMD build (https://cdn.jsdelivr.net/npm/chart.js@4.5.1/dist/chart.umd.js). The runner checks its SHA-256 and stops
//   if it is another file: the call is proven on that release only.
// - Playwright is NOT a dependency of this library and is never installed into it. Point --playwright at a folder that already has it
//   (default: the PLAYWRIGHT_HOME environment variable, else %LOCALAPPDATA%\claude-a11y-sr). Headless: no window opens.
// - It serves this library's own files on 127.0.0.1 and stops its server when it ends. Exit 0 when every test passes, 1 when one fails,
//   2 when it cannot run.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const PROVEN_SHA = "ecc3cd1eeb8c34d2178e3f59fd63ec5a3d84358c11730af0b9958dc886d7652a";
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []));
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const port = Number(args.port || 9611);
const home = args.playwright || process.env.PLAYWRIGHT_HOME || (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "claude-a11y-sr") : null);

if (!args.chartjs || !fs.existsSync(args.chartjs)) {
  console.error("Give --chartjs <path to chart.umd.js 4.5.1>.");
  process.exit(2);
}
const chartBytes = fs.readFileSync(args.chartjs);
const sha = crypto.createHash("sha256").update(chartBytes).digest("hex");
if (sha !== PROVEN_SHA) {
  console.error(`This chart.umd.js (SHA-256 ${sha}) is not the Chart.js 4.5.1 build the call was proven on.`);
  process.exit(2);
}
let chromium;
try {
  ({ chromium } = createRequire(path.join(home, "package.json"))("playwright"));
} catch (err) {
  console.error(`Playwright was not found in ${home}. Give --playwright <folder>.`);
  process.exit(2);
}

// Only these paths are served: the page, the cases, Chart.js and the library's source files.
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost").pathname;
  let file = null;
  if (url === "/chart.umd.js") file = path.resolve(args.chartjs);
  else if (/^\/src\/[a-z0-9-]+\.js$/.test(url) || /^\/test\/drawn\/[a-z0-9-]+\.(js|html)$/.test(url)) file = path.join(root, url);
  if (!file || !fs.existsSync(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)], "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));

let failed = 0;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/test/drawn/drawn.html`);
  const results = await page.evaluate(() => window.drawnTests());
  for (const r of results) {
    if (!r.ok) failed += 1;
    console.log(`${r.ok ? "ok    " : "FAILED"} ${r.name}${r.ok ? "" : `\n       ${r.detail}`}`);
  }
  if (errors.length) {
    failed += errors.length;
    for (const e of errors) console.log(`FAILED page error: ${e}`);
  }
  console.log(`drawn tests: ${results.length - failed + errors.length} of ${results.length} passed, ${failed} failed (Chart.js 4.5.1, headless ${browser.version()})`);
} finally {
  if (browser) await browser.close();
  server.close();
}
process.exitCode = failed > 0 ? 1 : 0;
