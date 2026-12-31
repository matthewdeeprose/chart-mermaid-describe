// A chart of bars that each run between two numbers is described as the same chart of the higher numbers, with a paragraph saying how to
// read a bar, one item on how far each series reaches, and two columns a series in the table.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May"];
const LONDON = [[2, 8], [3, 9], [5, 12], [8, 15], [11, 19]];
const OSLO = [[-4, 3], [-2, 5], [1, 9], [4, 13], [7, 16]];
const CAIRO = [[1, 4], [2, 6], [3, 7], [2, 5], [1, 3]];
const LIMA = [[0, 2], [1, 3], [2, 4], [3, 5], [4, 6]];
const HUES = ["#005c84", "#8a1c1c", "#2e7d32", "#6a1b9a", "#8d6e63"];
const REFUSED = { supported: false, reason: "range-data" };
const PARAGRAPH = "<p>Each bar runs from its lower value to its higher value.</p>";

const set = ([label, data, extra], i) => ({ label, data: data.map((row) => (Array.isArray(row) ? row.slice() : row)), backgroundColor: HUES[i], borderColor: HUES[i], ...extra });
const PAIR = [["London", LONDON], ["Oslo", OSLO]];
function chart({ sets = PAIR, labels = MONTHS, options = {} } = {}) {
  return { type: "bar", data: { labels: labels.slice(), datasets: sets.map(set) }, options };
}

/** The same chart with each pair replaced by its higher number. */
function twinOf(config) {
  const twin = JSON.parse(JSON.stringify(config));
  for (const ds of twin.data.datasets) ds.data = ds.data.map((row) => Math.max(...row));
  return twin;
}

