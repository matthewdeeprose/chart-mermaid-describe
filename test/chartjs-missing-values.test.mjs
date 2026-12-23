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

test("NaN and text are still refused, and so is a null past the last label", () => {
  const reason = (config) => lib.chartjs.describe(config).reason;
  assert.equal(reason(chart("bar", [["G", [4, NaN, 6, 9, 5]]])), "non-numeric-values");
  assert.equal(reason(chart("line", [["G", [4, "7", null, 9, 5]]])), "non-numeric-values");
  assert.equal(reason(chart("bar", [["G", [4, 7, 6, 9, 5, null]]])), "null-values");
  for (const type of ["radar", "pie", "doughnut"]) {
    assert.equal(reason(chart(type, [["G", [4, NaN, 6, 9, 5]]])), "non-numeric-values", type);
    assert.equal(reason(chart(type, [["G", [4, 7, 6, 9, 5, null]]])), "null-values", type);
  }
  assert.equal(reason(chart("scatter", [["G", [{ x: 1, y: NaN }, { x: 2, y: 3 }]]], [])), "non-numeric-values");
  assert.equal(reason(chart("scatter", [["G", [null, { x: 2, y: 3 }]]], [])), "null-values");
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

// ---- A radar, pie, doughnut or scatter chart with a missing value is described.

const GAP_SUBJECTS = ["English", "Maths", "Science", "Art", "PE"];
const radarOf = (series, labels = GAP_SUBJECTS) => chart("radar", series, labels);
const pieOf = (data, labels = ["Bus", "Car", "Walk", "Bike"], type = "pie") => chart(type, [["N", data]], labels);
const points = (data, extra) => ({ type: "scatter", data: { datasets: [{ label: "H", data, ...extra }] } });
const xy = (x, y) => ({ x, y });

test("a radar series with gaps names up to four axes and counts from five, or where a name is empty or repeated", () => {
  assert.match(detailed(radarOf([["Amy", [7, null, 8, 6, 4]]])), /"Amy", averaging 6\. Highest on "Science", lowest on "PE"\. No value on "Maths"\./);
  assert.match(detailed(radarOf([["Amy", [7, null, 8, null, 4]]])), /No value on "Maths" and "Art"\./);
  const ten = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
  assert.match(detailed(radarOf([["Amy", [1, null, null, null, null, null, null, 8, 9, 10]]], ten)), /No value on six of the 10 axes\./);
  assert.match(detailed(radarOf([["Amy", [1, null, 3, 4]]], ["a", "a", "b", "c"])), /No value on one of the four axes\./);
  assert.match(detailed(radarOf([["Amy", [1, null, 3, 4]]], ["a", "", "b", "c"])), /No value on one of the four axes\./);
});

test("a radar gap reads no value in the list and the table, and figures use the values there are", () => {
  const out = detailed(radarOf([["Amy", [7, null, 8, 6, 4]]]));
  assert.match(out, /"Maths": no value/);
  assert.match(out, /Maths\|no value\|/);
  assert.match(detailed(radarOf([["Amy", [null, null, 8, null, null]]])), /"Amy"\. Its one value, 8, is on "Science"\./);
});

test("a radar series with no values says so, with no average, highest or lowest", () => {
  const out = detailed(radarOf([["Amy", [7, 5, 8, 6, 4]], ["Ben", [null, null, null, null, null]]]));
  assert.match(out, /"Ben" has no values\./);
  assert.doesNotMatch(out, /"Ben", averaging|"Ben"\. Its/);
});

test("a radar comparison counts an axis only where both series have a value", () => {
  const out = detailed(radarOf([["Amy", [7, null, 8, 6, 4]], ["Ben", [5, 6, null, 7, 3]]]));
  assert.match(out, /"Amy" is higher than "Ben" on "English" and "PE", and lower on "Art"\./);
  const above = detailed(radarOf([["Amy", [7, null, 8, 6, 4]], ["Ben", [5, 6, 7, 5, 3]]]));
  assert.doesNotMatch(above, /on every axis/);
  const equal = detailed(radarOf([["Amy", [7, null, 8, 6, 4]], ["Ben", [7, 6, 8, 6, 4]]]));
  assert.doesNotMatch(equal, /match on every axis/);
  assert.doesNotMatch(detailed(radarOf([["Amy", [1, null, 2, null, 3]], ["Ben", [null, 4, null, 5, null]]])), /Comparison|higher than|equal on/);
});

test("a pie or doughnut gap is one sentence before the total, and no share of its own", () => {
  for (const type of ["pie", "doughnut"]) {
    const out = detailed(pieOf([12, null, 5, 3], undefined, type));
    assert.match(out, /Car has no value, so each share is a share of the other three\.\nTotal: 20\n/);
    assert.match(out, /Bike: 3 \(15\.0%\)\nCar: no value\n/);
    assert.match(out, /Smallest segment: Bike \(3, 15\.0%\)/);
    assert.match(out, /shows four categories/);
  }
  assert.match(detailed(pieOf([12, null, 5, null])), /Car and Bike have no value, so each share is a share of the other two\./);
  assert.match(detailed(pieOf([1, null, null, null, 4, null, 3, null, 2], ["a", "b", "c", "d", "e", "f", "g", "h", "i"])), /Five of the nine categories have no value, so each share is a share of the other four\./);
  assert.match(detailed(pieOf([1, null, 3], ["A", "A", "B"])), /One of the three categories has no value/);
  assert.match(detailed(pieOf([1, null, 3], ["A", "", "B"])), /One of the three categories has no value/);
  assert.match(detailed(pieOf([12, null, 0, 3])), /Smallest segment: Walk \(0, 0\.0%\)/);
  assert.doesNotMatch(describe(pieOf([12, null, 5, 3])).short, /Car/);
});

test("a pie with one value left says what a one-value pie says, and what the share is of", () => {
  const out = detailed(pieOf([null, null, 5, null]));
  assert.match(out, /Walk is the only segment, at 100\.0% of the total\./);
  assert.match(out, /Bus, Car, and Bike have no value, so the share is of the one value there is\./);
  assert.match(detailed(pieOf([5, null, 5, 5])), /All three segments with a value are equal, at 33\.3% each\./);
});

test("scatter counts only complete points and says how many rows are not points", () => {
  const out = describe(points([xy(1, 3), xy(2, null), xy(3, 6), xy(4, 8), xy(5, 9)]));
  assert.match(out.short, /with four points\./);
  assert.match(text(out.detailed), /One more row has no y value, so it is not a point\./);
  assert.match(text(out.detailed), /The x values run from 1 to 5\./);
  assert.match(detailed(points([xy(1, 3), xy(null, 4), xy(3, null)])), /Two more rows have no x value or no y value, so they are not points\./);
  assert.match(detailed(points([xy(null, 3), xy(2, 4)])), /One more row has no x value, so it is not a point\./);
  assert.doesNotMatch(detailed(points([xy(9, null), xy(2, 4), xy(3, 5)])), /to 9/);
});

test("scatter keeps the row in the table, in the author's order, with no value in the empty cell", () => {
  const out = detailed(points([xy(1, 3), xy(2, null), xy(3, 6)]));
  assert.match(out, /Row\|X value\|Y value\|\n+1\|1\|3\|\n+2\|2\|no value\|\n+3\|3\|6\|/);
});

test("a scatter line says it breaks at a row with no point, unless spanGaps", () => {
  const data = [xy(1, 2), xy(2, 4), xy(3, null), xy(4, 7), xy(5, 9)];
  assert.match(detailed(points(data, { showLine: true })), /with a break at each row that has no point\./);
  assert.doesNotMatch(detailed(points(data, { showLine: true, spanGaps: true })), /break at each row/);
});

test("a whole null row, NaN, text and a list of another length are refused as before; every value missing is no data", () => {
  const reason = (config) => lib.chartjs.describe(config).reason;
  assert.equal(reason(points([null, xy(2, 3)])), "null-values");
  assert.equal(reason(points([xy(1, "3"), xy(2, 3)])), "non-numeric-values");
  assert.equal(reason(points([xy(1, null), xy(null, 3)])), "no-data");
  assert.equal(reason(radarOf([["A", [null, null, null, null, null]]])), "no-data");
  assert.equal(reason(pieOf([null, null, null, null])), "no-data");
  assert.equal(reason(pieOf([null, 5, 3])), "null-values");
  assert.equal(reason(radarOf([["A", [null, 5, 3]]])), "null-values");
});

test("no description of these four types holds null, undefined or NaN, and no gap brings a warning", () => {
  const configs = [
    radarOf([["Amy", [7, null, 8, 6, 4]], ["Ben", [null, undefined, null, null, null]]]),
    radarOf([["Amy", [7, , 8, 6, 4], { fill: true, backgroundColor: "#000" }], ["Ben", [1, 2, null, 3, 1]]]),
    pieOf([12, undefined, , 3]),
    pieOf([12, null, 5, 3], undefined, "doughnut"),
    points([xy(1, undefined), xy(2, 3), xy(3, null), xy(4, 5)], { showLine: true, pointRadius: 3 }),
  ];
  for (const config of configs) {
    const out = describe(config);
    assert.doesNotMatch(out.short + out.detailed, /\b(null|undefined|NaN)\b/);
    assert.equal(out.warnings, undefined, JSON.stringify(out.warnings));
  }
});
