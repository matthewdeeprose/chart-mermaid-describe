// CD-123: describe(config) carries the drawn-chart call's refusals wherever a config shows them (owner ruling 1, register 409; ruling 2,
// register 411; rulings 5 and 6, register 413; seat 59's decisions, registers 410 and 412). Each refused config sits beside a neighbour that
// must still be described, so a rule that refused everything would turn these tests red. Also the shared readers the rules use.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const read = lib.chartjsRead;

const DAYS = ["Mon", "Tue", "Wed"];
const SEVEN = ["a", "b", "c", "d", "e", "f", "g"];
const RED = "rgb(220, 0, 0)";
const BLUE = "rgb(0, 0, 220)";
const INVALID = { supported: false, reason: "invalid-config" };
const describe = (config) => lib.chartjs.describe(config);

const bar = (dataset = {}, options = {}) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], backgroundColor: RED, ...dataset }] }, options });
const line = (dataset = {}, options = {}) => ({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], borderColor: RED, backgroundColor: RED, ...dataset }] }, options });
const twoLines = (first = {}, second = {}) => ({
  type: "line",
  data: { labels: DAYS.slice(), datasets: [{ label: "North", data: [5, 6, 7], borderColor: RED, backgroundColor: RED, ...first }, { label: "South", data: [1, 2, 3], borderColor: BLUE, backgroundColor: BLUE, ...second }] },
});
const doughnut = (dataset = {}, options = {}) => ({ type: "doughnut", data: { labels: ["Red", "Blue", "Yellow"], datasets: [{ data: [50, 30, 20], backgroundColor: ["#ff0000", "#0000ff", "#ffff00"], ...dataset }] }, options });
const radar = (first = {}, second = {}, scale = { min: 0, max: 100 }) => ({
  type: "radar",
  data: { labels: SEVEN.slice(), datasets: [{ label: "Big", data: [90, 90, 90, 90, 90, 90, 90], borderColor: RED, ...first }, { label: "Small", data: [40, 40, 40, 40, 40, 40, 40], borderColor: BLUE, ...second }] },
  options: { scales: { r: scale } },
});
const scatter = (datasets) => ({ type: "scatter", data: { datasets } });
const S3 = () => [{ x: 1, y: 1 }, { x: 2, y: 5 }, { x: 3, y: 2 }];

const refusedBesideDescribed = (refused, described, name) => {
  assert.deepEqual(describe(refused), INVALID, `${name}: refused`);
  assert.equal(describe(described).supported, true, `${name}: its neighbour is described`);
};

test("the shared readers: a colour as drawn, a dash as drawn, names heard alike, the least padding", () => {
  assert.deepEqual(read.readColourRGBA("red"), [255, 0, 0, 1]);
  assert.deepEqual(read.readColourRGBA("#f00"), [255, 0, 0, 1]);
  assert.deepEqual(read.readColourRGBA("rgb(100% 0% 0% / 50%)"), [255, 0, 0, 0.5]);
  assert.deepEqual(read.readColourRGBA("hsl(120deg, 100%, 25%)"), [0, 128, 0, 1]);
  assert.equal(read.readColourRGBA("lab(50 0 0)"), null);
  assert.equal(read.sameDrawnColour("#ff0000", "rgb(255, 0, 0)"), true);
  assert.equal(read.sameDrawnColour("red", "rgba(255, 0, 0, 0.5)"), false);
  assert.equal(read.borderStandsOut("rgba(255, 0, 0, 0.5)", "red"), false, "red at half opacity over red is red");
  assert.equal(read.borderStandsOut("#fff", "red"), true);
  assert.equal(read.dashIsSeen(read.readDashPattern([1, 5000])), false, "1 in 5001 is under 1 in 20");
  assert.equal(read.dashIsSeen(read.readDashPattern([1, 10])), true, "1 in 11");
  assert.equal(read.dashIsSeen(read.readDashPattern([0.5, 5])), false, "no dash a pixel long");
  assert.equal(read.dashIsSeen(read.readDashPattern([0, 8], 3)), true, "a round cap draws a dot");
  assert.equal(read.dashCountsAsSolid(read.readDashPattern([100000, 1])), true);
  assert.equal(read.dashCountsAsSolid(read.readDashPattern([6, 4])), false);
  assert.deepEqual(read.namesHeardAlike(["Control", "control"]), [0, 1]);
  assert.deepEqual(read.namesHeardAlike(["Group A", "Group  A"]), [0, 1]);
  assert.deepEqual(read.namesHeardAlike(["Control", "Contr​ol"]), [0, 1]);
  assert.equal(read.namesHeardAlike(["Sales", "Sales"]), null, "names written the same are the words' own to tell apart");
  assert.equal(read.namesHeardAlike(["North", "South", "", " "]), null, "blank names are worded as unlabelled");
  assert.equal(read.readLeastPadding({ top: -25, bottom: 25 }), -25);
  assert.equal(read.readLeastPadding(10), 10);
  assert.equal(read.readLeastPadding(undefined), 0);
});