const words = (html) => html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"');
const described = (config) => {
  const got = describe(config);
  assert.equal(got.supported, true, got.reason);
  return got;
};
const reach = (got) => {
  const found = got.detailed.match(/<h4>Key Insights<\/h4>\n<ul>\n<li><strong>([^\n]*)<\/strong><\/li>\n<\/ul>/);
  assert.ok(found, "Key Insights is not one bold item");
  return words(found[1]);
};
const row = (got, header) => {
  const found = got.detailed.match(new RegExp(`<tr><th scope="row">${header}</th>(.*)</tr>`));
  return found[1].replace(/<\/td>$/, "").replace(/<td>/g, "").split("</td>");
};
const headers = (got) => [...got.detailed.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((m) => words(m[1]));

/** The twin's description, whole, with the paragraph added, one Key Insights item, and its own table. */
function assertTwin(config) {
  const got = described(config);
  const twin = described(twinOf(config));
  const [start, rest] = got.detailed.split("<h4>Key Insights</h4>");
  assert.ok(start.includes(`${PARAGRAPH}\n`), "no paragraph on how to read a bar");
  assert.equal(start.replace(`${PARAGRAPH}\n`, ""), twin.detailed.split("<h4>Key Insights</h4>")[0]);
  assert.equal(start.indexOf(PARAGRAPH), start.indexOf("</p>") + "</p>\n".length, "not straight after the opening paragraph");
  assert.ok(got.short.endsWith("."), "the short description is not one whole sentence");
  assert.equal(got.short, twin.short.slice(0, got.short.length));
  assert.match(twin.short.slice(got.short.length), /^( .*)?$/);
  assert.match(rest, /<h4>Data Table<\/h4>/);
  assert.deepEqual(got.warnings, twin.warnings);
  return got;
}

test("one series: the twin's opening, the paragraph, the reach sentence and two columns", () => {
  const got = assertTwin(chart({ sets: [["London", LONDON]] }));
  assert.equal(got.short, 'A bar chart showing "London" for five months.');
  assert.equal(words(got.shortHTML), got.short);
  assert.equal(reach(got), '"London" reaches from 2 to 19 across the months.');
  assert.deepEqual(headers(got), ["Month", "London, from", "London, to"]);
  assert.deepEqual(row(got, "Jan"), ["2", "8"]);
});

test("two series", () => {
  const got = assertTwin(chart());
  assert.equal(got.short, "A bar chart for five months.");
  assert.equal(reach(got), '"London" reaches from 2 to 19 across the months, and "Oslo" from -4 to 16.');
  assert.deepEqual(headers(got), ["Month", "London, from", "London, to", "Oslo, from", "Oslo, to"]);
  assert.deepEqual(row(got, "Jan"), ["2", "8", "-4", "3"]);
});

test("three and four series", () => {
  const three = assertTwin(chart({ sets: [...PAIR, ["Cairo", CAIRO]] }));
  assert.equal(reach(three), '"London" reaches from 2 to 19 across the months, "Oslo" from -4 to 16, and "Cairo" from 1 to 7.');
  const four = assertTwin(chart({ sets: [...PAIR, ["Cairo", CAIRO], ["Lima", LIMA]] }));
  assert.equal(reach(four), '"London" reaches from 2 to 19 across the months, "Oslo" from -4 to 16, "Cairo" from 1 to 7, and "Lima" from 0 to 6.');
});

test("a horizontal chart follows its horizontal twin", () => {
  const got = assertTwin(chart({ options: { indexAxis: "y" } }));
  assert.match(got.detailed, /drawn horizontally/);
  for (const sets of [[["London", LONDON]], [...PAIR, ["Cairo", CAIRO]]]) assertTwin(chart({ sets, options: { indexAxis: "y" } }));
});

test("pairs given higher first are read lower first", () => {
  const given = chart({ sets: [["London", LONDON.map(([a, b]) => [b, a])]] });
  assert.equal(described(given).detailed, described(chart({ sets: [["London", LONDON]] })).detailed);
});

test("decimals, negatives only, and a bar of no length", () => {
  const decimals = described(chart({ sets: [["London", [[1.5, 2.25], [-0.5, 0.75], [3, 3.5], [4.1, 6.2], [5, 9.99]]]] }));
  assert.equal(reach(decimals), '"London" reaches from -0.5 to 9.99 across the months.');
  const negative = described(chart({ sets: [["London", [[-9, -4], [-8, -2], [-12, -6], [-5, -1], [-7, -3]]]] }));
  assert.equal(reach(negative), '"London" reaches from -12 to -1 across the months.');
  assert.deepEqual(row(negative, "Jan"), ["-9", "-4"]);
  const flat = described(chart({ sets: [["London", [[5, 5], [3, 9], [5, 12], [8, 15], [11, 19]]]] }));
  assert.deepEqual(row(flat, "Jan"), ["5", "5"]);
  assert.equal(flat.warnings, undefined);
});

test("a chart of bars of no length alone is not called hidden", () => {
  const got = described(chart({ sets: [["London", MONTHS.map(() => [5, 5])]] }));
  assert.equal(got.warnings, undefined);
});

test("a bar of no length in a clear colour is not called hidden, having nothing to show", () => {
  const colours = ["rgba(0,0,0,0)", "#005c84", "#005c84", "#005c84", "#005c84"];
  const got = described(chart({ sets: [["London", [[5, 5], ...LONDON.slice(1)], { backgroundColor: colours, borderColor: colours }]] }));
  assert.equal(got.warnings, undefined);
});

test("bars in one place that do not meet are not read as covering each other from zero", () => {
  const got = described(chart({ sets: [["Front", MONTHS.map(() => [8, 10]), { grouped: false }], ["Back", MONTHS.map(() => [1, 3]), { grouped: false }]] }));
  assert.equal(got.warnings, undefined);
});

test("two bars side by side over a third do not hide what lies below them", () => {
  const sets = [["Left", MONTHS.map(() => [8, 10]), { barPercentage: 1 }], ["Right", MONTHS.map(() => [8, 10]), { barPercentage: 1 }], ["Back", MONTHS.map(() => [1, 3]), { barPercentage: 1, grouped: false }]];
  const got = described(chart({ sets }));
  assert.deepEqual((got.warnings || []).filter((w) => w.kind === "series-not-seen"), []);
});

test("a value axis named by the data alone, with no settings, follows its twin", () => {
  assertTwin(chart({ sets: [["London", LONDON, { yAxisID: "other" }]] }));
});

test("one category is counted as one", () => {
  const got = described(chart({ sets: [["London", [[2, 8]]]], labels: ["Jan"] }));
  assert.equal(reach(got), '"London" reaches from 2 to 8 across the month.');
});

test("a name with markup is escaped", () => {
  const got = described(chart({ sets: [["<i>R&D</i>", LONDON]] }));
  assert.equal(reach(got), '"&lt;i&gt;R&amp;D&lt;/i&gt;" reaches from 2 to 19 across the months.');
  assert.doesNotMatch(got.detailed, /<i>/);
});

test("what changes nothing in the picture's ends is allowed", () => {
  const scales = { y: { type: "linear", beginAtZero: true, reverse: false, stacked: false }, x: {} };
  described(chart({ options: { scales } }));
});

const REFUSALS = {
  "a plain number among the pairs": chart({ sets: [["London", [[2, 8], 9, [5, 12], 15, [11, 19]]]] }),
  "a missing row": chart({ sets: [["London", [[2, 8], null, [5, 12], [8, 15], [11, 19]]]] }),
  "a list shorter than the labels": chart({ sets: [["London", LONDON.slice(0, 4)]] }),
  "a list longer than the labels": chart({ sets: [["London", [...LONDON, [1, 2]]]] }),
  "a row of three": chart({ sets: [["London", [[2, 8, 9], ...LONDON.slice(1)]]] }),
  "a row holding text": chart({ sets: [["London", [["2", 8], ...LONDON.slice(1)]]] }),
  "a row holding an infinity": chart({ sets: [["London", [[2, Infinity], ...LONDON.slice(1)]]] }),
  "a line series beside the bars": chart({ sets: [["London", LONDON], ["Average", [5, 6, 8, 11, 15], { type: "line" }]] }),
  "a line series of pairs": chart({ sets: [["London", LONDON], ["Oslo", OSLO, { type: "line" }]] }),
  "five series": chart({ sets: [...PAIR, ["Cairo", CAIRO], ["Lima", LIMA], ["Rome", CAIRO]] }),
  "no name": chart({ sets: [[undefined, LONDON]] }),
  "a blank name": chart({ sets: [["  ", LONDON]] }),
  "two names the same": chart({ sets: [["London", LONDON], ["London", OSLO]] }),
  "two names heard alike": chart({ sets: [["London", LONDON], ["london ", OSLO]] }),
  "stacked": chart({ options: { scales: { x: { stacked: true }, y: { stacked: true } } } }),
  "stacked on the category axis alone": chart({ options: { scales: { x: { stacked: true } } } }),
  "one series stacked on the category axis": chart({ sets: [["London", LONDON]], options: { scales: { x: { stacked: true } } } }),
  "a named stack": chart({ sets: [["London", LONDON, { stack: "a" }]] }),
  "a min": chart({ options: { scales: { y: { min: 0 } } } }),
  "a max": chart({ options: { scales: { y: { max: 100 } } } }),
  "a suggestedMin": chart({ options: { scales: { y: { suggestedMin: 0 } } } }),
  "a suggestedMax": chart({ options: { scales: { y: { suggestedMax: 100 } } } }),
  "a min on a horizontal chart": chart({ options: { indexAxis: "y", scales: { x: { min: 0 } } } }),
  "a reversed value axis": chart({ options: { scales: { y: { reverse: true } } } }),
  "a logarithmic value axis": chart({ sets: [["London", LONDON]], options: { scales: { y: { type: "logarithmic" } } } }),
  "options.scale min": chart({ options: { scale: { min: 0 } } }),
  "a value axis of another id": chart({ sets: [["London", LONDON, { yAxisID: "other" }]], options: { scales: { other: { min: 0 } } } }),
  "two value axes": chart({ sets: [["London", LONDON], ["Oslo", OSLO, { yAxisID: "y1" }]], options: { scales: { y: {}, y1: { position: "right" } } } }),
  "a reversed category axis": chart({ options: { scales: { x: { reverse: true } } } }),
  "a window on the categories": chart({ options: { scales: { x: { min: "Feb" } } } }),
  "a lower number total past the largest number": chart({ sets: [["London", [[-1e308, 1], [-1e308, 1], [1, 2], [1, 2], [1, 2]]]] }),
  "a chart the twin is refused for": chart({ options: { plugins: null } }),
};
for (const [name, config] of Object.entries(REFUSALS)) {
  test(`stays refused: ${name}`, () => assert.deepEqual(describe(config), REFUSED));
}

test("a floating bar hidden inside another is told, and one that reaches past it is only behind", () => {
  const ungrouped = (front, back) => chart({ sets: [["Front", front, { grouped: false }], ["Back", back, { grouped: false }]] });
  const inside = described(ungrouped(MONTHS.map(() => [2, 10]), MONTHS.map(() => [4, 6])));
  assert.deepEqual(inside.warnings.map((w) => w.kind), ["series-same-place"]);
  const below = described(ungrouped(MONTHS.map(() => [3, 10]), MONTHS.map(() => [2, 9])));
  assert.deepEqual(below.warnings.map((w) => w.kind), ["bars-behind"]);
  const apart = described(ungrouped(MONTHS.map(() => [1, 3]), MONTHS.map(() => [5, 9])));
  assert.equal(apart.warnings, undefined);
});
