// A bar or line chart with a missing value is described, and says where the value is missing.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const chart = (type, series, labels = DAYS, extra = {}) => ({
  type,
  data: { labels, datasets: series.map(([label, data, options]) => ({ label, data, ...options })) },
  ...extra,
});

const describe = (config) => {
  const out = lib.chartjs.describe(config);
  assert.equal(out.supported, true, out.reason);
  return out;
};

const text = (html) => html.replace(/<\/(p|li|h4|tr|caption)>/g, "\n").replace(/<\/t[hd]>/g, "|").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"');
const detailed = (config) => text(describe(config).detailed);

test("a null, an undefined and a hole are each a gap on a bar, a line and a horizontal bar", () => {
  const holed = [4, , 6, 9, 5];
  for (const data of [[4, null, 6, 9, 5], [4, undefined, 6, 9, 5], holed]) {
    for (const config of [chart("bar", [["G", data]]), chart("line", [["G", data]]), chart("bar", [["G", data]], DAYS, { options: { indexAxis: "y" } })]) {
      assert.match(detailed(config), /The "G" series has no value for "Tue"\./);
      assert.match(detailed(config), /Tue\|no value\|/);
    }
  }
});

test("NaN and text are still refused, and so are a null past the last label and gaps on radar, pie, doughnut and scatter", () => {
  const reason = (config) => lib.chartjs.describe(config).reason;
  assert.equal(reason(chart("bar", [["G", [4, NaN, 6, 9, 5]]])), "non-numeric-values");
  assert.equal(reason(chart("line", [["G", [4, "7", null, 9, 5]]])), "non-numeric-values");
  assert.equal(reason(chart("bar", [["G", [4, 7, 6, 9, 5, null]]])), "null-values");
  for (const type of ["radar", "pie", "doughnut"]) assert.equal(reason(chart(type, [["G", [4, null, 6, 9, 5]]])), "null-values", type);
  assert.equal(reason(chart("scatter", [["G", [{ x: 1, y: null }, { x: 2, y: 3 }]]], [])), "null-values");
});

test("every value missing is no data, and an empty list is no data as before", () => {
  const reason = (config) => lib.chartjs.describe(config).reason;
  assert.equal(reason(chart("bar", [["G", [null, null, null, null, null]]])), "no-data");
  assert.equal(reason(chart("line", [["G", [null]], ["B", [null, null]]])), "no-data");
  assert.equal(reason(chart("bar", [["G", [1, 2, 3, 4, 5]], ["B", []]])), "no-data");
});

test("every figure uses the values there are, and each place keeps its own label", () => {
  const out = detailed(chart("bar", [["G", [null, 2, null, 8, 5]]]));
  assert.match(out, /Highest value: 8 \("Thu"\)\./);
  assert.match(out, /Lowest value: 2 \("Tue"\)\./);
  assert.match(out, /Average value: 5\./);
  const line = detailed(chart("line", [["G", [null, 7, null, 2, 9]]]));
  assert.match(line, /peaks at 9 \("Fri"\)\./);
  assert.match(line, /lowest point at 2 \("Thu"\)\./);
  const tied = detailed(chart("bar", [["G", [9, null, 9, 1, null]]]));
  assert.match(tied, /Highest value: 9 \("Mon" and "Wed"\)\./);
});

test("no description holds the word null, undefined or NaN", () => {
  for (const data of [[null, 2, 3, 4, 5], [4, , 6, 9, 5], [4, 7, 6, 9, undefined], [null, null, 6, null, null]]) {
    for (const type of ["bar", "line"]) {
      const out = describe(chart(type, [["G", data], ["B", [1, 2, 3, 4, 5]]]));
      assert.doesNotMatch(out.short + out.detailed, /\b(null|undefined|NaN)\b/);
    }
  }
});

test("the gap sentence names up to four places and counts from five, or where a label repeats or is empty", () => {
  assert.match(detailed(chart("bar", [["G", [null, 2, null, null, null]]])), /has no value for "Mon", "Wed", "Thu", and "Fri"\./);
  const ten = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
  assert.match(detailed(chart("bar", [["G", [1, null, null, null, null, null, null, 8, 9, 10]]], ten)), /has no value for six of the 10 categories\./);
  assert.match(detailed(chart("bar", [["G", [1, null, 3]]], ["A", "A", "A"])), /has no value for one of the three categories\./);
  assert.match(detailed(chart("bar", [["G", [1, null, 3]]], ["A", "", "B"])), /has no value for one of the three categories\./);
  assert.match(detailed(chart("bar", [["G", [1, 2, 3, 4, 5]], ["B", [null, null, null, null, null]]])), /The "B" series has no values\./);
});

test("a list that is only shorter keeps its sentence, and a shorter one with a gap counts every place without a value", () => {
  assert.match(detailed(chart("bar", [["G", [4, 7, 6, 9]]])), /The "G" series has four values for five declared days\./);
  const both = detailed(chart("bar", [["G", [4, null, 6]]]));
  assert.match(both, /The "G" series has no value for "Tue", "Thu", and "Fri"\./);
  assert.doesNotMatch(both, /declared/);
});

