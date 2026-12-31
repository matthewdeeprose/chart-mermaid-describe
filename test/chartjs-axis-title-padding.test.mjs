// An axis title's `padding`, as Chart.js 4.5.1 reads it: only `top` and `bottom` move the title. Chart.js's scale defaults give an axis
// title `padding: { top: 4, bottom: 4 }`, and it reads `y` only for a side that is undefined, so a `y` never moves an axis title.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const DAYS = ["Mon", "Tue", "Wed"];
const RED = "rgb(220, 0, 0)";
const bar = (scales, options = {}) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], backgroundColor: RED }] }, options: { ...options, ...(scales ? { scales } : {}) } });
const titled = (id, position, padding) => ({ [id]: { ...(position ? { position } : {}), title: { display: true, text: id === "y" ? "Units" : "Days", ...(padding === undefined ? {} : { padding }) } } });
const sentences = (got) => (got.warnings || []).map((w) => w.sentence);
const warned = (axis) => [`The picture does not show the ${axis}-axis title "${axis === "y" ? "Units" : "Days"}" clearly.`];

// Each axis on each side it can take.
const PLACES = [["x", "bottom"], ["x", "top"], ["y", "left"], ["y", "right"]];

// Every way of writing a `y` that leaves both sides at what Chart.js gives them or at nothing.
const Y_FORMS = [
  ["a y alone", { y: -60 }],
  ["a y beside an undefined top", { y: -60, top: undefined }],
  ["a y beside an undefined bottom", { y: -60, bottom: undefined }],
  ["a y beside both undefined", { y: -60, top: undefined, bottom: undefined }],
  ["a y beside a null top", { y: -60, top: null }],
  ["a y beside a null bottom", { y: -60, bottom: null }],
  ["a y beside both null", { y: -60, top: null, bottom: null }],
  ["a y and an x", { x: -60, y: -60 }],
  ["a y that is not a number", { y: "-60" }],
  ["a y from a function", { y: () => -60 }],
];

test("a y in an axis title's padding moves nothing: no warning and no refusal, on either axis and every side", () => {
  for (const [id, position] of PLACES) {
    const twin = describe(bar(titled(id, position)));
    for (const [name, padding] of Y_FORMS) {
      const got = describe(bar(titled(id, position, padding)));
      assert.deepEqual(got, twin, `${id} ${position}, ${name}: the same result as with no padding`);
    }
  }
});

test("a y in an axis title's padding moves nothing on a horizontal bar chart or a scatter chart", () => {
  const horizontal = (padding) => bar(titled("x", "bottom", padding), { indexAxis: "y" });
  assert.deepEqual(describe(horizontal({ y: -60 })), describe(horizontal()));
  const scatter = (padding) => ({ type: "scatter", data: { datasets: [{ label: "S", data: [{ x: 1, y: 1 }, { x: 2, y: 5 }, { x: 3, y: 2 }], backgroundColor: RED }] }, options: { scales: titled("x", "bottom", padding) } });
  assert.deepEqual(describe(scatter({ y: -60 })), describe(scatter()));
});

test("a negative top or bottom still warns beside a y, on the side that moves the title", () => {
  // A bottom axis is moved by its bottom padding; every other side by its top.
  for (const [id, position] of PLACES) {
    const moving = position === "bottom" ? "bottom" : "top";
    const other = position === "bottom" ? "top" : "bottom";
    assert.deepEqual(sentences(describe(bar(titled(id, position, { [moving]: -60 })))), warned(id), `${id} ${position}: ${moving}`);
    assert.deepEqual(sentences(describe(bar(titled(id, position, { y: -60, [moving]: -60 })))), warned(id), `${id} ${position}: y and ${moving}`);
    assert.deepEqual(sentences(describe(bar(titled(id, position, { y: -60, [other]: -60 })))), [], `${id} ${position}: y and ${other}`);
    assert.deepEqual(sentences(describe(bar(titled(id, position, -60)))), warned(id), `${id} ${position}: one number`);
    assert.deepEqual(sentences(describe(bar(titled(id, position, { [moving]: -6 })))), warned(id), `${id} ${position}: half the text's size`);
    assert.deepEqual(sentences(describe(bar(titled(id, position, { [moving]: -5 })))), [], `${id} ${position}: under half the text's size`);
  }
});

test("a chart title's y and a layout padding's y still count", () => {
  const chartTitle = describe(bar(undefined, { plugins: { title: { display: true, text: "Weekly sales", padding: { y: -60 } } } }));
  assert.deepEqual(sentences(chartTitle), ['The picture does not show the title "Weekly sales" clearly.']);
  const layout = describe(bar(titled("x", "bottom"), { layout: { padding: { y: -60 } } }));
  assert.deepEqual(sentences(layout), warned("x"));
});
