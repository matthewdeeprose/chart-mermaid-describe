// Scatter charts: the points builder (charts-points.js) and the Chart.js scatter rules (chartjs-points.js).
// 1. One test for every points golden: a scatter config and every output it gave when the goldens were made.
// 2. Every described golden builds a valid model and holds no verdict word.
// 3. The public names stay: REASONS keeps "unsupported-type-scatter", and the front door has four builders.
// 4. describe() leaves the config as it was, and the builder works from the points shape alone.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const { runPointsEntry } = require("./points-run.cjs");

const entries = JSON.parse(readFileSync(new URL("./goldens/points.json", import.meta.url), "utf8"));

for (const entry of entries) {
  test(`points golden: ${entry.id}`, () => {
    assert.ok(entry.expected, "the golden has an expected block");
    assert.deepEqual(runPointsEntry(entry), entry.expected);
  });
}

// Words that judge how the two measures relate. Owner ruling (register 386): scatter states facts only.
const VERDICT_WORDS = /\b(rise|rises|rising|fall|falls|falling|correlat\w*|trend\w*|increas\w*|decreas\w*|strong\w*|weak\w*|grow|grows|growth|declin\w*|relationship|linear|clusters?|outliers?)\b/i;

test("points: every described golden builds a valid model", () => {
  const described = entries.filter((e) => e.expected.describe.supported);
  assert.ok(described.length > 0);
  for (const entry of described) assert.deepEqual(entry.expected.modelErrors, [], entry.id);
});

/** The describer's own words in a model: every text run, never an author run (a title may say "Correlation"). */
function ownWords(node) {
  if (Array.isArray(node)) return node.map(ownWords).join(" ");
  if (node === null || typeof node !== "object") return "";
  if (node.type === "text") return node.value;
  if (node.type === "author") return "";
  return Object.values(node).map(ownWords).join(" ");
}

function builtModel(entry) {
  const [config] = lib.decodeArgs(entry.args);
  return lib.charts.buildPointsModel(lib.chartjsPoints.toPointsShape(lib.chartjs.toModel(config), config));
}

test("points: no described golden holds a verdict word in the describer's own words", () => {
  for (const entry of entries.filter((e) => e.expected.describe.supported)) {
    assert.equal(VERDICT_WORDS.exec(ownWords(builtModel(entry))), null, entry.id);
  }
});

test("points: the verdict-word check can fail", () => {
  const { text, author, paragraph, section, description } = lib.model;
  const judged = description([text("A scatter chart.")], [section([paragraph([text("The points show a strong positive correlation.")])])]);
  assert.notEqual(VERDICT_WORDS.exec(ownWords(judged)), null);
  const authorOnly = description([text("A scatter chart titled "), author("Weight rises")], []);
  assert.equal(VERDICT_WORDS.exec(ownWords(authorOnly)), null);
});

test("points: REASONS keeps the scatter reason, and describe() no longer gives it for a scatter chart", () => {
  assert.equal(lib.chartjs.REASONS.UNSUPPORTED_TYPE_SCATTER, "unsupported-type-scatter");
  for (const entry of entries) assert.notEqual(entry.expected.describe.reason, "unsupported-type-scatter", entry.id);
});

test("points: the front door offers four builders", () => {
  assert.deepEqual(Object.keys(lib.charts), ["buildXychartModel", "buildPieModel", "buildRadarModel", "buildPointsModel"]);
  assert.equal(typeof lib.points.buildPointsModel, "function");
});

test("points: describe() does not change the config it is given", () => {
  const config = {
    type: "scatter",
    data: { datasets: [{ label: "B", data: [{ x: 3, y: 1 }, { x: 1, y: 2 }] }, { label: "A", data: [[2, 2]] }] },
    options: { scales: { y: { type: "logarithmic", reverse: true } }, showLine: true },
  };
  const before = structuredClone(config);
  assert.equal(lib.chartjs.describe(config).supported, true);
  assert.deepEqual(config, before);
});

test("points: the builder works from the points shape alone", () => {
  const built = lib.charts.buildPointsModel({
    title: "Plain",
    xAxis: { title: null, logarithmic: false, reversed: false },
    yAxis: { title: null, logarithmic: false, reversed: false },
    series: [{ name: "One", joined: false, points: [{ x: 1, y: 2 }] }],
  });
  assert.deepEqual(lib.model.semanticErrors(built), []);
  assert.equal(lib.model.flatten(built.short), 'A scatter chart titled "Plain" with one point.');
});

test("points: a series of one point is never said to be joined by a line", () => {
  const result = lib.chartjs.describe({ type: "scatter", data: { datasets: [{ label: "Solo", showLine: true, data: [{ x: 1, y: 1 }] }] } });
  assert.equal(result.supported, true);
  assert.doesNotMatch(result.detailed, /joined/);
});

test("points: a bubble chart and a scatter-typed dataset in a line chart are refused as before", () => {
  const bubble = { type: "bubble", data: { datasets: [{ label: "B", data: [{ x: 1, y: 2, r: 3 }] }] } };
  assert.deepEqual(lib.chartjs.describe(bubble), { supported: false, reason: "unsupported-type-bubble" });
  const mixed = { type: "line", data: { labels: ["a"], datasets: [{ label: "S", type: "scatter", data: [1] }] } };
  assert.deepEqual(lib.chartjs.describe(mixed), { supported: false, reason: "unsupported-series-type" });
});

