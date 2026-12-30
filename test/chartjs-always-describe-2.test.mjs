// CD-164-2 (register 494, rulings 494-2 and 494-4): the rest of the visibility refusals become descriptions, and "same colour" is told once for each group.
// For each site that used to refuse a chart for what the PICTURE shows: a chart it now describes (its data words the same chart's with the picture put
// right, plus one warning), and a control that is still refused because the WORDS would be wrong. Then the same-colour sentence.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const DAYS = ["Mon", "Tue", "Wed"];
const RED = "rgb(220, 0, 0)";
const BLUE = "rgb(0, 0, 220)";
const GREEN = "rgb(0, 160, 0)";
const INVALID = { supported: false, reason: "invalid-config" };
const PIE_OPTION = { supported: false, reason: "unsupported-pie-option" };

const words = (got) => got.dataOnly || { short: got.short, shortHTML: got.shortHTML, detailed: got.detailed };
const kinds = (got) => (got.warnings || []).map((w) => w.kind);
const sentences = (got) => (got.warnings || []).map((w) => w.sentence);

/** A chart described with these warnings and the data words of its twin (the same chart with the picture put right). */
function describedLike(chart, twin, expectedKinds, name) {
  const got = describe(chart);
  assert.equal(got.supported, true, `${name}: described`);
  assert.deepEqual(kinds(got), expectedKinds, `${name}: its warnings`);
  assert.deepEqual(words(got), words(describe(twin)), `${name}: its data words are its twin's`);
  return got;
}

const bars = (datasets, options = {}) => ({ type: "bar", data: { labels: DAYS.slice(), datasets }, options });
const barSet = (label, data, extra = {}) => ({ label, data, backgroundColor: label === "A" ? RED : BLUE, ...extra });
const lines = (datasets, options = {}) => ({ type: "line", data: { labels: DAYS.slice(), datasets }, options });
const lineSet = (label, data, colour, extra = {}) => ({ label, data, borderColor: colour, backgroundColor: colour, ...extra });

// ---------------------------------------------------------------------------------------------------------------------------------
// (a) a series under another's opaque fill or full-width bars
// ---------------------------------------------------------------------------------------------------------------------------------

test("(a) a line under another line's opaque fill is described as not seen; the same chart with a faint fill is described with none", () => {
  const under = lines([lineSet("North", [5, 6, 7], RED, { fill: true }), lineSet("South", [1, 2, 3], BLUE)]);
  const twin = lines([lineSet("North", [5, 6, 7], RED, { fill: true, backgroundColor: "rgba(220, 0, 0, 0.3)" }), lineSet("South", [1, 2, 3], BLUE)]);
  const got = describedLike(under, twin, ["series-not-seen"], "line under a fill");
  assert.deepEqual(sentences(got), ['The picture does not show "South".']);
  assert.equal(describe(twin).warnings, undefined, "the twin carries no warning");
});

test("(a) a bar series wholly under another's bars is told as the same place, or as behind, or as not seen where a fill covers it", () => {
  const ungrouped = { datasets: { bar: { grouped: false } } };
  // The same place and width, and never taller: no part of it shows.
  const same = bars([barSet("A", [1, 2, 1.5], { order: 1 }), barSet("B", [3, 4, 3.5], { order: 0 })], ungrouped);
  const twin = bars([barSet("A", [1, 2, 1.5]), barSet("B", [3, 4, 3.5])]);
  describedLike(same, twin, ["series-same-place"], "the same place");
  // A taller bar behind a shorter one shows above it: behind, not the same place.
  const behind = bars([barSet("A", [1, 2, 1.5]), barSet("B", [3, 4, 3.5])], ungrouped);
  describedLike(behind, bars([barSet("A", [1, 2, 1.5]), barSet("B", [3, 4, 3.5])]), ["bars-behind"], "behind");
  // Full-width bars over a line: the line is not seen (a line's fill ends at its first and last point, so it never wholly covers a bar at the edge).
  const over = (extra) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [barSet("A", [3, 5, 4], extra), { type: "line", label: "Line", data: [1, 2, 3], borderColor: GREEN, backgroundColor: GREEN }] } });
  describedLike(over({ barPercentage: 1, categoryPercentage: 1 }), over({}), ["series-not-seen"], "a line under full-width bars");
});

