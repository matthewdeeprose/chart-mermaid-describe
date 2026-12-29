// A bar or line chart whose category axis runs backwards (`reverse: true`) says so in one paragraph after the axis paragraph,
// and is otherwise described as the same chart without it: the words follow the order of the data. The category axis is the
// x-axis in these words on a horizontal chart too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const SENTENCE = "<p>The x-axis is reversed.</p>";
const COLOURS = ["#005c84", "#c65300"];
const LABELS = ["A", "B", "C", "D", "E"];

const series = (label, data, i, extra = {}) => ({ label, data, backgroundColor: COLOURS[i], borderColor: COLOURS[i], ...extra });
const chart = (options, { type = "line", rows = [["S", [10, 20, 30, 40, 50]]] } = {}) => ({
  type,
  data: { labels: LABELS.slice(), datasets: rows.map(([label, data, extra], i) => series(label, data, i, extra)) },
  options,
});
const TWO = [["North", [10, 20, 30, 40, 50]], ["South", [5, 15, 25, 20, 10]]];
const described = (config) => {
  const got = describe(config);
  assert.equal(got.supported, true, got.reason);
  return got;
};

/** `reversed` gains the sentence, straight after the axis paragraph, and differs from `plain` in nothing else. */
function gains(reversed, plain) {
  const got = described(reversed);
  const twin = described(plain);
  assert.equal(twin.detailed.includes("reversed"), false);
  assert.match(got.detailed, /<p>[^<]*x-axis[^<]*<\/p>\s*<p>The x-axis is reversed\.<\/p>\s*<h4>Key Insights<\/h4>/);
  assert.equal(got.detailed.split(SENTENCE).length, 2);
  assert.deepEqual({ ...got, detailed: got.detailed.replace(new RegExp(`${SENTENCE}\\n?`), "") }, twin);
}

const same = (config, plain) => assert.deepEqual(describe(config), describe(plain));

const reverse = (key, value = true) => ({ scales: { [key]: { reverse: value } } });

test("a line chart and a bar chart with the x-axis reversed say so, and nothing else changes", () => {
  for (const type of ["line", "bar"]) gains(chart(reverse("x"), { type }), chart({}, { type }));
});

test("a horizontal chart with its category axis reversed names the x-axis, as its other sentences do", () => {
  gains(chart({ indexAxis: "y", ...reverse("y") }, { type: "bar" }), chart({ indexAxis: "y" }, { type: "bar" }));
  const got = described(chart({ indexAxis: "y", ...reverse("y") }, { type: "bar" }));
  assert.equal(got.detailed.includes("The y-axis is reversed."), false);
});

test("stacked bars, stacked lines and a mixed chart with the category axis reversed say so", () => {
  const stacked = (x) => ({ scales: { x: { stacked: true, ...x }, y: { stacked: true } } });
  for (const type of ["bar", "line"]) gains(chart(stacked({ reverse: true }), { type, rows: TWO }), chart(stacked({}), { type, rows: TWO }));
  const mixed = [["North", TWO[0][1]], ["South", TWO[1][1], { type: "line" }]];
  gains(chart(reverse("x"), { type: "bar", rows: mixed }), chart({}, { type: "bar", rows: mixed }));
});

test("a reversed value axis alone adds nothing, upright or horizontal", () => {
  same(chart(reverse("y")), chart({ scales: { y: {} } }));
  same(chart({ indexAxis: "y", ...reverse("x") }, { type: "bar" }), chart({ indexAxis: "y", scales: { x: {} } }, { type: "bar" }));
});

test("with both axes reversed only the category axis is named", () => {
  const got = described(chart({ scales: { x: { reverse: true }, y: { reverse: true } } }));
  assert.equal(got.detailed.split("reversed").length, 2);
  assert.equal(got.detailed.includes(SENTENCE), true);
});

const years = (options, labels = ["2010", "2011", "2012", "2013", "2014"], type = "line") => {
  const config = chart(options, { type });
  config.data.labels = labels;
  return config;
};
const typed = (key, type, reversed) => ({ type, ...(reversed === undefined ? {} : { reverse: reversed }) });
const across = (type, reversed) => ({ scales: { x: typed("x", type, reversed) } });
const down = (type, reversed) => ({ indexAxis: "y", scales: { y: typed("y", type, reversed) } });

test("an upright chart whose category scale is a number scale says so where the names are numbers that rise", () => {
  for (const type of ["linear", "logarithmic"]) gains(years(across(type, true)), years(across(type)));
});

test("an upright number scale whose names do not rise, or are not numbers, adds nothing", () => {
  for (const labels of [["2014", "2013", "2012", "2011", "2010"], ["2010", "2012", "2011", "2013", "2014"], ["A", "B", "C", "D", "E"], ["1", "2", "2", "3", "4"], ["", "1", "2", "3", "4"]]) {
    same(years(across("linear", true), labels), years(across("linear"), labels));
  }
});

test("a horizontal chart whose category scale is a number scale never says so, reversed or not", () => {
  for (const type of ["linear", "logarithmic"]) {
    for (const reversed of [true, false]) same(years(down(type, reversed), undefined, "bar"), years(down(type), undefined, "bar"));
  }
  gains(years(down("category", true), undefined, "bar"), years(down("category"), undefined, "bar"));
});

test("only reverse: true counts", () => {
  for (const value of [false, "true", "false", 1, 0, null]) same(chart(reverse("x", value)), chart({ scales: { x: {} } }));
});

test("a dataset drawn on another category scale than the reversed one adds nothing", () => {
  const moved = [["S", [10, 20, 30, 40, 50], { xAxisID: "other" }]];
  same(chart(reverse("x"), { rows: moved }), chart({ scales: { x: {} } }, { rows: moved }));
  gains(chart(reverse("x"), { rows: [["S", [10, 20, 30, 40, 50], { xAxisID: "x" }]] }), chart({}, { rows: [["S", [10, 20, 30, 40, 50], { xAxisID: "x" }]] }));
});

test("a chart refused for another reason is still refused, for that reason", () => {
  const refused = (x) => chart({ scales: { x, extra: { axis: "y" } } });
  const got = describe(refused({ reverse: true }));
  assert.equal(got.supported, false);
  assert.deepEqual(got, describe(refused({})));
});

test("a scatter chart with a reversed x-axis keeps its own words", () => {
  const points = [1, 2, 3, 4].map((n) => ({ x: n, y: n * n }));
  const scatter = { type: "scatter", data: { datasets: [series("S", points, 0)] }, options: reverse("x") };
  const got = described(scatter);
  assert.match(got.short, /The x-axis is reversed\./);
  assert.equal(got.detailed.includes(SENTENCE), false);
});
