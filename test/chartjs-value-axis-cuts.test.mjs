// A bar or line chart with a set end on its value axis that leaves values out is described from its data, and says which
// values the picture does not show, in a paragraph of its own. It stays refused where that sentence might not be true.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const NAMES = ["A", "B", "C", "D", "E"];
const series = (label, data, extra) => ({ label, data, backgroundColor: "#005c84", borderColor: "#005c84", ...extra });
const second = (data = [45, 35, 28, 26, 30], extra = {}) => ({ label: "T", data, backgroundColor: "#8a1c1c", borderColor: "#8a1c1c", ...extra });

function chart(value, { type = "line", labels = NAMES, data = [10, 20, 30, 40, 50], ds = {}, more = [], options = {}, horizontal = false, index } = {}) {
  const scales = { [horizontal ? "x" : "y"]: { ...value }, ...(index ? { [horizontal ? "y" : "x"]: index } : {}) };
  return {
    type,
    data: { labels: labels.slice(), datasets: [series("S", data.slice(), ds), ...more] },
    options: { ...(horizontal ? { indexAxis: "y" } : {}), ...options, scales },
  };
}

const under = (n) => `<p>The y-axis starts at ${n}, so the picture does not show values under ${n}.</p>`;
const over = (n) => `<p>The y-axis ends at ${n}, so the picture does not show values over ${n}.</p>`;
const both = (low, high) => `<p>${under(low).slice(3, -4)} ${over(high).slice(3, -4)}</p>`;

/**
 * The chart is described, holds `paragraph` once, and is otherwise the same chart with `ends` taken off its value axis,
 * but for the existing clause that states both ends.
 */
function cuts(value, paragraph, how = {}, ends = ["min", "max"]) {
  const got = describe(chart(value, how));
  assert.equal(got.supported, true, got.reason);
  const kept = Object.fromEntries(Object.entries(value).filter(([key]) => !ends.includes(key)));
  const twin = describe(chart(kept, how));
  assert.equal(twin.supported, true, twin.reason);
  assert.equal(got.detailed.split(paragraph).length, 2, got.detailed);
  let rest = got.detailed.replace(new RegExp(`${paragraph.replace(/\./g, "\\.")}\\n?`), "");
  if (value.min !== undefined && value.max !== undefined) rest = rest.replace(`, and the y-axis runs from ${value.min} to ${value.max}`, "");
  assert.equal(rest, twin.detailed);
  assert.equal(got.short, twin.short);
  assert.equal(got.shortHTML, twin.shortHTML);
  assert.doesNotMatch(got.detailed, /Some values lie outside/);
}

const refused = (value, how, reason = "invalid-config") => assert.deepEqual(describe(chart(value, how)), { supported: false, reason }, JSON.stringify([value, how]));

/** Described, with no sentence on values the picture leaves out. */
function silent(value, how) {
  const got = describe(chart(value, how));
  assert.equal(got.supported, true, got.reason);
  assert.doesNotMatch(got.detailed, /picture does not show values/);
  return got;
}

test("a start that cuts values is said, for lines and bars", () => {
  for (const type of ["line", "bar"]) {
    cuts({ min: 25 }, under(25), { type });
    cuts({ min: 24.5 }, under(24.5), { type });
  }
  cuts({ min: 20 }, under(20));
  cuts({ min: 45 }, under(45));
  cuts({ min: 1234.5 }, under(1234.5), { type: "bar", data: [1000, 1200, 1300, 1400, 1500] });
});

test("an end that cuts values is said, and a value on it is not cut", () => {
  for (const type of ["line", "bar"]) {
    cuts({ max: 35 }, over(35), { type });
    cuts({ max: 40 }, over(40), { type });
  }
  cuts({ max: 0 }, over(0), { type: "bar", data: [-10, 20, -30, 40, 50] });
});

test("both ends are two sentences in one paragraph, start first, and take the place of the older sentence", () => {
  for (const type of ["line", "bar"]) cuts({ min: 25, max: 35 }, both(25, 35), { type });
  cuts({ min: 25, max: 35 }, both(25, 35), { type: "bar", horizontal: true });
});

test("only the end that cuts is said", () => {
  cuts({ min: 0, max: 35 }, over(35), {}, ["max"]);
  cuts({ min: 25, max: 60 }, under(25), {}, ["min"]);
});

test("negative values, a gap, two series, a title, beginAtZero, an area and hidden points", () => {
  for (const type of ["line", "bar"]) cuts({ min: 0 }, under(0), { type, data: [-10, 20, -30, 40, 50] });
  cuts({ min: 25 }, under(25), { data: [10, null, 30, 40, 50] });
  for (const type of ["line", "bar"]) cuts({ min: 29 }, under(29), { type, more: [second()] });
  cuts({ min: 29 }, under(29), { more: [second([45, 35, 38, 36, 30])] });
  cuts({ min: 25, title: { display: true, text: "Sales" } }, under(25));
  cuts({ min: 25, beginAtZero: true }, under(25));
  cuts({ min: 25 }, under(25), { ds: { fill: true } });
  cuts({ min: 25 }, under(25), { ds: { pointRadius: 0 } });
  cuts({ type: "linear", min: 25 }, under(25));
});