test("(a) a series the config cannot answer for is described with no warning, and a chart whose words would be wrong is still refused", () => {
  const unread = lines([lineSet("North", [5, 6, 7], RED, { fill: true, backgroundColor: () => "red" }), lineSet("South", [1, 2, 3], BLUE)]);
  assert.equal(describe(unread).supported, true);
  assert.equal(describe(unread).warnings, undefined, "a colour from a function names nothing");
  // Bars stacked on the value axis alone stay refused: they stand side by side and float, which the words do not model.
  assert.deepEqual(describe(bars([barSet("A", [1, 2, 3]), barSet("B", [3, 2, 1])], { scales: { y: { stacked: true } } })), { supported: false, reason: "stacked" });
  // A value past a set end is described, and the words say that the picture does not show it.
  assert.ok(describe(bars([barSet("A", [3, 5, 4])], { scales: { y: { max: 4 } } })).detailed.includes("<p>The y-axis ends at 4, so the picture does not show values over 4.</p>"));
  // With nothing left to see it stays refused.
  assert.deepEqual(describe(bars([barSet("A", [3, 5, 4])], { scales: { y: { min: 9 } } })), INVALID);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// (b) bars that overlap
// ---------------------------------------------------------------------------------------------------------------------------------

test("(b) bars that reach into the next category are described, with the drawn call's sentence for the first two categories", () => {
  const got = describedLike(bars([barSet("A", [3, 5, 4], { barPercentage: 20 })]), bars([barSet("A", [3, 5, 4])]), ["bars-overlap"], "bars overlap");
  assert.deepEqual(sentences(got), ['The picture draws the bars for "Mon" and "Tue" over each other.']);
  // A bar thickness from a function cannot be read: described, no warning (its pinned test changed from a refusal).
  assert.equal(describe(bars([barSet("A", [3, 5, 4], { barThickness: () => 300 })])).warnings, undefined);
  // A bar painted away from its value stays refused: the value the words state is not the one drawn.
  assert.deepEqual(describe(bars([barSet("A", [3, 5, 4], { minBarLength: 100 })])), INVALID);
  // One category has no neighbour to overlap.
  assert.equal(describe({ type: "bar", data: { labels: ["Mon"], datasets: [barSet("A", [3], { barPercentage: 20 })] } }).warnings, undefined);
});

test("(b) the same overlap told by the picture and by the config is one sentence", () => {
  const front = lib.chartjs.describe(bars([barSet("A", [3, 5, 4])]));
  const claims = { family: "cartesian", seriesNames: ["A"], categoryNames: DAYS };
  const told = lib.chartjs.withWarnings(front, [{ kind: "bars-overlap", item: 0, other: 1 }, { kind: "bars-overlap", item: 1, other: 2 }], claims);
  assert.deepEqual(told.warnings.map((w) => `${w.item}-${w.other}`), ["0-1"], "told once, whichever pair the picture names");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// (c) a doughnut's inner border, and (d) the options that only change what is shown
// ---------------------------------------------------------------------------------------------------------------------------------

const ring = (dataset = {}, options = {}) => ({ type: "doughnut", data: { labels: ["Red", "Blue", "Yellow"], datasets: [{ data: [50, 30, 20], backgroundColor: ["#ff0000", "#0000ff", "#ffff00"], ...dataset }] }, options });

test("(c) an inner border on a ring is described with NO warning from the settings: the drawn call counts the ring's own pixels (CD-166, ruling 498-1)", () => {
  // CD-166: it used to say "ring-thin". CD-165 T6 looked at a wide ring in four plain colours with an inner border of 1, 2 and 4, so the settings cannot say.
  for (const width of [1, 2, 4]) {
    const got = describedLike(ring({ borderWidth: width, borderAlign: "inner" }), ring({ borderWidth: width, borderAlign: "center" }), [], `inner border ${width}`);
    assert.deepEqual(sentences(got), [], `inner border ${width}: no sentence`);
  }
  // An inner border on a whole disc is no ring: nothing is said.
  assert.equal(describe({ type: "pie", data: { labels: ["a", "b"], datasets: [{ data: [1, 2], backgroundColor: ["red", "blue"], borderWidth: 4, borderAlign: "inner" }] } }).warnings, undefined);
  // A hole the words cannot call a pie or a doughnut stays refused.
  assert.deepEqual(describe(ring({}, { cutout: "99%" })), { supported: false, reason: "unsupported-type-doughnut" });
});

test("(d) options that only change what is shown are described with a warning; options the words cannot trust, and accessors, are still refused", () => {
  const plain = describe(ring());
  const shown = [
    ["weight 0", { weight: 0 }, ["series-not-seen"]],
    // CD-166 (ruling 498-1): an over-limit spacing, offset or border width, and a negative clip, are described with NO warning (CD-165 T11).
    ["spacing 200", { spacing: 200 }, []],
    ["offset 200", { offset: 200 }, []],
    ["border width 80", { borderWidth: 80 }, []],
    ["circular false", { circular: false }, ["segments-straight"]],
    // CD-166-2 (ruling 499-3): a cut edge is plain from -5.
    ["clip -100", { clip: -100 }, ["marks-outside"]],
    ["clip -4", { clip: -4 }, []],
    ["clip 1e39", { clip: 1e39 }, ["series-not-seen"]],
  ];
  for (const [name, extra, expected] of shown) describedLike(ring(extra), ring(), expected, name);
  assert.equal(describe(ring({ weight: 0 })).warnings[0].sentence, "The picture does not show the doughnut.");
  assert.equal(describe(ring({ spacing: 200 })).warnings, undefined, "spacing 200: no warning at all");
  assert.equal(describe(ring({ clip: -4 })).warnings, undefined, "clip -4: no warning at all");
  // A weight that hides every segment covers each segment, so the segments are not told one by one as well.
  const weightAndFills = describe(ring({ weight: 0, backgroundColor: ["red", "transparent", "blue"] }));
  assert.deepEqual(kinds(weightAndFills), ["series-not-seen"], "the whole doughnut covers its segments");
  // The words cannot place these, so they stay refused.
  for (const [name, extra, options] of [["rotation text", { rotation: "abc" }, {}], ["rotation huge", { rotation: 1e9 }, {}], ["radius 150%", { radius: "150%" }, {}], ["radius pixels", { radius: 60 }, {}], ["spacing text", { spacing: "10" }, {}], ["spacing negative", { spacing: -10 }, {}], ["weight NaN", { weight: NaN }, {}], ["circular null", { circular: null }, {}]]) {
    assert.deepEqual(describe(ring(extra, options)), PIE_OPTION, name);
  }
  assert.deepEqual(describe(ring({}, { layout: { padding: -10 } })), PIE_OPTION, "a negative padding");
  // An accessor is never run, so an option set by one is refused.
  const getter = ring();
  Object.defineProperty(getter.data.datasets[0], "spacing", { get() { return 200; }, enumerable: true });
  assert.deepEqual(describe(getter), PIE_OPTION, "an accessor");
  assert.equal(plain.warnings, undefined);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// (e) a radar and a scatter chart
// ---------------------------------------------------------------------------------------------------------------------------------

const radar = (first = {}, second = {}) => ({
  type: "radar",
  data: { labels: ["a", "b", "c", "d", "e"], datasets: [{ label: "Big", data: [90, 90, 90, 90, 90], borderColor: RED, ...first }, { label: "Small", data: [40, 40, 40, 40, 40], borderColor: BLUE, ...second }] },
  options: { scales: { r: { min: 0, max: 100 } } },
});
const scatter = (datasets) => ({ type: "scatter", data: { datasets } });
const POINTS = () => [{ x: 1, y: 1 }, { x: 2, y: 5 }, { x: 3, y: 2 }];

test("(e) a radar series the picture does not show, or draws under another's fill, is described with a warning; names hidden are described with one too (CD-164-3)", () => {
  const got = describedLike(radar({ showLine: false, pointRadius: 0 }), radar({ showLine: false, pointRadius: 3 }), ["series-not-seen"], "a radar series with no ink");
  assert.deepEqual(sentences(got), ['The picture does not show "Big".']);
  describedLike(radar({ backgroundColor: "red" }), radar({ backgroundColor: "rgba(255, 0, 0, 0.5)" }), ["series-not-seen"], "under a fill");
  assert.equal(describe(radar({ showLine: false, pointRadius: () => 3 })).warnings, undefined, "a radius from a function names nothing");
  const hidden = radar();
  hidden.options.scales.r.pointLabels = { backdropColor: "#666", color: "#666" };
  // CD-164-3 (register 495): axis names drawn in their backdrop's colour are described, with the axis-names warning, not refused.
  assert.deepEqual(kinds(describe(hidden)), ["axis-names-not-seen"], "axis names drawn in their backdrop's colour");
});

test("(e) a scatter series drawn with no mark, or under other points, is described with a warning; a joined line a dash hides is described with one too (CD-164-3)", () => {
  const small = { label: "Small", data: POINTS(), backgroundColor: RED, borderColor: RED, pointRadius: 2 };
  const got = describedLike(scatter([{ ...small, pointRadius: 0 }]), scatter([small]), ["series-not-seen"], "points with no radius");
  assert.deepEqual(sentences(got), ['The picture does not show "Small".']);
  const big = (extra) => ({ label: "Big", data: POINTS(), backgroundColor: BLUE, borderColor: BLUE, pointRadius: 20, ...extra });
  describedLike(scatter([big({}), small]), scatter([big({ pointRadius: 1 }), small]), ["series-not-seen"], "under bigger points");
  assert.equal(describe(scatter([{ ...small, pointRadius: () => 0 }])).warnings, undefined, "a radius from a function names nothing");
  // CD-164-3 (register 495): a joined line a dash would hide is described, with the line-not-seen warning, not refused.
  assert.deepEqual(kinds(describe(scatter([{ label: "S", data: POINTS(), showLine: true, borderDash: [4.5, 100000], borderColor: RED }]))), ["line-not-seen"]);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// step 2: the same colour, told once for each group
// ---------------------------------------------------------------------------------------------------------------------------------

test("same colour: series in exactly one colour are told as one group, not pair by pair", () => {
  const three = bars([barSet("A", [1, 2, 3], { backgroundColor: RED }), barSet("B", [2, 3, 4], { backgroundColor: "rgb(220,0,0)" }), barSet("C", [3, 4, 5], { backgroundColor: "#dc0000" })]);
  const got = describe(three);
  assert.deepEqual(kinds(got), ["same-colour"]);
  assert.deepEqual(sentences(got), ['The picture draws "A", "B" and "C" in the same colour.']);
  const two = describe(bars([barSet("A", [1, 2, 3], { backgroundColor: RED }), barSet("B", [2, 3, 4], { backgroundColor: "rgb(220, 0, 0)" }), barSet("C", [3, 4, 5], { backgroundColor: BLUE })]));
  assert.deepEqual(sentences(two), ['The picture draws "A" and "B" in the same colour.']);
  // Two groups are two sentences.
  const groups = describe(bars([barSet("A", [1, 2, 3], { backgroundColor: RED }), barSet("B", [2, 3, 4], { backgroundColor: BLUE }), barSet("C", [3, 4, 5], { backgroundColor: RED }), barSet("D", [1, 1, 1], { backgroundColor: BLUE })]));
  assert.deepEqual(sentences(groups), ['The picture draws "A" and "C" in the same colour.', 'The picture draws "B" and "D" in the same colour.']);
  assert.deepEqual(words(got), words(describe(bars([barSet("A", [1, 2, 3], { backgroundColor: RED }), barSet("B", [2, 3, 4], { backgroundColor: BLUE }), barSet("C", [3, 4, 5], { backgroundColor: GREEN })]))), "the data words are the same");
});

test("same colour: two steps in a channel is one colour, three is not; opacity is equal; nothing for a colour that cannot be read", () => {
  const withColours = (a, b) => bars([barSet("A", [1, 2, 3], { backgroundColor: a }), barSet("B", [2, 3, 4], { backgroundColor: b })]);
  assert.deepEqual(kinds(describe(withColours("rgb(220, 0, 0)", "rgb(218, 2, 0)"))), ["same-colour"], "two steps is the same colour");
  assert.equal(describe(withColours("rgb(220, 0, 0)", "rgb(220, 3, 0)")).warnings, undefined, "three steps is another colour");
  // No chains: A and C are four apart, so C starts no group with A and B.
  const chain = bars([barSet("A", [1, 2, 3], { backgroundColor: "rgb(220, 0, 0)" }), barSet("B", [2, 3, 4], { backgroundColor: "rgb(218, 0, 0)" }), barSet("C", [3, 4, 5], { backgroundColor: "rgb(216, 0, 0)" })]);
  assert.deepEqual(sentences(describe(chain)), ['The picture draws "A" and "B" in the same colour.']);
  assert.equal(describe(withColours("rgb(220, 0, 0)", "rgba(220, 0, 0, 0.5)")).warnings, undefined, "another opacity is another colour");
  assert.deepEqual(kinds(describe(withColours("#ff0000", "rgb(255, 0, 0)"))), ["same-colour"], "spellings of one colour are one colour");
  assert.equal(describe(withColours(() => "red", () => "red")).warnings, undefined, "colours from functions name nothing");
  assert.equal(describe(withColours("lab(50 0 0)", "lab(50 0 0)")).warnings, undefined, "a colour the reader cannot read names nothing");
  // A bar and a line in one colour are two kinds of mark: not told as one colour.
  const mixed = { type: "bar", data: { labels: DAYS.slice(), datasets: [barSet("A", [1, 2, 3], { backgroundColor: RED }), { type: "line", label: "B", data: [2, 3, 4], borderColor: RED, backgroundColor: RED }] } };
  assert.equal(describe(mixed).warnings, undefined);
  // A series the picture does not show is told as that, not by its colour.
  const unseen = bars([barSet("A", [1, 2, 3], { backgroundColor: "transparent" }), barSet("B", [2, 3, 4], { backgroundColor: "transparent" })]);
  assert.deepEqual(kinds(describe(unseen)), ["series-not-seen", "series-not-seen"]);
});

test("same colour: a pie or doughnut says every segment, or names the segments of one colour, neighbours or not", () => {
  const pie = (colours, labels = ["Mon", "Tue", "Wed", "Thu"]) => ({ type: "pie", data: { labels, datasets: [{ data: labels.map((_, i) => i + 1), backgroundColor: colours, borderWidth: 0 }] } });
  assert.deepEqual(sentences(describe(pie(["red", "red", "red", "red"]))), ["The picture draws every segment in the same colour."]);
  assert.deepEqual(sentences(describe(pie(["red", "red", "blue", "green"]))), ['The picture draws "Mon" and "Tue" in the same colour.']);
  assert.deepEqual(sentences(describe(pie(["red", "red", "red", "green"]))), ['The picture draws "Mon", "Tue" and "Wed" in the same colour.']);
  assert.deepEqual(sentences(describe(pie(["red", "blue", "green", "red"]))), ['The picture draws "Mon" and "Thu" in the same colour.'], "the last meets the first");
  assert.deepEqual(sentences(describe(pie(["red", "blue", "red", "blue"]))), ['The picture draws "Mon" and "Wed" in the same colour.', 'The picture draws "Tue" and "Thu" in the same colour.'], "segments that are not neighbours are told too");
  assert.equal(describe(pie(["red", "blue", "green", "yellow"])).warnings, undefined);
  // Two segments in one colour: every segment.
  assert.deepEqual(sentences(describe(pie(["red", "red"], ["A", "B"]))), ["The picture draws every segment in the same colour."]);
  // A ring of outlines is told as that, and not also by colour.
  assert.deepEqual(kinds(describe(ring({ backgroundColor: "transparent" }))), ["ring-fills-not-seen"]);
});

test("same colour: four warnings or more are counted, in the new words", () => {
  const many = describe(bars([barSet("A", [1, 2, 3], { backgroundColor: RED, barPercentage: 20 }), barSet("B", [2, 3, 4], { backgroundColor: RED }), barSet("C", [1, 1, 1], { backgroundColor: "transparent" }), barSet("D", [1, 1, 1], { backgroundColor: "transparent" })], { datasets: { bar: { grouped: false } } }));
  assert.ok(many.warnings.length >= 4, `${many.warnings.length} warnings`);
  assert.ok(many.short.endsWith(`The picture has ${["", "", "two", "three", "four", "five", "six"][many.warnings.length]} things that may be hard to see or tell apart. The detailed description lists them.`), many.short.slice(-120));
});
