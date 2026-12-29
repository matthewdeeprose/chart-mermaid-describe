// The drawn-chart call's reading of a colour string the shared reader does not know, and of a title given by a function. Node has no canvas
// and no chart, so the parts are read off the built source and run against a canvas stand-in that reads a fixed set of strings. The whole
// call on drawn charts is proven in a browser (test/drawn/run-drawn.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const source = readFileSync(new URL("../src/chartjs-drawn.js", import.meta.url), "utf8").replace(/\r/g, "");

// One declaration of the source, as written: a function down to its closing brace, or a constant down to the semicolon that ends it.
function declared(pattern) {
  const match = source.match(pattern);
  assert.ok(match, `not found in chartjs-drawn.js: ${pattern}`);
  return match[0];
}
const PARTS = [
  declared(/^  const alphaOf = [\s\S]*?\n  };$/m),
  declared(/^  function canvasAlphaOf\([\s\S]*?\n  }$/m),
  declared(/^  const isUnread = .*;$/m),
  declared(/^  const isPaint = .*;$/m),
  declared(/^  function colourKey\([\s\S]*?\n  }$/m),
  declared(/^  function withDrawnTitle\([\s\S]*?\n  }$/m),
].join("\n");

// The strings the stand-in canvas reads, each with the opacity (0 to 255) of a pixel painted in it.
const CANVAS_READS = { "#000001": 255, "#000002": 255, "oklch(0.55 0.15 250)": 255, "oklch(0.55 0.15 250 / 0)": 0, "color-mix(in srgb, blue, black)": 255 };

function load() {
  const painted = [];
  let style = "#000000";
  const probe = {
    get fillStyle() { return style; },
    set fillStyle(value) { if (value in CANVAS_READS) style = value; },
    clearRect() {},
    fillRect() { painted.push(style); },
    getImageData: () => ({ data: [0, 0, 0, CANVAS_READS[style]] }),
  };
  const document = { createElement: () => ({ getContext: () => probe }) };
  const make = new Function("readCore", "document", `let colourProbe = null;\n${PARTS}\nreturn { alphaOf, isPaint, withDrawnTitle };`);
  return { ...make(() => require("../src/chartjs-read.js"), document), painted };
}

test("a colour string the shared reader does not know takes the opacity of the pixel a canvas paints in it", () => {
  const { alphaOf, isPaint } = load();
  assert.equal(alphaOf("oklch(0.55 0.15 250)"), 1);
  assert.equal(alphaOf("oklch(0.55 0.15 250 / 0)"), 0);
  assert.equal(alphaOf("color-mix(in srgb, blue, black)"), 1);
  assert.equal(isPaint("oklch(0.55 0.15 250)"), false);
});

test("a string a canvas cannot read is never painted with the colour before it, and is treated as a paint", () => {
  const { alphaOf, isPaint, painted } = load();
  assert.equal(alphaOf("oklch(0.55 0.15 250)"), 1);
  const before = painted.length;
  assert.equal(alphaOf("notacolour"), null);
  assert.equal(painted.length, before);
  assert.equal(isPaint("notacolour"), true);
  assert.equal(isPaint(""), true);
  // A string the shared reader reads is not a paint, whatever the canvas makes of it.
  assert.equal(isPaint("transparent"), false);
  assert.equal(isPaint("#ff0000"), false);
  assert.equal(isPaint({ addColorStop() {} }), true);
  assert.equal(isPaint(undefined), false);
});

const titled = (text) => ({ type: "bar", data: { labels: ["Mon", "Tue"], datasets: [{ label: "Sales", data: [3, 5] }] }, options: { plugins: { title: { display: true, text } } } });
const drawnWith = (text) => ({ titleBlock: { options: { text } } });

test("a title given by a function is replaced by the string Chart.js drew, without changing the config given", () => {
  const { withDrawnTitle } = load();
  const made = () => "Sales by day";
  const config = titled(made);
  assert.deepEqual(withDrawnTitle(drawnWith("Sales by day"), config), titled("Sales by day"));
  assert.equal(config.options.plugins.title.text, made);
  assert.deepEqual(withDrawnTitle(drawnWith(""), config), titled(""));
});

test("a title is left alone where the drawn block holds no string, or where no function gave it", () => {
  const { withDrawnTitle } = load();
  const config = titled(() => 1);
  for (const text of [["Sales", "by day"], 2024, undefined]) assert.equal(withDrawnTitle(drawnWith(text), config), config);
  assert.equal(withDrawnTitle({}, config), config);
  const written = titled("As written");
  assert.equal(withDrawnTitle(drawnWith("Other"), written), written);
});

test("describe(config) still refuses a title given by a function", () => {
  assert.deepEqual(lib.chartjs.describe(titled(() => "Sales by day")), { supported: false, reason: "invalid-config" });
});