// ---- CD-114p, round 2: inputs a golden cannot store (typed arrays, functions, getters). Each was drawn in
// Chart.js 4.5.1 (cd-114p-scatter-round2/chartjs-readings.json) and is described or refused as that reading says.

const scatterOf = (data, extra = {}, options) => ({ type: "scatter", data: { datasets: [{ label: "S", data, ...extra }] }, ...(options ? { options } : {}) });
const tableRows = (html) => [...html.matchAll(/<tr><th scope="row">(\d+)<\/th><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)].map((m) => [m[2], m[3]]);
const INVALID = { supported: false, reason: "invalid-config" };

test("points: typed-array pairs are read as [x, y], as Chart.js draws them (CD-113p F10)", () => {
  const ints = lib.chartjs.describe(scatterOf([new Int16Array([1, 1]), new Int16Array([2, 5]), new Int16Array([3, 2])]));
  const plain = lib.chartjs.describe(scatterOf([[1, 1], [2, 5], [3, 2]]));
  assert.deepEqual(ints, plain);
  // A Float32Array holds 0.1 as 0.10000000149011612; the table gives the author's 0.1, drawn at the same pixel.
  const floats = lib.chartjs.describe(scatterOf([new Float32Array([0.1, 0.2]), new Float32Array([0.3, 0.5])]));
  assert.equal(floats.supported, true);
  assert.deepEqual(tableRows(floats.detailed), [["0.1", "0.2"], ["0.3", "0.5"]]);
  // A typed pair first and plain pairs after are all read as pairs (measured drawn); a pair with one number has no y.
  assert.equal(lib.chartjs.describe(scatterOf([new Float64Array([1, 1]), [2, 5], [3, 2]])).supported, true);
  // That row is a gap, so the chart is described and says so.
  const short = lib.chartjs.describe(scatterOf([new Float64Array([1, 1]), new Float64Array([2])]));
  assert.equal(short.supported, true);
  assert.match(short.detailed, /One more row has no y value, so it is not a point\./);
});

test("points: an option given as a function is described with no warning, since the config cannot say what it returns (CD-113p F1, F3; CD-164-2, register 494); a line option as a function is described with no warning too (CD-164-3, register 495)", () => {
  const base = [{ x: 1, y: 1 }, { x: 2, y: 5 }, { x: 3, y: 2 }];
  // The points' marks cannot be read, so nothing is known about the picture: the chart is described as one whose points are drawn.
  const plain = lib.chartjs.describe(scatterOf(base, {}));
  assert.deepEqual(lib.chartjs.describe(scatterOf(base, { pointRadius: () => 0 })), plain);
  assert.deepEqual(lib.chartjs.describe(scatterOf(base, { pointBackgroundColor: () => "red", pointBorderColor: () => "red" })), plain);
  // A fill given as a function, with the border left as it is, still shows the border (measured: a transparent fill
  // alone drew every mark), so that chart is described.
  assert.equal(lib.chartjs.describe(scatterOf(base, { pointBackgroundColor: () => "rgba(0,0,0,0)" })).supported, true);
  // A `segment` style (a function per piece of line) cannot be answered for: described, with no warning (CD-164-3; it used to be refused).
  const segmented = lib.chartjs.describe(scatterOf(base, { showLine: true, segment: { borderColor: () => "rgba(0,0,0,0)" } }));
  assert.equal(segmented.supported, true);
  assert.equal(segmented.warnings, undefined);
  // With no line, a line-only option draws nothing and is not asked about.
  assert.equal(lib.chartjs.describe(scatterOf(base, { segment: { borderColor: () => "rgba(0,0,0,0)" } })).supported, true);
});

test("points: each option is read once per describe, so a getter cannot answer the rules one way and the words another", () => {
  let reads = 0;
  const dataset = {
    label: "S",
    data: [{ x: 1, y: 1 }, { x: 2, y: 5 }],
    get showLine() {
      reads += 1;
      return reads === 1;
    },
  };
  const result = lib.chartjs.describe({ type: "scatter", data: { datasets: [dataset] } });
  assert.equal(reads, 1);
  assert.equal(result.supported, true);
  assert.match(result.detailed, /joined by a line/);
});

test("points: the legend does not decide whether a series is named (register 393 item 7)", () => {
  const two = (options) => ({ type: "scatter", data: { datasets: [{ label: "North", data: [{ x: 1, y: 2 }] }, { label: "South", data: [{ x: 3, y: 4 }] }] }, ...(options ? { options } : {}) });
  const on = lib.chartjs.describe(two());
  for (const legend of [{ display: false }, false, { display: 0 }, { display: null }, { labels: { filter: () => false } }]) {
    assert.deepEqual(lib.chartjs.describe(two({ plugins: { legend } })), on, JSON.stringify(String(legend.display)));
  }
  assert.doesNotMatch(on.detailed, /legend/i);
});