// CD-164 (register 492): a series the config draws with nothing to see is described from its data, with a warning, beside a neighbour described with none.
// CD-164-2 (register 494): the same for the series under another's fill, bars that overlap, a doughnut's inner border, a clip too large, and a radar or scatter series.
const describedWithWarning = (unseen, neighbour, expected, name) => {
  const got = describe(unseen);
  const plain = describe(neighbour);
  assert.equal(plain.supported, true, `${name}: its neighbour is described`);
  assert.equal(got.supported, true, `${name}: described`);
  assert.deepEqual(got.warnings.map((w) => `${w.kind}:${w.series ?? ""}`), expected, `${name}: its warnings`);
  // A neighbour may carry a warning of its own (two series in one colour, register 494), so its data words are read from `dataOnly` where it has one.
  const words = plain.dataOnly || plain;
  assert.deepEqual(got.dataOnly, { short: words.short, shortHTML: words.shortHTML, detailed: words.detailed }, `${name}: its data words are its neighbour's`);
};

// CD-166 (ruling 498-1): a chart that the settings cannot say is hidden is described with NO warning, its data words its neighbour's.
const describedWithNone = (chart, neighbour, name) => {
  const got = describe(chart);
  const plain = describe(neighbour);
  assert.equal(got.supported, true, `${name}: described`);
  assert.equal(got.warnings, undefined, `${name}: no warning`);
  assert.deepEqual({ short: got.short, shortHTML: got.shortHTML, detailed: got.detailed }, { short: plain.short, shortHTML: plain.shortHTML, detailed: plain.detailed }, `${name}: its data words are its neighbour's`);
};

test("CD-120a A5, A6, A7, A8, A9, A10, A11, A13: what a bar or line config shows is refused or warned of, and its neighbour described", () => {
  describedWithWarning(bar({ backgroundColor: "transparent", borderColor: RED, borderWidth: 2, borderSkipped: true }), bar({ backgroundColor: "transparent", borderColor: RED, borderWidth: 2, borderSkipped: false }), ["series-not-seen:0"], "A5");
  describedWithWarning(line({ showLine: false, pointStyle: "cross", pointBorderWidth: 0 }), line({ showLine: false, pointStyle: "cross", pointBorderWidth: 2 }), ["series-not-seen:0"], "A6");
  describedWithWarning(line({ pointRadius: 0, borderDash: [0.001, 5000] }), line({ pointRadius: 0, borderDash: [6, 4] }), ["series-not-seen:0"], "A7 dash");
  // A segment style is a function the config cannot answer for: described with no warning, as its neighbour is.
  assert.deepEqual(describe(line({ pointRadius: 0, segment: { borderColor: () => "transparent" } })), describe(line({ segment: { borderColor: () => "transparent" } })), "A7 segment, its points carry it");
  refusedBesideDescribed(bar({ clip: -284 }), bar({ clip: 4 }), "A8");
  refusedBesideDescribed(bar({ clip: { left: -400, top: 0, right: 0, bottom: 0 } }), bar({ clip: { left: 0, top: 0, right: 0, bottom: 0 } }), "A8 edges");
  refusedBesideDescribed(bar({ minBarLength: 100 }), bar({ minBarLength: 1 }), "A9 minBarLength");
  refusedBesideDescribed(bar({ inflateAmount: 60 }), bar({ inflateAmount: 1 }), "A9 inflateAmount");
  // Bars that reach into the next category are described, with the drawn call's own sentence for the first two categories (register 494, ruling 494-2).
  describedWithWarning(bar({ barPercentage: 20 }), bar({ barPercentage: 1, categoryPercentage: 1 }), ["bars-overlap:"], "A10");
  assert.equal(describe(bar({ barPercentage: 20 })).warnings[0].sentence, 'The picture draws the bars for "Mon" and "Tue" over each other.', "A10 names the first two categories");
  // A thickness from a function cannot be read: described with no warning, as its neighbour is.
  assert.deepEqual(describe(bar({ barThickness: () => 300 })), describe(bar()), "A10 a thickness from a function");
  // A value past a set end is described with a sentence on what the picture leaves out; with nothing left to see it stays refused.
  assert.ok(describe(bar({}, { scales: { y: { max: 4 } } })).detailed.includes("<p>The y-axis ends at 4, so the picture does not show values over 4.</p>"), "A11 max");
  assert.ok(describe(line({}, { scales: { y: { min: 4 } } })).detailed.includes("<p>The y-axis starts at 4, so the picture does not show values under 4.</p>"), "A11 min, line");
  refusedBesideDescribed(bar({}, { scales: { y: { min: 9 } } }), bar({}, { scales: { y: { max: 5 } } }), "A11 nothing left");
  const generate = { plugins: { legend: { labels: { generateLabels: () => [{ text: "Apples" }] } } } };
  refusedBesideDescribed(bar({}, generate), bar({}, { plugins: { legend: { display: false, labels: { generateLabels: () => [] } } } }), "A13, beside a legend that is off");
});

