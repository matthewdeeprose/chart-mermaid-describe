// A plain polar area chart (one dataset, a linear scale that runs outwards, every value on it) is described in its own words: every
// segment has the same angle and reaches further for a larger value. It states no total and no share. Anything else stays refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const NAMES = ["Red", "Orange", "Yellow", "Green", "Blue"];
const COLOURS = ["#cc0000", "#ee8800", "#cccc00", "#008800", "#0000cc"];
const WHOLE = [10, 40, 20, 30, 25];

const chart = (data = WHOLE, { options = {}, dataset = {}, labels = NAMES } = {}) => ({
  type: "polarArea",
  data: { labels: labels.slice(0, data.length), datasets: [{ data, backgroundColor: COLOURS.slice(0, data.length), ...dataset }] },
  options,
});
const scale = (r, data = WHOLE) => chart(data, { options: { scales: { r } } });
const titled = (text, data = WHOLE, extra = {}) => chart(data, { ...extra, options: { plugins: { title: { display: true, text } } } });
const described = (config) => {
  const got = describe(config);
  assert.equal(got.supported, true, got.reason);
  return got;
};
const refused = (config, reason) => assert.deepEqual(describe(config), { supported: false, reason });
const POLAR = "unsupported-type-polarArea";

test("a titled chart reads in full, in the chart's own order, with the values as written", () => {
  const got = described(titled("Fruit sold", [38.801869, 74.19881687, 14.43115569, 60.73345336, 55.08101852]));
  const short = 'A polar area chart titled "Fruit sold" with five categories. "Orange" has the largest value, 74.19881687. "Yellow" has the smallest, 14.43115569.';
  assert.equal(got.short, short);
  assert.equal(got.shortHTML, short.replaceAll('"', "&quot;"));
  assert.equal(
    got.detailed,
    [
      "<h4>Chart Construction</h4>",
      '<p>A polar area chart titled "Fruit sold" with five categories.</p>',
      "<p>Every segment has the same angle. A segment reaches further from the centre when its value is larger.</p>",
      "<h4>Key Insights</h4>",
      "<ul>",
      '<li><strong>"Orange" has the largest value, 74.19881687. "Yellow" has the smallest, 14.43115569.</strong></li>',
      "</ul>",
      "<h4>Data Table</h4>",
      "<table>",
      "<caption>Data table for: Fruit sold</caption>",
      '<thead><tr><th scope="col">Category</th><th scope="col">Value</th></tr></thead>',
      "<tbody>",
      '<tr><th scope="row">Red</th><td>38.801869</td></tr>',
      '<tr><th scope="row">Orange</th><td>74.19881687</td></tr>',
      '<tr><th scope="row">Yellow</th><td>14.43115569</td></tr>',
      '<tr><th scope="row">Green</th><td>60.73345336</td></tr>',
      '<tr><th scope="row">Blue</th><td>55.08101852</td></tr>',
      "</tbody>",
      "</table>",
    ].join("\n"),
  );
});

test("an untitled chart has no titled clause and a plain table caption", () => {
  const got = described(chart());
  assert.equal(got.short, 'A polar area chart with five categories. "Orange" has the largest value, 40. "Red" has the smallest, 10.');
  assert.match(got.detailed, /<caption>Data table<\/caption>/);
});

test("ties are named together, and one value for all says so", () => {
  const tail = (data) => described(chart(data)).short.replace("A polar area chart with five categories. ", "");
  assert.equal(tail([10, 40, 40, 30, 25]), '"Orange" and "Yellow" have the largest value, 40. "Red" has the smallest, 10.');
  assert.equal(tail([40, 40, 40, 30, 25]), '"Red", "Orange" and "Yellow" have the largest value, 40. "Blue" has the smallest, 25.');
  assert.equal(tail([10, 40, 10, 30, 25]), '"Orange" has the largest value, 40. "Red" and "Yellow" have the smallest, 10.');
  assert.equal(tail([20, 20, 20, 20, 20]), "Every category has the same value, 20.");
});

