// A gradient or a pattern is never, on its own, a reason to say a series does not show: the option reading in src/chartjs-drawn.js counts it
// as drawn and the pixel check judges the picture. Node has no canvas, so checkMarks and paleMarks are reached on a fake chart, through a
// copy of the source with the two added to its exports. Drawn charts: test/drawn/run-drawn.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file = fileURLToPath(new URL("../src/chartjs-drawn.js", import.meta.url));
const source = readFileSync(file, "utf8").replace("  const api = {", "  const api = {\n    checkMarks,\n    paleMarks,");
const module_ = { exports: {} };
new Function("module", "require", source)(module_, createRequire(file));
const { checkMarks, paleMarks } = module_.exports;

const GRADIENT = { addColorStop() {} };
const PATTERN = { setTransform() {} };
const CLEAR = "rgba(0,0,0,0)";
const DATA = [10, 30, 20];
const POINT = { radius: 0, pointStyle: "circle", borderWidth: 1, borderColor: CLEAR, backgroundColor: CLEAR };

function chartOf(type, { line = {}, point = {}, bar = {} } = {}) {
  const data = DATA.map((y, i) => (type === "bar" ? { x: 50 + i * 80, y: 200 - y * 4, base: 200, width: 40, height: y * 4, skip: false, options: {} } : { x: 50 + i * 80, y: 200 - y * 4, skip: false, options: {} }));
  const own = type === "bar" ? { borderWidth: 0, borderColor: CLEAR, backgroundColor: CLEAR, ...bar } : { ...POINT, ...point };
  const meta = {
    type,
    data,
    vScale: { axis: "y" },
    dataset: { segments: [], options: {} },
    controller: {
      options: { showLine: type === "line" },
      getStyle: (index) => (index === undefined ? { borderWidth: 3, borderColor: CLEAR, backgroundColor: CLEAR, fill: false, ...line } : own),
      getParsed: (index) => ({ x: index, y: DATA[index] }),
    },
  };
  return { config: { data: { datasets: [{}] } }, options: { plugins: {} }, getDatasetMeta: () => meta, isDatasetVisible: () => true };
}

const claims = { family: "cartesian", model: { orientation: "vertical", series: [{ values: DATA }] } };
const scatterClaims = { family: "scatter", model: { orientation: "vertical" }, shape: { series: [{ joined: false, points: DATA.map((y, x) => ({ x, y })) }] } };
const notSeen = (chart, using = claims) => checkMarks(chart, using).filter((d) => d.kind === "series-not-seen").length;

test("a line with no dots in a gradient or a pattern is not said to draw nothing", () => {
  assert.equal(notSeen(chartOf("line", { line: { borderColor: GRADIENT } })), 0);
  assert.equal(notSeen(chartOf("line", { line: { borderColor: PATTERN } })), 0);
});

test("a filled area in a gradient under a clear line is not said to draw nothing", () => {
  assert.equal(notSeen(chartOf("line", { line: { fill: true, backgroundColor: GRADIENT } })), 0);
});

test("bars and points filled with a gradient are not said to draw nothing", () => {
  assert.equal(notSeen(chartOf("bar", { bar: { backgroundColor: GRADIENT } })), 0);
  assert.equal(notSeen(chartOf("bar", { bar: { backgroundColor: PATTERN } })), 0);
  assert.equal(notSeen(chartOf("line", { point: { radius: 3, backgroundColor: GRADIENT } }), scatterClaims), 0);
});

test("a clear colour, a line 0 wide and a gradient point with no radius are still said to draw nothing", () => {
  assert.equal(notSeen(chartOf("line")), 1);
  assert.equal(notSeen(chartOf("bar")), 1);
  assert.equal(notSeen(chartOf("line", { line: { borderColor: GRADIENT, borderWidth: 0 } })), 1);
  assert.equal(notSeen(chartOf("line", { point: { radius: 0, backgroundColor: GRADIENT } }), scatterClaims), 1);
});

test("a gradient series is listed for the pixel check to judge by the picture, and is not counted as pale by its option", () => {
  const chart = chartOf("line", { line: { borderColor: GRADIENT } });
  chart.getDatasetMeta().dataset.options = { borderWidth: 3, borderColor: GRADIENT };
  const pale = paleMarks(chart);
  assert.deepEqual([...pale.paints], [0]);
  assert.deepEqual([...pale.series], []);
});