test("CD-122a B2, B3, B5: a series under another's fill or under full-width bars is described, with a warning; one that shows is described with none", () => {
  // The series drawn first is on top, so "South", the second, is the one under North's fill (register 494, ruling 494-2).
  describedWithWarning(twoLines({ fill: true }), twoLines({ fill: true, backgroundColor: "rgba(220, 0, 0, 0.5)" }), ["series-not-seen:1"], "B2 fill true");
  for (const fill of ["origin", "start", "stack", { value: 0 }, { target: "origin" }]) describedWithWarning(twoLines({ fill }), twoLines(), ["series-not-seen:1"], `B2 fill ${JSON.stringify(fill)}`);
  describedWithWarning(twoLines({ fill: { target: "origin", above: RED }, backgroundColor: "rgba(220, 0, 0, 0.3)" }), twoLines({ fill: { target: "origin", below: RED }, backgroundColor: "rgba(220, 0, 0, 0.3)" }), ["series-not-seen:1"], "B2 the above colour");
  const stackedOf = (alpha) => ({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [9, 9, 9], fill: true, backgroundColor: `rgba(220, 0, 0, ${alpha})` }, { label: "B", data: [8, 8, 8], fill: true, backgroundColor: `rgba(0, 220, 0, ${alpha})` }, { label: "C", data: [1, 2, 3], borderColor: BLUE }] } });
  // A and B set no line colour, so both are drawn in Chart.js's own 10 per cent black (another dataset sets a colour, so the palette is off): the same colour, told once.
  // CD-166 (ruling 498-1; CD-165 T8(b)): a fill hides what is under it only when it is fully solid, so two fills at 0.6 (0.84 together) do not cover, and
  // the line under them showed through plainly at 0.8 and 0.9. Two at 1 cover.
  describedWithWarning(stackedOf(1), stackedOf(0.3), ["series-not-seen:1", "series-not-seen:2"], "two solid fills cover (B under A's, C under both; B is then not told by its colour)");
  // Their lines are too faint to see and their point fills (red, green) differ, so A and B are not one colour.
  describedWithNone(stackedOf(0.6), stackedOf(0.3), "fills at 0.6 do not cover (CD-166: they add to 0.84, and the line shows through)");
  const mixed = (barExtra) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "North", data: [3, 5, 4], backgroundColor: RED, ...barExtra }, { type: "line", label: "South", data: [2, 1, 3], borderColor: BLUE, backgroundColor: BLUE }] } });
  describedWithWarning(mixed({ barPercentage: 1, categoryPercentage: 1 }), mixed({}), ["series-not-seen:1"], "B3 full-width bars");
  const oneDay = (barPercentage) => ({ type: "bar", data: { labels: ["Mon"], datasets: [{ label: "North", data: [5], backgroundColor: RED }, { label: "South", data: [3], backgroundColor: BLUE }] }, options: { datasets: { bar: { barPercentage } } } });
  describedWithWarning(oneDay(6), oneDay(3), ["bars-behind:1"], "B5: at 6 the second bar is under the first in the plot; at 3 part of it shows");
  // A fill drawn by a function cannot be read: described with no warning (nothing is known about the picture).
  const unread = describe(twoLines({ fill: true, backgroundColor: () => "red" }));
  assert.equal(unread.supported, true, "B2 a colour from a function: described");
  assert.equal(unread.warnings, undefined, "B2 a colour from a function: no warning");
});