test("author text is escaped, a blank name is numbered and a repeated name carries its place", () => {
  const marked = described(titled("Fruit <sold>", WHOLE, { labels: ["<b>Red</b> & co", "Orange", "Yellow", "Green", "Blue"] }));
  assert.equal(marked.detailed.includes("<b>"), false);
  assert.match(marked.detailed, /<th scope="row">&lt;b&gt;Red&lt;\/b&gt; &amp; co<\/th>/);
  assert.match(marked.detailed, /<caption>Data table for: Fruit &lt;sold&gt;<\/caption>/);
  assert.match(described(chart([50, 40, 20, 30, 25], { labels: [" ", "Orange", "Yellow", "Green", "Blue"] })).short, /categories\. Unlabelled segment 1 has the largest value, 50\./);
  assert.match(described(chart([50, 40, 20, 30, 25], { labels: ["Red", "Red", "Yellow", "Green", "Blue"] })).short, /"Red \(segment 1\)" has the largest value, 50\./);
});

test("no total, share or distribution is stated", () => {
  const got = described(titled("Fruit sold"));
  for (const word of ["%", "Total", "distribution", "pie"]) assert.equal(`${got.short}${got.detailed}`.includes(word), false, word);
});

test("a scale that keeps every value on the plot is described", () => {
  for (const r of [{ min: 10 }, { max: 40 }, { min: -5, max: 100 }, { type: "radialLinear" }, { reverse: false }, { startAngle: 90 }, { suggestedMin: 20 }, { beginAtZero: false }, { min: null }]) described(scale(r));
});

test("a scale that is reversed, not linear, or cuts a value off is refused", () => {
  for (const r of [{ reverse: true }, { reverse: "yes" }, { type: "logarithmic" }, { type: "linear" }, { min: 20 }, { max: 30 }, { min: "5" }]) refused(scale(r), POLAR);
});

test("one category, a missing or negative value and a set angle are refused", () => {
  refused(chart([10]), POLAR);
  refused(chart([]), POLAR);
  refused(chart([10, null, 20, 30, 25]), POLAR);
  refused(chart([10, -5, 20, 30, 25]), POLAR);
  refused(chart(WHOLE, { dataset: { angle: [30, 60, 90, 90, 90] } }), POLAR);
  refused(chart(WHOLE, { options: { elements: { arc: { angle: 40 } } } }), POLAR);
  refused(chart(WHOLE, { options: { datasets: { polarArea: { angle: 40 } } } }), POLAR);
});

test("a fault a pie has too keeps the pie's reason", () => {
  const two = chart();
  two.data.datasets.push({ data: WHOLE.slice() });
  refused(two, "multi-dataset-pie");
  refused(chart(WHOLE, { dataset: { hidden: true } }), "hidden-series");
  refused(chart([0, 0, 0, 0, 0]), "invalid-config");
  refused(chart(["10", "40", "20", "30", "25"]), "non-numeric-values");
  refused(chart(WHOLE, { labels: ["Red", "red", "Yellow", "Green", "Blue"] }), "invalid-config");
  refused(chart(WHOLE, { options: { scales: { x: { display: true } } } }), "invalid-config");
  refused(scale({ startAngle: "abc" }), "unsupported-pie-option");
  refused(chart(WHOLE, { dataset: { weight: 0 } }), "unsupported-pie-option");
  refused(chart(WHOLE, { dataset: { clip: 1e40 } }), "unsupported-pie-option");
});

test("a segment with no colour is told, a value of 0 and a coloured outline are not", () => {
  const clear = "rgba(0,0,0,0)";
  const fills = [COLOURS[0], clear, COLOURS[2]];
  const told = described(chart([10, 30, 20], { dataset: { backgroundColor: fills } }));
  assert.deepEqual(told.warnings.map((w) => w.sentence), ['The picture does not show the "Orange" segment.']);
  assert.equal(described(chart([10, 0, 20], { dataset: { backgroundColor: fills } })).warnings, undefined);
  assert.equal(described(chart([10, 30, 20], { dataset: { backgroundColor: fills, borderColor: "#000000", borderWidth: 2 } })).warnings, undefined);
});

test("a cutout, which Chart.js does not draw on a polar area chart, changes nothing", () => {
  assert.deepEqual(describe(chart(WHOLE, { options: { cutout: "50%" } })), describe(chart()));
  const outlines = chart(WHOLE, { options: { cutout: "50%" }, dataset: { backgroundColor: "rgba(0,0,0,0)", borderColor: "#000000", borderWidth: 2 } });
  assert.equal(described(outlines).warnings, undefined);
});