test("a gap at the end gives the figures a shorter list gives; only the construction sentence differs", () => {
  for (const type of ["bar", "line"]) {
    const gap = describe(chart(type, [["G", [4, 7, 6, 9, null]]]));
    const short = describe(chart(type, [["G", [4, 7, 6, 9]]]));
    assert.equal(gap.short, short.short);
    assert.equal(gap.detailed.replace(/The "G" series has no value for "Fri"\./, "X").replace(/&quot;/g, '"'), short.detailed.replace(/The "G" series has four values for five declared days\./, "X").replace(/&quot;/g, '"'));
  }
});

test("the takeaway compares averages only where every series has values at the same places", () => {
  const same = describe(chart("line", [["G", [4, null, 6, 9, 5]], ["B", [1, null, 2, 3, 1]]]));
  assert.match(same.short, /The "G" series shows the highest overall values\./);
  const apart = describe(chart("line", [["G", [4, null, 6, 9, 5]], ["B", [1, 7, null, 3, 1]]]));
  assert.match(apart.short, /The chart's series do not all have values for the same days\./);
  assert.match(text(apart.detailed), /The chart's series do not all have values for the same days\./);
  const counts = describe(chart("line", [["G", [4, null, 6, 9, 5]], ["B", [1, 7, 2, 3, 1]]]));
  assert.match(counts.short, /The chart's series have different numbers of values\./);
  assert.match(text(counts.detailed), /the "G" series has four and the "B" series has five\./);
  assert.match(detailed(chart("bar", [["G", [1, 2, 3, 4, 5]], ["B", [null, null, null, null, null]]])), /the "B" series has none\./);
});

test("a series with no values gets no highest, lowest, trend or average sentence", () => {
  for (const type of ["bar", "line"]) {
    const out = detailed(chart(type, [["G", [1, 2, 3, 4, 5]], ["B", [null, null, null, null, null]]]));
    assert.doesNotMatch(out, /in the "B" series|The "B" series (peaks|reaches|shows|rises|falls)/);
  }
});

test("a gap is not a match, and throughout needs the gaps in the same places", () => {
  const same = detailed(chart("line", [["G", [4, null, 6, 9, 5]], ["B", [4, null, 6, 9, 5]]]));
  assert.match(same, /"G" and "B" have the same values throughout\./);
  const apart = detailed(chart("line", [["G", [4, null, 6, 9, 5]], ["B", [4, 7, 6, 9, 5]]]));
  assert.match(apart, /"G" and "B" have the same value at "Mon", "Wed", "Thu" and "Fri"\./);
  const other = detailed(chart("line", [["G", [4, 7, 6, 9, 5]], ["B", [4, null, 6, 9, 5]]]));
  assert.match(other, /"G" and "B" have the same value at "Mon", "Wed", "Thu" and "Fri"\./);
});

test("the overall change runs to the last value there is, and no start is claimed where the first place is a gap", () => {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  assert.match(detailed(chart("line", [["G", [10, 12, 15, 19, 24, null]]], months)), /Overall increase of 140\.0% from start to end\./);
  const leading = detailed(chart("line", [["G", [null, 12, 15, 19, 24, 30]]], months));
  assert.doesNotMatch(leading, /from start to end|at the start/);
});

test("a trend says no more than the values there are support across a gap", () => {
  // Two raised values either side of a gap are not one stretch.
  const stretch = detailed(chart("line", [["G", [1, 1, 9, null, 9, 1, 1, 1, 1, 1]]], ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]));
  assert.doesNotMatch(stretch, /raised stretch/);
  // No "start" where the first place has no value.
  assert.doesNotMatch(detailed(chart("line", [["G", [null, 2, 4, 3, 8, 6, 9, 7]]], ["a", "b", "c", "d", "e", "f", "g", "h"])), /from start to end/);
  // A run of equal values with a gap inside it is not counted as one peak.
  const run = detailed(chart("line", [["G", [1, 5, 2, 8, null, 8, 3, 6, 1]]], ["a", "b", "c", "d", "e", "f", "g", "h", "i"]));
  assert.doesNotMatch(run, /rises and falls repeatedly/);
});

test("a gap brings no picture warning from describe(config)", () => {
  const clear = (extra) => chart("bar", [["G", [1, 2, 3, 4, 5]], ["B", [null, null, null, null, null], extra]]);
  for (const config of [
    clear({}),
    clear({ backgroundColor: "rgba(0,0,0,0)" }),
    chart("bar", [["G", [4, null, 6, 9, 5]], ["B", [1, 2, null, 3, 1]]], DAYS, { options: { scales: { y: { min: 0 } } } }),
    chart("line", [["G", [4, null, 6, null, 5]]]),
    chart("line", [["G", [null, 7, null, 2, 9], { fill: true, backgroundColor: "#000" }], ["B", [null, 1, null, 1, 1]]]),
  ]) {
    const out = describe(config);
    assert.equal(out.warnings, undefined, JSON.stringify(out.warnings));
  }
});

test("a set axis end does not refuse a chart for its gap", () => {
  assert.equal(describe(chart("bar", [["G", [4, null, 6, 9, 5]]], DAYS, { options: { scales: { y: { min: 2, max: 10 } } } })).supported, true);
  assert.equal(describe(chart("bar", [["G", [-4, null, -6, -9, -5]]], DAYS, { options: { scales: { y: { max: -1 } } } })).supported, true);
});