test("CD-122a B8 and B10: a negative padding is described with a title warning (CD-164-3, register 495); names heard alike are refused on every type", () => {
  describedWithWarning(bar({}, { plugins: { title: { display: true, text: "Weekly sales", padding: { top: -25, bottom: 25 } } } }), bar({}, { plugins: { title: { display: true, text: "Weekly sales", padding: { top: 0, bottom: 25 } } } }), ["title-not-seen:"], "B8 title");
  // A layout padding that is negative where the title sits cuts the title off; with no title drawn on that side nothing the words state is known to be cut.
  const titled = (layout) => bar({}, { layout, plugins: { title: { display: true, text: "Weekly sales" } } });
  describedWithWarning(titled({ padding: { top: -25 } }), titled({ padding: { top: 0 } }), ["title-not-seen:"], "B8 layout, a title at the top");
  assert.equal(describe(titled({ padding: { bottom: -25 } })).warnings, undefined, "B8 layout, negative at the bottom, a title at the top: nothing is cut that the words state");
  assert.equal(describe(bar({}, { layout: { padding: { top: -25 } } })).warnings, undefined, "B8 layout, no title: described with no warning");
  describedWithWarning(bar({}, { scales: { y: { title: { display: true, text: "Units", padding: { top: -25, bottom: 25 } } } } }), bar({}, { scales: { y: { title: { display: true, text: "Units", padding: { top: 4, bottom: 25 } } } } }), ["title-not-seen:"], "B8 axis title");
  const twoBars = (second) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Control", data: [3, 5, 4] }, { label: second, data: [2, 4, 6] }] } });
  refusedBesideDescribed(twoBars("control"), twoBars("Treatment"), "B10 bar");
  const caseOnly = doughnut();
  caseOnly.data.labels = ["Red", "red", "RED"];
  refusedBesideDescribed(caseOnly, doughnut(), "R10 doughnut segments");
  refusedBesideDescribed(scatter([{ label: "Group A", data: S3() }, { label: "Group A", data: [{ x: 4, y: 4 }] }]), scatter([{ label: "Group A", data: S3() }, { label: "Group B", data: [{ x: 4, y: 4 }] }]), "P7 scatter");
});

test("CD-120d F1, F5, F6 and CD-122d D3: a doughnut's inner border and a clip too large are described, with a warning; one colour as drawn is described", () => {
  // An inner border no longer says "ring-thin" from the settings (CD-166, ruling 498-1; CD-165 T6): a wide ring with one shows four plain colours, and the
  // drawn call counts the ring's own pixels.
  describedWithNone(doughnut({ borderWidth: 4, borderAlign: "inner" }), doughnut({ borderWidth: 4, borderAlign: "center" }), "F1");
  // A border the config cannot answer for (a function) is described with no warning.
  assert.equal(describe(doughnut({ borderWidth: 4, borderAlign: "inner", borderColor: () => "red" })).warnings, undefined, "F1 a colour from a function");
  describedWithWarning(doughnut({ clip: 1e39 }), doughnut({ clip: 1e38 }), ["series-not-seen:0"], "F5 1e39 draws nothing");
  assert.equal(describe(doughnut({ clip: 1e39 })).warnings[0].sentence, "The picture does not show the doughnut.", "F5 says the doughnut");
  assert.equal(describe(doughnut({ clip: 1e38 })).supported, true, "F5 1e38 drew whole (measured, CD-123)");
  // CD-164-3 (register 495): a clip too large on a bar is described too, with the series-not-seen warning.
  describedWithWarning(bar({ clip: 1e39 }), bar({ clip: 1e38 }), ["series-not-seen:0"], "F5 on a bar");
  // One colour as drawn is still described, with no warning (register 492: the data is always described; a flat disc is a picture matter).
  const same = (flat, neighbour, name) => assert.deepEqual(describe(flat), describe(neighbour), name);
  same(doughnut({ backgroundColor: ["#ff0000", "red", "#f00"], borderWidth: 0 }), doughnut({ backgroundColor: ["#ff0000", "red", "#f00"], borderWidth: 2, borderColor: "#fff" }), "F6 spellings");
  same(doughnut({ backgroundColor: "#ff0000", borderColor: "rgba(255, 0, 0, 0.5)" }), doughnut({ backgroundColor: "#ff0000", borderColor: "#ffffff" }), "D3 a border of the fill's colour");
  same(doughnut({ backgroundColor: "#ff0000", borderColor: "#ffffff", borderDash: [1, 100000] }), doughnut({ backgroundColor: "#ff0000", borderColor: "#ffffff", borderDash: [4, 4] }), "D3 a dash under 1 in 20");
});

