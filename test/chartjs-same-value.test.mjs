// Where the series of a line or bar chart have the same value (docs/STANDARD.md, "The same value").
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const TEN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"];
const config = (rows, { labels = DAYS, names = ["Girls", "Boys", "Staff"], type = "line", options = {}, sets = [] } = {}) => ({
  type,
  data: { labels, datasets: rows.map((data, i) => ({ label: names[i], data, borderColor: ["#1f4e9c", "#c2410c", "#15803d"][i], ...(sets[i] || {}) })) },
  options: { plugins: { title: { display: true, text: "Visits" } }, ...options },
});
const plain = (s) => s.replace(/&quot;/g, '"');
const described = (input) => {
  const result = lib.chartjs.describe(input);
  assert.equal(result.supported, true, result.reason);
  return result;
};
/** The new sentences of a description, as text. */
const said = (input) => [...plain(described(input).detailed).matchAll(/<li>((?:(?!<\/li>).)* have the same value(?:(?!<\/li>).)*)<\/li>/g)].map((m) => m[1]);

test("same value: every value the same, two series", () => {
  assert.deepEqual(said(config([[1, 2, 3, 4, 5], [1, 2, 3, 4, 5]])), ['"Girls" and "Boys" have the same values throughout.']);
});

test("same value: every value the same, three series", () => {
  const row = [1, 2, 3, 4, 5];
  assert.deepEqual(said(config([row, row, row])), ['"Girls", "Boys" and "Staff" have the same values throughout.']);
});

test("same value: two of three series are the same, and part matches of the third are not told", () => {
  assert.deepEqual(said(config([[1, 2, 3, 4, 5], [9, 2, 3, 4, 5], [1, 2, 3, 4, 5]])), ['"Girls" and "Staff" have the same values throughout.']);
});

test("same value: two groups of identical series give one sentence each", () => {
  const input = config([[1, 2, 3, 4, 5], [1, 2, 3, 4, 5], [5, 4, 3, 2, 1], [5, 4, 3, 2, 1]], { names: ["A", "B", "C", "D"] });
  assert.deepEqual(said(input), ['"A" and "B" have the same values throughout.', '"C" and "D" have the same values throughout.']);
});

test("same value: three series with part matches only say nothing", () => {
  assert.deepEqual(said(config([[1, 2, 3, 4, 5], [1, 9, 9, 9, 9], [1, 8, 8, 8, 8]])), []);
});

test("same value: one to four labels are named", () => {
  assert.deepEqual(said(config([[1, 2, 3, 4, 5], [1, 9, 9, 9, 9]])), ['"Girls" and "Boys" have the same value at "Mon".']);
  assert.deepEqual(said(config([[1, 2, 3, 4, 5], [9, 2, 9, 4, 9]])), ['"Girls" and "Boys" have the same value at "Tue" and "Thu".']);
  assert.deepEqual(said(config([[1, 2, 3, 4, 5], [1, 2, 3, 4, 9]])), ['"Girls" and "Boys" have the same value at "Mon", "Tue", "Wed" and "Thu".']);
});

test("same value: five or more labels are counted, in the chart's category word", () => {
  const input = config([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [1, 2, 3, 4, 5, 6, 7, 0, 0, 0]], { labels: TEN });
  assert.deepEqual(said(input), ['"Girls" and "Boys" have the same value at seven of the 10 months.']);
  const unknown = config([[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 0]], { labels: ["a", "b", "c", "d", "e", "f"] });
  assert.deepEqual(said(unknown), ['"Girls" and "Boys" have the same value at five of the six categories.']);
});

test("same value: a repeated label or an empty one is counted, not named", () => {
  const repeated = config([[1, 2, 3], [1, 9, 9]], { labels: ["Autumn", "Spring", "Autumn"] });
  assert.deepEqual(said(repeated), ['"Girls" and "Boys" have the same value at one of the three categories.']);
  const empty = config([[1, 2, 3], [9, 2, 9]], { labels: ["a", "", "c"] });
  assert.deepEqual(said(empty), ['"Girls" and "Boys" have the same value at one of the three categories.']);
});

