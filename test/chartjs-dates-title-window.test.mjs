// Readings taken from a config that have to match the picture: a timeseries axis, whose points Chart.js places by date and not in
// the order written; a category window, which changes the words only where it leaves a category out; and a title given on several
// lines, which is told as its lines joined by a space.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const TIME_SCALE = { supported: false, reason: "time-scale" };
const ISO = ["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01"];
const OUT = ["2026-03-01", "2026-01-01", "2026-05-01", "2026-02-01", "2026-04-01"];

const chart = (labels, { type = "line", axisType = "timeseries", options = {}, scales } = {}) => ({
  type,
  data: { labels, datasets: [{ label: "Visits", data: [5, 3, 9, 8, 4], backgroundColor: "#005c84", borderColor: "#005c84" }] },
  options: { scales: scales ?? { x: { type: axisType } }, ...options },
});

test("a timeseries chart with its dates in order is described as the category chart is", () => {
  for (const type of ["line", "bar"]) {
    const got = describe(chart(ISO, { type }));
    assert.equal(got.supported, true, got.reason);
    assert.deepEqual(got, describe(chart(ISO, { type, scales: {} })));
  }
});

test("a timeseries chart with dates out of order or repeated is refused as a time scale is", () => {
  for (const type of ["line", "bar"]) assert.deepEqual(describe(chart(OUT, { type })), TIME_SCALE, type);
  assert.deepEqual(describe(chart(["2026-01-01", "2026-02-01", "2026-02-01", "2026-04-01", "2026-05-01"])), TIME_SCALE, "repeated");
  assert.deepEqual(describe(chart(["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-03-15"])), TIME_SCALE, "a step back at the end");
  assert.deepEqual(describe(chart(OUT.map((d) => Date.parse(d)))), TIME_SCALE, "timestamps");
  assert.deepEqual(describe(chart(OUT.map((d) => new Date(d)))), TIME_SCALE, "Date objects");
  assert.deepEqual(describe(chart(OUT, { type: "bar", options: { indexAxis: "y" }, scales: { y: { type: "timeseries" } } })), TIME_SCALE, "horizontal");
  assert.deepEqual(describe(chart(ISO, { scales: { x: { type: "timeseries", labels: OUT } } })), TIME_SCALE, "names on the scale");
});

test("labels that are not all dates, and a category axis, are read as before", () => {
  for (const labels of [["Mon", "Tue", "Wed", "Thu", "Fri"], ["2026-03-01", "soon", "2026-01-01", "later", "never"], ["2026-03-01", "2026-02-30", "2026-01-01", "2026-04-01", "2026-05-01"]]) {
    assert.deepEqual(describe(chart(labels)), describe(chart(labels, { scales: {} })), labels.join(","));
  }
  assert.equal(describe(chart(OUT, { scales: {} })).supported, true, "a category axis places points in written order");
});

const NAMES = ["Jan", "Feb", "Mar", "Apr", "May"];
const INVALID = { supported: false, reason: "invalid-config" };
const two = (scales, { type = "line", set = {}, labels = NAMES } = {}) => ({
  type,
  data: { labels, datasets: [["A", [10, 20, 30, 40, 50]], ["B", [5, 15, 25, 35, 45]]].map(([label, data]) => ({ label, data, ...set })) },
  options: { scales },
});
const STACKS = [{ type: "bar" }, {}, { set: { fill: true } }];

test("a category window that shows every category is described as no window", () => {
  const windows = [{ min: "Jan", max: "May" }, { min: 0 }, { max: 4 }, { max: 100 }, { min: 0, max: 4 }, { min: 0.4, max: 3.5 }];
  for (const window of windows) {
    const got = describe(chart(NAMES, { scales: { x: window } }));
    assert.equal(got.supported, true, `${JSON.stringify(window)} ${got.reason}`);
    assert.deepEqual(got, describe(chart(NAMES, { scales: {} })), JSON.stringify(window));
  }
  for (const stack of STACKS) {
    const got = describe(two({ x: { stacked: true, min: 0, max: 4 }, y: { stacked: true } }, stack));
    assert.equal(got.supported, true, got.reason);
    assert.deepEqual(got, describe(two({ x: { stacked: true }, y: { stacked: true } }, stack)));
  }
});

test("a category window that leaves a category out is still refused", () => {
  // An end that is neither one name nor one position.
  for (const window of [{ min: 0.5 }, { max: 3.4 }, { min: "June" }, { min: "0" }]) {
    assert.deepEqual(describe(chart(NAMES, { scales: { x: window } })), INVALID, JSON.stringify(window));
  }
  // One name or one position each end: described, and the words say which names the picture shows.
  for (const window of [{ min: 1 }, { max: 3 }, { min: "Feb" }, { max: "Apr" }]) {
    const got = describe(chart(NAMES, { scales: { x: window } }));
    assert.equal(got.supported, true, `${JSON.stringify(window)} ${got.reason}`);
    assert.match(got.detailed, /The picture shows only /, JSON.stringify(window));
  }
  assert.deepEqual(describe(chart(["Jan", "Feb", "Mar", "Apr", "Jan"], { scales: { x: { min: "Jan" } } })), INVALID, "a name in the list twice");
  for (const stack of STACKS) {
    assert.deepEqual(describe(two({ x: { stacked: true, min: 1 }, y: { stacked: true } }, stack)), { supported: false, reason: "stacked" });
  }
});

const titled = (text, type = "bar") => ({
  type,
  data: { labels: ["A", "B", "C"], datasets: [{ label: "Visits", data: [5, 3, 9] }] },
  options: { plugins: { title: { display: true, text } } },
});

test("a title on several lines is described as its lines joined by a space", () => {
  for (const type of ["bar", "line", "pie", "doughnut", "radar"]) {
    const joined = describe(titled("Visits by month", type));
    assert.equal(joined.supported, true, type);
    for (const text of [["Visits", "by month"], ["Visits ", "", " by month"], "Visits\nby month", "Visits\r\nby month"]) {
      assert.deepEqual(describe(titled(text, type)), joined, type + " " + JSON.stringify(text));
    }
  }
});

test("a title that is not lines of text is still refused", () => {
  for (const text of [[], ["", " "], ["Visits", 2026], ["Visits", () => "x"]]) {
    assert.deepEqual(describe(titled(text)), { supported: false, reason: "multi-line-title" }, String(text));
  }
});