test("CD-120r DR7, DR8, DR10 and CD-122d R1: what a radar config shows", () => {
  describedWithWarning(radar({ borderDash: [0, 1000], pointRadius: 0 }), radar({ borderDash: [2, 6], pointRadius: 0 }), ["series-not-seen:0"], "DR7");
  // CD-164-3 (register 495): axis names a backdrop or an angle line covers are described, with the axis-names warning, beside a neighbour that has none.
  describedWithWarning(radar({}, {}, { min: 0, max: 100, pointLabels: { backdropColor: "#666", color: "#666" } }), radar({}, {}, { min: 0, max: 100, pointLabels: { backdropColor: "#fff", color: "#666" } }), ["axis-names-not-seen:"], "DR8 same colour");
  // CD-166 (ruling 498-1; CD-165 T7): a backdrop padding or an angle line wider than the limits is described with no warning (all the names showed).
  describedWithNone(radar({}, {}, { min: 0, max: 100, pointLabels: { backdropColor: "#fff", backdropPadding: 300 } }), radar({}, {}, { min: 0, max: 100, pointLabels: { backdropColor: "#fff", backdropPadding: 4 } }), "DR8 padding");
  describedWithNone(radar({}, {}, { min: 0, max: 100, angleLines: { lineWidth: 600, color: "#fff" } }), radar({}, {}, { min: 0, max: 100, angleLines: { lineWidth: 2, color: "#fff" } }), "DR8 angle line");
  // A padding or a width the config cannot read says nothing about the names: described with no warning.
  assert.equal(describe(radar({}, {}, { min: 0, max: 100, pointLabels: { backdropColor: "#fff", backdropPadding: () => 4 } })).warnings, undefined, "DR8 a padding from a function");
  assert.equal(describe(radar({}, {}, { min: 0, max: 100, angleLines: { lineWidth: () => 2, color: "#fff" } })).warnings, undefined, "DR8 an angle line width from a function");
  refusedBesideDescribed(radar({ label: ["a", "b"] }), radar({ label: "a b" }), "DR10");
  describedWithWarning(radar({ backgroundColor: "red" }), radar({ backgroundColor: "rgba(255, 0, 0, 0.5)" }), ["series-not-seen:1"], "R1 an opaque background and no fill key");
  describedWithWarning(radar({ data: [10, 10, 10, 10, 10, 10, 10], backgroundColor: "red", fill: "end" }), radar({ data: [10, 10, 10, 10, 10, 10, 10], backgroundColor: "red", fill: false }), ["series-not-seen:1"], "R1 fill end over a series outside it");
});

test("CD-120p P3 and CD-122a B4: what a scatter config shows", () => {
  const joined = (dash) => scatter([{ label: "S", data: S3(), showLine: true, borderDash: dash, borderColor: RED }]);
  // CD-164-3 (register 495): a joined line a dash would hide is described, with the line-not-seen warning.
  describedWithWarning(joined([4.5, 100000]), joined([6, 4]), ["line-not-seen:0"], "P3");
  const big = (colour, data, extra = {}) => ({ label: `Big ${colour}`, data, backgroundColor: colour, borderColor: colour, pointRadius: 20, ...extra });
  const small = { label: "Small", data: S3(), backgroundColor: RED, borderColor: RED, pointRadius: 2 };
  // Two bigs together cover every point of the small series; one covers only its first point, so that chart shows and has no warning. The neighbour of
  // the first is the same chart with a small series too wide to be covered, so its data words are the same.
  const wide = { ...small, pointRadius: 30 };
  describedWithWarning(scatter([big(BLUE, [{ x: 1, y: 1 }]), big("rgb(0, 160, 0)", [{ x: 2, y: 5 }, { x: 3, y: 2 }]), small]), scatter([big(BLUE, [{ x: 1, y: 1 }]), big("rgb(0, 160, 0)", [{ x: 2, y: 5 }, { x: 3, y: 2 }]), wide]), ["series-not-seen:2"], "B4 two bigs");
  assert.equal(describe(scatter([big(BLUE, [{ x: 1, y: 1 }]), small])).warnings, undefined, "B4 one big over one point only");
  describedWithWarning(scatter([big(BLUE, S3(), { backgroundColor: "transparent", borderWidth: 20, pointRadius: 10 }), small]), scatter([big(BLUE, S3(), { backgroundColor: "transparent", borderWidth: 2, pointRadius: 10 }), small]), ["series-not-seen:1"], "B4 a border alone covers");
  // A border wider than twice the radius strokes a ring from |r - half| outwards and leaves the centre bare (measured, CD-123: radius 3 and
  // border 40 painted nothing from 3 to 17 px), so a clear point of radius 3 with a 40 px border does not cover a point at its centre.
  assert.equal(describe(scatter([big(BLUE, S3(), { backgroundColor: "transparent", borderWidth: 40, pointRadius: 3 }), small])).supported, true, "a ring border leaves the centre bare");
});
