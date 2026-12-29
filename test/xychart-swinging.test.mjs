// A series that swings up and down is not "generally increasing" or "generally decreasing" just because its last
// value is above or below its first. Those words are said only where the mean of the last third of the values is
// away from the mean of the first third, the same way, by more than a quarter of the standard deviation.
// Otherwise the series "fluctuates with no clear trend".
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const describe = (values) => {
  const config = { type: "line", data: { labels: values.map((_, i) => `P${i + 1}`), datasets: [{ label: "S", data: values.slice() }] } };
  const got = lib.chartjs.describe(config);
  assert.equal(got.supported, true, got.reason);
  return got;
};
const said = (got) => `${got.short} ${got.detailed}`;

const SWINGS = {
  "a flat zig-zag": [10, 30, 10, 30, 10, 30],
  "a flat zig-zag ending a little higher": [30, 10, 30, 10, 30, 10, 31],
  "a swing of twelve points ending a little above its start": [20, 40, 20, 40, 20, 40, 20, 40, 20, 40, 20, 42],
  "a swing of twelve points ending a little below its start": [40, 20, 40, 20, 40, 20, 40, 20, 40, 20, 40, 18],
};

for (const [name, values] of Object.entries(SWINGS)) {
  test(`${name} has no clear trend`, () => {
    const got = describe(values);
    assert.ok(got.detailed.includes("fluctuates with no clear trend"), got.detailed);
    assert.ok(!/generally (increasing|decreasing)/.test(said(got)), said(got));
  });
}

const CLIMBS = {
  increasing: [
    [10, 14, 12, 18, 16, 22, 20, 26],
    [10, 30, 15, 35, 20, 40, 25, 45, 30, 50, 35, 55],
  ],
  decreasing: [
    [26, 20, 22, 16, 18, 12, 14, 10],
    [55, 35, 50, 30, 45, 25, 40, 20, 35, 15, 30, 10],
  ],
};

for (const [direction, list] of Object.entries(CLIMBS)) {
  list.forEach((values) => {
    test(`a zig-zag that climbs or falls from end to end stays generally ${direction}: ${values.length} points`, () => {
      const got = describe(values);
      assert.ok(got.detailed.includes(`generally ${direction}`), got.detailed);
      assert.ok(!said(got).includes("no clear trend"), said(got));
    });
  });
}

test("thirds that move the other way from the change between the two ends give no clear trend", () => {
  // Starts at 70 and ends at 10, but the last third averages higher than the first third.
  const got = describe([70, 30, 20, 10, 50, 10, 20, 40, 80, 30, 10]);
  assert.ok(got.detailed.includes("fluctuates with no clear trend"), got.detailed);
  assert.ok(!said(got).includes("generally decreasing"), said(got));
});

test("the ends are compared by thirds, not by halves", () => {
  const got = describe([20, 90, 40, 40, 80, 80, 20, 70, 80, 90, 30, 90]);
  assert.ok(got.detailed.includes("generally increasing"), got.detailed);
});