test("horizontal charts call the value axis the y-axis", () => {
  cuts({ min: 25 }, under(25), { type: "bar", horizontal: true });
  cuts({ max: 35 }, over(35), { horizontal: true });
});

test("the paragraph is after the window paragraph and the axis paragraph, and before the reversed one", () => {
  const years = ["2019", "2020", "2021", "2022", "2023"];
  const windowed = describe(chart({ min: 25 }, { labels: years, index: { type: "linear", min: 2021 } }));
  assert.match(windowed.detailed, /The picture shows only [^<]*<\/p>\s*<p>Years are plotted on the x-axis\.<\/p>\s*<p>The y-axis starts at 25/);
  const reversed = describe(chart({ min: 25 }, { index: { reverse: true } }));
  assert.match(reversed.detailed, /The y-axis starts at 25, so the picture does not show values under 25\.<\/p>\s*<p>The x-axis is reversed\./);
});

test("a value a hair past an end is cut, and one a hair inside is not", () => {
  cuts({ min: 25 }, under(25), { data: [24.999999999, 20, 30, 40, 50] });
  const inside = silent({ min: 25 }, { data: [25.000000001, 30, 30, 40, 50] });
  assert.doesNotMatch(inside.detailed, /y-axis/);
});

test("a bar with no length on the start it rises from refuses the chart; a point there is drawn", () => {
  refused({ min: 20 }, { type: "bar" });
  refused({ min: 30 }, { type: "bar" });
  const mixed = (barData, lineData) => ({ type: "bar", data: barData, more: [{ type: "line", label: "T", data: lineData, borderColor: "#8a1c1c" }] });
  refused({ min: 20 }, mixed([10, 20, 30, 40, 50], [45, 35, 28, 26, 30]));
  cuts({ min: 20 }, under(20), mixed([45, 35, 28, 26, 30], [10, 20, 30, 40, 50]));
  // A bar ending on a set end above 0 has length, so it is drawn.
  cuts({ max: 40 }, over(40), { type: "bar" });
});

test("with nothing left to see the chart stays refused", () => {
  for (const type of ["line", "bar"]) refused({ min: 60 }, { type });
  refused({ min: 50 }, { type: "bar" });
  // Two ends on one number leave no range for the sentences to speak of, with a value on it or not.
  refused({ min: 30, max: 30 });
  // The only value inside the ends is outside the window on the number axis.
  refused({ min: 45 }, { labels: ["2019", "2020", "2021", "2022", "2023"], index: { type: "linear", max: 2021 } });
});

test("stacked, logarithmic and reversed value axes, a clip and a tick function stay refused", () => {
  refused({ stacked: true, max: 60 }, { type: "bar", more: [second()], index: { stacked: true } }, "stacked");
  refused({ stacked: true, min: 60 }, { more: [second()] }, "stacked");
  refused({ stacked: true, min: 25 }, {}, "stacked");
  refused({ type: "logarithmic", min: 25 });
  refused({ reverse: true, min: 25 });
  refused({ min: 25 }, { options: { clip: false } });
  refused({ min: 25 }, { options: { clip: true } });
  refused({ min: 25 }, { ds: { clip: false } });
  refused({ min: 25 }, { options: { datasets: { line: { clip: false } } } });
  refused({ min: 25, ticks: { callback: (v) => `${v}k` } }, { type: "bar" });
});

test("settings that would make the sentence untrue keep the chart refused", () => {
  // Padding past the end draws the line below it.
  refused({ min: 25, offset: true });
  // The series is on a scale the set end does not touch.
  refused({ min: 25 }, { ds: { yAxisID: "other" } });
  // A bar with a base of its own does not start from the set end or from 0.
  refused({ min: 25 }, { type: "bar", ds: { base: 45 } });
  // options.scale can turn the axis round or move an end.
  for (const scale of [{ reverse: true }, { max: 35 }, { offset: true }]) refused({ min: 25 }, { options: { scale } });
});

test("an end written as text is read as before", () => {
  const text = silent({ min: "25" });
  assert.equal(text.detailed, describe(chart({})).detailed);
  refused({ min: 25, max: "35" });
  refused({ min: "25", max: 35 });
});

test("charts with nothing past a set end read as before", () => {
  assert.match(silent({ min: 0, max: 60 }).detailed, /and the y-axis runs from 0 to 60\./);
  silent({ suggestedMin: 25 });
  silent({}, { options: { scale: { min: 25 } } });
});
