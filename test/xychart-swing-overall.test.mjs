// A series that is told "fluctuates with no clear trend" is not then told "Overall increase of N% from start to end."
// or the decrease form: the percentage reads as the rise or fall just denied. Every other series keeps the sentence.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const describe = (values) => {
  const config = { type: "line", data: { labels: values.map((_, i) => `P${i + 1}`), datasets: [{ label: "S", data: values.slice() }] } };
  const got = lib.chartjs.describe(config);
  assert.equal(got.supported, true, got.reason);
  return got.detailed;
};
const PERCENT = /Overall (increase|decrease) of/;

const SWINGS = {
  "a swing ending higher than it starts": [10, 48, 10, 30, 25],
  "a swing ending lower than it starts": [50, 10, 30, 10, 48, 10],
  "a swing with a gap": [10, 48, null, 10, 30, 25],
};

for (const [name, values] of Object.entries(SWINGS)) {
  test(`${name} is given no start-to-end percentage`, () => {
    const detailed = describe(values);
    assert.ok(detailed.includes("fluctuates with no clear trend"), detailed);
    assert.ok(!PERCENT.test(detailed), detailed);
  });
}

const KEEPERS = {
  "a steady rise": [[10, 20, 30, 40, 50, 60], "Overall increase of 500.0% from start to end."],
  "a steady fall": [[60, 50, 40, 30, 20, 10], "Overall decrease of 83.3% from start to end."],
  "a generally increasing series": [[10, 14, 12, 18, 16, 22, 20, 26], "Overall increase of 160.0% from start to end."],
  "a mostly level series": [[10, 10, 10, 10, 10, 10, 10, 30], "Overall increase of 200.0% from start to end."],
  "a series that turns once": [[10, 100, 70, 50, 30, 18], "Overall increase of 80.0% from start to end."],
};

for (const [name, [values, sentence]] of Object.entries(KEEPERS)) {
  test(`${name} keeps its start-to-end percentage`, () => {
    const detailed = describe(values);
    assert.ok(detailed.includes(sentence), detailed);
  });
}

test("a swing that starts near zero keeps the sentence naming its two end values", () => {
  const detailed = describe([0.2, 48, 10, 40, 12, 35]);
  assert.ok(detailed.includes("fluctuates with no clear trend"), detailed);
  assert.ok(detailed.includes("Overall, the values go from 0.2 at the start to 35 at the end."), detailed);
});

test("the same holds for a chart given to the shared builder directly, as the Mermaid line chart is", () => {
  const chart = { type: "xychart", title: "", accTitle: "", accDescr: "", orientation: "vertical", xAxis: { kind: "band", title: null, categories: ["a", "b", "c", "d", "e"] }, yAxis: null, series: [{ kind: "line", name: null, values: [10, 48, 10, 30, 25] }] };
  const text = lib.render.renderText(lib.charts.buildXychartModel(chart));
  const all = JSON.stringify(text);
  assert.ok(all.includes("fluctuates with no clear trend"), all);
  assert.ok(!PERCENT.test(all), all);
});