test("same value: the numbers must be equal, with no tolerance", () => {
  assert.deepEqual(said(config([[0.1 + 0.2, 2, 3, 4, 5], [0.3, 9, 9, 9, 9]])), []);
});

test("same value: a place where a series has no value is not a match", () => {
  assert.deepEqual(said(config([[1, 2, 3, 4, 5], [1, 2, 3, 4]])), ['"Girls" and "Boys" have the same value at "Mon", "Tue", "Wed" and "Thu".']);
});

test("same value: throughout with the same gaps, and needs two places", () => {
  assert.deepEqual(said(config([[1, 2, 3, 4], [1, 2, 3, 4]])), ['"Girls" and "Boys" have the same values throughout.']);
  assert.deepEqual(said(config([[1], [1]])), ['"Girls" and "Boys" have the same value at "Mon".']);
});

test("same value: values past the last label count against throughout", () => {
  const input = config([[1, 2, 3], [1, 2, 3, 4]], { labels: ["Mon", "Tue", "Wed"] });
  assert.deepEqual(said(input), ['"Girls" and "Boys" have the same value at "Mon", "Tue" and "Wed".']);
});

test("same value: a chart with one label says nothing", () => {
  assert.deepEqual(said(config([[4], [4]], { labels: ["Total"] })), []);
});

test("same value: one series, or no shared value, says nothing", () => {
  assert.deepEqual(said(config([[1, 1, 1, 1, 1]])), []);
  assert.deepEqual(said(config([[1, 2, 3, 4, 5], [2, 3, 4, 5, 6]])), []);
});

test("same value: unnamed and repeated series names are named as the other sentences name them", () => {
  const unnamed = config([[1, 2, 3, 4, 5], [1, 9, 9, 9, 9]], { names: ["", ""] });
  assert.deepEqual(said(unnamed), ['The first line series and the second line series have the same value at "Mon".']);
  const twice = config([[1, 2, 3, 4, 5], [1, 9, 9, 9, 9]], { names: ["Group", "Group"] });
  assert.deepEqual(said(twice), ['The first "Group" series and the second "Group" series have the same value at "Mon".']);
});

test("same value: author text is escaped once", () => {
  const input = config([[1, 2], [1, 9]], { labels: ["<b>", "y"], names: ["A & B", "C"] });
  assert.match(described(input).detailed, /"A &amp; B" and "C" have the same value at "&lt;b&gt;"\./);
});

test("same value: it follows the takeaway, in the detailed description only", () => {
  const result = described(config([[1, 2, 3, 4, 5], [1, 2, 3, 4, 5]], { type: "bar" }));
  assert.match(plain(result.detailed), /<li><strong>The series have the same average\.<\/strong><\/li>\s*<li>"Girls" and "Boys" have the same values throughout\.<\/li>/);
  assert.doesNotMatch(result.short, /same value/);
});

test("same value: series on two value axes are refused, so nothing is said", () => {
  const input = config([[1, 2, 3, 4, 5], [1, 2, 3, 4, 5]], { sets: [{}, { yAxisID: "y1" }] });
  assert.deepEqual(lib.chartjs.describe(input), { supported: false, reason: lib.chartjs.REASONS.MULTIPLE_VALUE_AXES });
});

test("same value: a builder caller that does not ask, as Mermaid does not, says nothing", () => {
  const chart = {
    type: "xychart", title: "", accTitle: "", accDescr: "", orientation: "vertical", yAxis: null,
    xAxis: { kind: "band", title: null, categories: ["a", "b"] },
    series: [{ kind: "line", name: "A", values: [1, 2] }, { kind: "line", name: "B", values: [1, 2] }],
  };
  const render = (options) => lib.render.renderText(lib.charts.buildXychartModel(structuredClone(chart), options)).detailed;
  assert.doesNotMatch(render(), /same value/);
  assert.match(render({ saysSameValues: true }), /have the same values throughout/);
});
