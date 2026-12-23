// One hidden mark does not hide the series: where some bars or points can be seen and some cannot, describe(config) says "some"; it says the
// picture does not show the series only where not one of its marks can be seen. And a radar series whose dots reach past the fill over it, or
// that is curved, is not said to be hidden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const DAYS = ["Mon", "Tue", "Wed"];
const BLUE = "rgb(0, 0, 220)";
const CLEAR = "rgba(0, 0, 0, 0)";
const told = (config) => {
  const got = describe(config);
  assert.equal(got.supported, true);
  return (got.warnings || []).map((w) => w.sentence);
};
const one = (type, dataset) => ({ type, data: { labels: DAYS.slice(), datasets: [{ label: "Plants", data: [4, 7, 6], ...dataset }] } });
const scatter = (dataset) => ({ type: "scatter", data: { datasets: [{ label: "Plants", data: [{ x: 1, y: 4 }, { x: 2, y: 7 }, { x: 3, y: 6 }], backgroundColor: BLUE, ...dataset }] } });

const SOME_BARS = ['The picture does not show some bars of "Plants".'];
const SOME_POINTS = ['The picture does not show some points of "Plants".'];
const WHOLE = ['The picture does not show "Plants".'];

test("a bar series: one bar hidden says some bars, all hidden says the series", () => {
  assert.deepEqual(told(one("bar", { backgroundColor: [BLUE, CLEAR, BLUE] })), SOME_BARS);
  assert.deepEqual(told(one("bar", { backgroundColor: [CLEAR, BLUE, CLEAR] })), SOME_BARS);
  assert.deepEqual(told(one("bar", { backgroundColor: CLEAR })), WHOLE);
});

test("a bar of value 0 is not a hidden bar", () => {
  assert.deepEqual(told(one("bar", { data: [4, 0, 6], backgroundColor: [BLUE, CLEAR, BLUE] })), []);
});

test("a scatter series: one point hidden says some points, all hidden says the series", () => {
  assert.deepEqual(told(scatter({ pointRadius: [3, 0, 3] })), SOME_POINTS);
  assert.deepEqual(told(scatter({ pointRadius: [0, 3, 0] })), SOME_POINTS);
  assert.deepEqual(told(scatter({ pointRadius: 0 })), WHOLE);
});

test("a line drawn as dots only: one dot hidden says some points, all hidden says the series", () => {
  const dots = (pointRadius) => one("line", { showLine: false, backgroundColor: BLUE, pointRadius });
  assert.deepEqual(told(dots([3, 0, 3])), SOME_POINTS);
  assert.deepEqual(told(dots(0)), WHOLE);
});

test("a radar drawn as dots only: one dot hidden says some points, all hidden says the series", () => {
  const dots = (pointRadius) => one("radar", { showLine: false, fill: false, backgroundColor: BLUE, pointRadius });
  assert.deepEqual(told(dots([3, 0, 3])), SOME_POINTS);
  assert.deepEqual(told(dots(0)), WHOLE);
});

test("a line that shows says nothing of its hidden points", () => {
  assert.deepEqual(told(one("line", { borderColor: BLUE, pointRadius: [3, 0, 3] })), []);
  assert.deepEqual(told(scatter({ showLine: true, borderColor: BLUE, pointRadius: [3, 0, 3] })), []);
});

test("a radar series under a solid fill is told only where its dots do not reach past the fill, and it is not curved", () => {
  const radar = (front, back) => ({
    type: "radar",
    data: {
      labels: DAYS.slice(),
      datasets: [
        { label: "Front", data: [8, 7, 9], backgroundColor: "rgb(220, 0, 0)", borderColor: "rgb(220, 0, 0)", ...front },
        { label: "Back", data: [8, 7, 9], backgroundColor: BLUE, borderColor: BLUE, ...back },
      ],
    },
    options: { scales: { r: { min: 0, max: 10 } } },
  });
  const BACK = ['The picture does not show "Back".'];
  assert.deepEqual(told(radar({}, {})), BACK, "the same values and the same dots");
  assert.deepEqual(told(radar({}, { pointRadius: 8 })), [], "bigger dots ring the front shape");
  assert.deepEqual(told(radar({}, { borderWidth: 12 })), [], "a wider line shows past the front shape");
  assert.deepEqual(told(radar({}, { tension: 0.4 })), [], "a curved series behind");
  assert.deepEqual(told(radar({ tension: 0.4 }, {})), [], "a curved series in front");
  assert.deepEqual(told(radar({}, { data: [3, 3, 3], pointRadius: 8 })), BACK, "well inside the front, big dots and all");
});
