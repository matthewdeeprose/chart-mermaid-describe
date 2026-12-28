// A series written `type: "line"` on a scatter chart, the usual way to draw a best-fit line. Where Chart.js draws it as a scatter
// series with `showLine: true`, it is described in that chart's words. Where it draws something else, it is refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const REFUSED = { supported: false, reason: "unsupported-series-type" };
const points = (extra = {}) => ({ label: "Students", data: [{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 5 }, { x: 4, y: 9 }], backgroundColor: "#c00000", borderColor: "#c00000", ...extra });
const fit = (extra = {}) => ({ type: "line", label: "Best fit", data: [{ x: 1, y: 2 }, { x: 4, y: 8 }], backgroundColor: "#0000c0", borderColor: "#0000c0", ...extra });
const chart = (datasets, options) => ({ type: "scatter", data: { datasets }, ...(options === undefined ? {} : { options }) });

/** The same chart with each `line` series written as a scatter series with a line. */
const twin = (config) => {
  const copy = structuredClone(config);
  for (const series of copy.data.datasets) {
    if (series.type !== "line") continue;
    delete series.type;
    if (series.showLine === undefined) series.showLine = true;
  }
  return copy;
};
const sameAsTwin = (config, name) => {
  const expected = describe(twin(config));
  assert.equal(expected.supported, true, `${name}: the twin is described`);
  assert.deepEqual(describe(config), expected, name);
  return expected;
};

test("a line series on a scatter chart is described as the scatter series with a line that it draws", () => {
  const titled = { scales: { x: { title: { display: true, text: "Hours" } }, y: { title: { display: true, text: "Marks" } } } };
  const cases = {
    "a best-fit line": chart([points(), fit()]),
    "with no points on the line": chart([points(), fit({ pointRadius: 0 })]),
    dashed: chart([points(), fit({ borderDash: [6, 4] })], titled),
    "with an order set": chart([points(), fit({ order: -1 })]),
    "with showLine said": chart([points(), fit({ showLine: true })]),
    "two line series": chart([points(), fit(), fit({ label: "Other fit", data: [{ x: 1, y: 3 }, { x: 4, y: 7 }], borderColor: "#006000", backgroundColor: "#006000" })]),
    "listed first, the x scale set": chart([fit(), points()], { scales: { x: { type: "linear" } } }),
    "listed first, an empty x scale": chart([fit(), points()], { scales: { x: {} } }),
  };
  for (const [name, config] of Object.entries(cases)) sameAsTwin(config, name);
});

test("the described chart says the line series' points are joined by a line", () => {
  const got = sameAsTwin(chart([points(), fit()]), "a best-fit line");
  assert.match(got.detailed, /"Best fit" has its points joined by a line/);
});

test("a line series listed first with no x scale stays refused", () => {
  assert.deepEqual(describe(chart([fit(), points()])), REFUSED);
  assert.deepEqual(describe(chart([fit(), points()], { scales: { y: { min: 0 } } })), REFUSED);
  assert.deepEqual(describe(chart([fit()])), REFUSED);
});

test("a line series with its line switched off stays refused", () => {
  assert.deepEqual(describe(chart([points(), fit({ showLine: false })])), REFUSED);
});

test("a setting made for one series type only keeps a line series refused", () => {
  for (const datasets of [{ line: { tension: 0.4 } }, { line: { fill: true } }, { scatter: { borderWidth: 8 } }]) {
    assert.deepEqual(describe(chart([points(), fit()], { datasets })), REFUSED, JSON.stringify(datasets));
  }
  assert.deepEqual(describe(chart([points(), fit({ datasets: { line: { borderWidth: 8 } } })])), REFUSED);
});

test("a series of any other type on a scatter chart stays refused", () => {
  for (const type of ["bar", "bubble"]) assert.deepEqual(describe(chart([points(), fit({ type })])), REFUSED, type);
});

test("two line series of 20 pixels or more are also warned that they may cover part of the chart", () => {
  const other = { label: "Other fit", data: [{ x: 1, y: 3 }, { x: 4, y: 7 }], borderColor: "#006000", backgroundColor: "#006000" };
  const wide = chart([points(), fit({ borderWidth: 20 }), fit({ ...other, borderWidth: 20 })]);
  const got = describe(wide);
  assert.deepEqual(got.warnings.map((w) => [w.kind, w.series]), [["oversized", 1], ["oversized", 2]]);
  // Apart from the warnings, every word is the twin's.
  const plain = describe(twin(wide));
  assert.equal(got.dataOnly.detailed, (plain.dataOnly || plain).detailed);
  assert.equal(got.dataOnly.short, (plain.dataOnly || plain).short);
});
