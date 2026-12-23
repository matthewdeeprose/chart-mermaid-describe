// CD-166 (register 498, owner ruling 498-1: say "hidden" only where it surely is). One group of rows for each table row of the dispatch whose place has no row of its
// own elsewhere: the scatter series whose joined line is drawn (T8(c)), a filled area (T8(a)), a cover that is not solid (T8(b)), bars behind see-through bars (T9),
// and the thin line, border and bar (T5). Each row has a chart that is still warned of (the other side of the limit) beside the one that is not, so a rule that
// warned of nothing, or of everything, turns a row red. Every chart is described and its data words are its twin's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const DAYS = ["Mon", "Tue", "Wed"];
const RED = "rgb(220, 0, 0)";
const BLUE = "rgb(0, 0, 220)";
const CLEAR = "rgba(0, 0, 0, 0)";
const kinds = (got) => (got.warnings || []).map((w) => `${w.kind}:${w.series ?? ""}`);
const words = (got) => got.dataOnly || { short: got.short, shortHTML: got.shortHTML, detailed: got.detailed };
const POINTS = () => [{ x: 1, y: 1 }, { x: 2, y: 5 }, { x: 3, y: 2 }];

/** Described, with these warnings, and the data words of the twin (the same chart with the picture put right). */
function described(chart, twin, expected, name) {
  const got = describe(chart);
  assert.equal(got.supported, true, `${name}: described`);
  assert.deepEqual(kinds(got), expected, `${name}: its warnings`);
  assert.deepEqual(words(got), words(describe(twin)), `${name}: its data words are its twin's`);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// T8(c): a scatter series whose joined line is drawn is shown, whatever covers its points
// ---------------------------------------------------------------------------------------------------------------------------------

test("T8(c): a scatter series under bigger points is shown where its joined line is drawn, and not shown where it has no line to draw", () => {
  const big = { label: "Big", data: POINTS(), backgroundColor: BLUE, borderColor: BLUE, pointRadius: 20 };
  const under = (extra) => ({ label: "Under", data: POINTS(), backgroundColor: RED, borderColor: RED, pointRadius: 2, ...extra });
  const scatter = (second) => ({ type: "scatter", data: { datasets: [big, second] } });
  const twin = scatter(under({ showLine: true }));
  // CD-165 lane chart lb-scatter-line-1-wide-under-dots-r6-opaque: a line from dot to dot is plain to see.
  described(scatter(under({ showLine: true, borderWidth: 1 })), twin, [], "a joined line 1 wide");
  described(scatter(under({ showLine: true, borderWidth: 0.5 })), twin, [], "a joined line half a pixel wide (drawn, thin)");
  described(scatter(under({ showLine: true })), twin, [], "a joined line of Chart.js's own width");
  // The other side: with no line drawn, the points are wholly under the bigger ones.
  // (The words say whether the points are joined, so these three are read by their warnings and not against the twin's words.)
  assert.deepEqual(kinds(describe(scatter(under({})))), ["series-not-seen:1"], "no joined line");
  // (A series is one subject: the line that is not seen is told, and the series is not told again.)
  assert.deepEqual(kinds(describe(scatter(under({ showLine: true, borderWidth: 0 })))), ["line-not-seen:1"], "a joined line 0 wide");
  assert.deepEqual(kinds(describe(scatter(under({ showLine: true, borderColor: CLEAR })))), ["line-not-seen:1"], "a joined line in a clear colour");
  // One point has no line to join, so its points still lie wholly under the bigger ones.
  const lone = (extra) => ({ label: "Under", data: [{ x: 2, y: 5 }], backgroundColor: RED, borderColor: RED, pointRadius: 2, ...extra });
  assert.deepEqual(kinds(describe(scatter(lone({ showLine: true })))), ["series-not-seen:1"], "one point with a joined line says it is shown by nothing");
  // A line the config cannot read leaves the series out of the check, as any unread option does.
  assert.equal(describe(scatter(under({ showLine: true, borderWidth: () => 3 }))).warnings, undefined, "a width from a function names nothing");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// T8(a): a filled area at or over the opacity floor shows a series, line or no line
// ---------------------------------------------------------------------------------------------------------------------------------

test("T8(a): a line series with a clear line and no points is shown by a filled area at 0.05 or more, and not shown by a fainter or absent one", () => {
  const lines = (second) => ({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Girls", data: [1, 2, 1.5], borderColor: RED, backgroundColor: RED }, { label: "Boys", data: [3, 4, 3.5], pointRadius: 0, borderColor: CLEAR, ...second }] } });
  const twin = lines({ borderColor: BLUE, backgroundColor: BLUE });
  described(lines({ fill: "origin", backgroundColor: "rgba(0, 0, 220, 0.5)" }), twin, [], "an area at 0.5");
  described(lines({ fill: true, backgroundColor: "rgba(0, 0, 220, 0.05)" }), twin, [], "an area at the floor, 0.05");
  described(lines({ fill: "start", backgroundColor: BLUE }), twin, [], "a solid area");
  described(lines({ fill: { target: "origin", above: "rgba(0, 0, 220, 0.4)" }, backgroundColor: CLEAR }), twin, [], "the `above` colour of a fill object");
  // The other side of the limit.
  described(lines({ fill: "origin", backgroundColor: "rgba(0, 0, 220, 0.04)" }), twin, ["series-not-seen:1"], "an area at 0.04");
  described(lines({ fill: false, backgroundColor: "rgba(0, 0, 220, 0.5)" }), twin, ["series-not-seen:1"], "no fill");
  const one = { type: "line", data: { labels: ["Mon"], datasets: [{ label: "Boys", data: [3], pointRadius: 0, borderColor: CLEAR, fill: "origin", backgroundColor: "rgba(0, 0, 220, 0.5)" }] } };
  assert.deepEqual(kinds(describe(one)), ["series-not-seen:0"], "one value has no area to paint");
  assert.equal(describe(lines({ fill: "origin", backgroundColor: () => "red" })).warnings, undefined, "a fill colour from a function names nothing");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// T8(b): a cover hides what is under it only when it is fully solid
// ---------------------------------------------------------------------------------------------------------------------------------

test("T8(b): a line under another line's fill, and a radar series under another's fill, are not shown only where the fill is solid (0.9 is not)", () => {
  const under = (alpha) => ({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Top", data: [5, 6, 7], borderColor: RED, backgroundColor: `rgba(220, 0, 0, ${alpha})`, fill: true }, { label: "Under", data: [1, 2, 3], borderColor: BLUE, backgroundColor: BLUE }] } });
  for (const alpha of [0.5, 0.79, 0.8, 0.9, 0.99]) assert.equal(describe(under(alpha)).warnings, undefined, `a line under a fill at ${alpha}: shown through it`);
  assert.deepEqual(kinds(describe(under(1))), ["series-not-seen:1"], "a line under a solid fill is not shown");
  const radar = (alpha) => ({ type: "radar", data: { labels: ["a", "b", "c", "d", "e"], datasets: [{ label: "Big", data: [90, 90, 90, 90, 90], fill: true, backgroundColor: `rgba(255, 0, 0, ${alpha})`, borderColor: RED }, { label: "Small", data: [40, 40, 40, 40, 40], borderColor: BLUE }] }, options: { scales: { r: { min: 0, max: 100 } } } });
  for (const alpha of [0.5, 0.8, 0.9, 0.99]) assert.equal(describe(radar(alpha)).warnings, undefined, `a radar series under a fill at ${alpha}: shown through it`);
  assert.deepEqual(kinds(describe(radar(1))), ["series-not-seen:1"], "a radar series under a solid fill is not shown");
  // Fills add up (ruling 6, register 413), but only to 1: two at 0.6 are 0.84 and cover nothing, two solid ones cover.
  const stacked = (alpha) => ({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [9, 9, 9], fill: true, backgroundColor: `rgba(220, 0, 0, ${alpha})`, borderColor: RED }, { label: "B", data: [8, 8, 8], fill: true, backgroundColor: `rgba(0, 220, 0, ${alpha})`, borderColor: "rgb(0, 220, 0)" }, { label: "C", data: [1, 2, 3], borderColor: BLUE }] } });
  assert.equal(describe(stacked(0.6)).warnings, undefined, "two fills at 0.6 cover nothing");
  assert.deepEqual(kinds(describe(stacked(1))), ["series-not-seen:1", "series-not-seen:2"], "two solid fills cover");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// T9: series-same-place only where every front bar is solid
// ---------------------------------------------------------------------------------------------------------------------------------

test("T9: bars wholly behind others' at one place and width are 'in the same place' only behind solid bars; behind see-through ones the bars show through", () => {
  const front = (colour) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Girls", data: [1, 2, 1.5], backgroundColor: RED, order: 1 }, { label: "Boys", data: [3, 4, 3.5], backgroundColor: colour, order: 0 }] }, options: { datasets: { bar: { grouped: false } } } });
  // Boys (3, 4, 3.5) are drawn on top of Girls (1, 2, 1.5) at the same place and width, so Girls lies wholly behind.
  const twin = front(BLUE);
  assert.deepEqual(kinds(describe(front("rgba(0, 0, 220, 1)"))), ["series-same-place:0"], "behind a solid front");
  for (const alpha of [0.99, 0.9, 0.5, 0.2]) {
    const got = describe(front(`rgba(0, 0, 220, ${alpha})`));
    assert.equal(got.supported, true, `a front at ${alpha}: described`);
    assert.equal(got.warnings, undefined, `a front at ${alpha}: no warning`);
    assert.deepEqual(words(got), words(describe(twin)), `a front at ${alpha}: its data words are the solid one's`);
  }
  // Bars behind that are TALLER than the front ones show above them: still "behind", whatever the front's opacity.
  const taller = (colour) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Girls", data: [3, 4, 3.5], backgroundColor: RED, order: 1 }, { label: "Boys", data: [1, 2, 1.5], backgroundColor: colour, order: 0 }] }, options: { datasets: { bar: { grouped: false } } } });
  assert.deepEqual(kinds(describe(taller("rgba(0, 0, 220, 0.5)"))), ["bars-behind:0"], "taller bars behind a see-through front");
  // A front colour that cannot be read says nothing.
  assert.equal(describe(front(() => BLUE)).warnings, undefined, "a front colour from a function names nothing");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// T5: a line, a border or a bar is absent only at a width of 0
// ---------------------------------------------------------------------------------------------------------------------------------

test("T5: a line, a border and a bar thickness under a pixel are drawn, thin; at 0 they are not shown", () => {
  const lines = (width, extra = {}) => ({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Girls", data: [1, 2, 1.5], borderColor: RED, backgroundColor: RED }, { label: "Boys", data: [3, 4, 3.5], borderColor: BLUE, backgroundColor: BLUE, pointRadius: 0, borderWidth: width, ...extra }] } });
  const twin = lines(3);
  for (const width of [0.99, 0.9, 0.5, 0.2, 0.01]) described(lines(width), twin, [], `a line ${width} wide`);
  described(lines(0), twin, ["series-not-seen:1"], "a line 0 wide");
  described(lines(-1), twin, ["series-not-seen:1"], "a line of negative width");
  const bars = (extra) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Girls", data: [1, 2, 1.5], backgroundColor: RED }, { label: "Boys", data: [3, 4, 3.5], backgroundColor: BLUE, ...extra }] } });
  for (const barThickness of [0.9, 0.5, 0.01]) described(bars({ barThickness }), bars({}), [], `a bar ${barThickness} thick`);
  described(bars({ barThickness: 0 }), bars({}), ["series-not-seen:1"], "a bar 0 thick");
  described(bars({ backgroundColor: CLEAR, borderWidth: 0.5, borderColor: BLUE }), bars({}), [], "a clear bar with a border half a pixel wide");
  described(bars({ backgroundColor: CLEAR, borderWidth: 0, borderColor: BLUE }), bars({}), ["series-not-seen:1"], "a clear bar with a border 0 wide");
  // A dash's own length keeps its one-pixel floor: that is a length, not a width.
  described(lines(3, { borderDash: [0.5, 5], pointRadius: 0 }), twin, ["series-not-seen:1"], "a dash half a pixel long");
  described(lines(3, { borderDash: [2, 5], pointRadius: 0 }), twin, [], "a dash two pixels long");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// CD-166-4 (seat ruling 501-1): two series are the same colour only when every part they draw matches
// ---------------------------------------------------------------------------------------------------------------------------------

const GREY = "rgb(128, 128, 128)";
const sameColour = (config) => (describe(config).warnings || []).filter((w) => w.kind === "same-colour").length;
const pair = (type, a, b, options) => ({ type, data: { labels: DAYS.slice(), datasets: [{ label: "Tea", data: [5, 9, 6], ...a }, { label: "Coffee", data: [3, 4, 8], ...b }] }, ...(options ? { options } : {}) });
const greyArea = (colour, extra) => ({ borderColor: GREY, backgroundColor: colour, pointRadius: 0, ...extra });

test("501-1 area: grey lines with a red and a blue area are two colours; with one colour of area they are one (line and radar)", () => {
  for (const type of ["line", "radar"]) {
    const extra = type === "line" ? { fill: true } : {};
    for (const alpha of [0.5, 0.05]) {
      assert.equal(sameColour(pair(type, greyArea(`rgba(220, 0, 0, ${alpha})`, extra), greyArea(`rgba(0, 0, 220, ${alpha})`, extra))), 0, `${type}, areas at ${alpha}: silent`);
      assert.equal(sameColour(pair(type, greyArea(`rgba(220, 0, 0, ${alpha})`, extra), greyArea(`rgba(220, 0, 0, ${alpha})`, extra))), 1, `${type}, one area colour at ${alpha}: told`);
    }
    // With no fill drawn the background colours are not compared (the radar's default fill is switched off).
    assert.equal(sameColour(pair(type, greyArea("red", { fill: false }), greyArea("blue", { fill: false }))), 1, `${type}, no fill: told by the lines`);
  }
  // A fill switched off by the filler plugin is not drawn.
  assert.equal(sameColour(pair("radar", greyArea("red"), greyArea("blue"), { plugins: { filler: false } })), 1, "filler off: told by the lines");
  // One value has no area.
  const one = pair("line", { ...greyArea("red", { fill: true }), pointRadius: 3, data: [5] }, { ...greyArea("red", { fill: true }), pointRadius: 3, data: [3] });
  assert.equal(sameColour(one), 1, "one value: told");
});

test("501-1 area: a fill object, or a fill or area colour from a function, leaves the series uncompared", () => {
  const both = (extra) => pair("line", greyArea("red", extra), greyArea("red", extra));
  assert.equal(sameColour(both({ fill: true })), 1, "the control: told");
  assert.equal(sameColour(both({ fill: { target: "origin", above: "red", below: "blue" } })), 0, "a fill object");
  assert.equal(sameColour(both({ fill: () => true })), 0, "a fill from a function");
  assert.equal(sameColour(both({ fill: true, backgroundColor: () => "red" })), 0, "an area colour from a function");
});

test("501-1 point border: white points with red and blue rims are two colours; with red rims they are one (line and scatter)", () => {
  const rim = (edge, extra) => ({ borderColor: RED, pointBackgroundColor: "#fff", pointBorderColor: edge, pointBorderWidth: 4, pointRadius: 8, ...extra });
  assert.equal(sameColour(pair("line", rim(RED), rim(BLUE))), 0, "line, rims differ: silent");
  assert.equal(sameColour(pair("line", rim(RED), rim(RED))), 1, "line, rims alike: told");
  const scatter = (a, b) => ({ type: "scatter", data: { datasets: [{ label: "Tea", data: POINTS(), ...a }, { label: "Coffee", data: [{ x: 1, y: 3 }, { x: 2, y: 2 }], ...b }] } });
  assert.equal(sameColour(scatter(rim(RED), rim(BLUE))), 0, "scatter, rims differ: silent");
  assert.equal(sameColour(scatter(rim(RED), rim(RED))), 1, "scatter, rims alike: told");
  // A rim 0 wide is not drawn, so its colour does not matter; a width from a list or a function leaves the series uncompared.
  assert.equal(sameColour(pair("line", rim(RED, { pointBorderWidth: 0 }), rim(BLUE, { pointBorderWidth: 0 }))), 1, "no rims: told");
  assert.equal(sameColour(pair("line", rim(RED, { pointBorderWidth: [4, 4, 4] }), rim(RED))), 0, "a rim width from a list");
  assert.equal(sameColour(pair("line", rim(RED, { borderWidth: () => 3 }), rim(RED))), 0, "a line width from a function");
});

test("501-1 bar border: grey bars with red and blue borders are two colours; with red borders they are one", () => {
  const bar = (edge, extra) => ({ backgroundColor: GREY, borderColor: edge, borderWidth: 5, ...extra });
  assert.equal(sameColour(pair("bar", bar(RED), bar(BLUE))), 0, "borders differ: silent");
  assert.equal(sameColour(pair("bar", bar(RED), bar(RED))), 1, "borders alike: told");
  assert.equal(sameColour(pair("bar", bar(RED, { borderWidth: 0 }), bar(BLUE, { borderWidth: 0 }))), 1, "borders 0 wide: told");
  assert.equal(sameColour(pair("bar", bar(RED), bar(RED, { borderWidth: 0 }))), 0, "one bordered and one not: silent");
  assert.equal(sameColour(pair("bar", bar(RED, { borderWidth: { top: 5 } }), bar(RED, { borderWidth: { top: 5 } }))), 0, "a width per side");
  assert.equal(sameColour(pair("bar", bar(() => RED), bar(RED))), 0, "a border colour from a function");
});

test("pie colours: a segment of value 0 is not compared, and a drawn border is", () => {
  const pie = (data, extra) => ({ type: "pie", data: { labels: ["Never", "Sometimes", "Often"], datasets: [{ data, backgroundColor: [GREY, GREY, GREY], ...extra }] } });
  const told = (config) => {
    const got = describe(config);
    assert.equal(got.supported, true);
    return (got.warnings || []).filter((w) => w.kind === "same-colour").map((w) => w.members);
  };
  assert.deepEqual(told(pie([6, 0, 9])), [[0, 2]], "the 0 segment takes no part");
  assert.deepEqual(told(pie([6, 4, 9], { borderColor: [RED, BLUE, "#0a0"], borderWidth: 6 })), [], "borders differ");
  assert.deepEqual(told(pie([6, 4, 9], { borderColor: RED, borderWidth: 6 })), [[0, 1, 2]], "borders alike");
  assert.deepEqual(told(pie([6, 4, 9], { borderColor: [RED, BLUE, "#0a0"], borderWidth: 0 })), [[0, 1, 2]], "no border drawn");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// A joined line or a filled area shows a scatter series, whatever its points do
// ---------------------------------------------------------------------------------------------------------------------------------

test("a line of best fit is not told as not shown; with no line, no points and no area it is", () => {
  const trend = (extra) => ({ type: "scatter", data: { datasets: [{ label: "Dots", data: POINTS(), backgroundColor: BLUE }, { label: "Fit", data: [{ x: 1, y: 1 }, { x: 3, y: 4 }], pointRadius: 0, borderColor: RED, ...extra }] } });
  assert.deepEqual(kinds(describe(trend({ showLine: true }))), [], "a solid line");
  assert.deepEqual(kinds(describe(trend({ showLine: true, borderDash: [6, 4] }))), [], "a dashed line");
  assert.deepEqual(kinds(describe(trend({ showLine: true, borderWidth: 0, fill: true, backgroundColor: RED }))), ["line-filled:1"], "an area and no line");
  assert.deepEqual(kinds(describe(trend({ showLine: true, borderWidth: () => 2 }))), [], "a line that cannot be read");
  assert.deepEqual(kinds(describe(trend({}))), ["series-not-seen:1"], "no line, no points, no area");
  assert.deepEqual(kinds(describe(trend({ showLine: true, borderColor: CLEAR }))), ["series-not-seen:1"], "a clear line");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// A series behind a solid area is told as not shown only where nothing of it can reach past the area
// ---------------------------------------------------------------------------------------------------------------------------------

test("behind a solid area: a plain series well inside is told; a stepped or curved line, or big dots near the edge, are not", () => {
  const chart = (front, back, values) => ({ type: "line", data: { labels: DAYS, datasets: [{ label: "Front", data: [20, 24, 22], fill: true, borderColor: RED, backgroundColor: RED, ...front }, { label: "Back", data: values || [5, 6, 5], borderColor: BLUE, backgroundColor: BLUE, ...back }] } });
  assert.deepEqual(kinds(describe(chart({}, {}))), ["series-not-seen:1"], "well inside");
  assert.deepEqual(kinds(describe(chart({ stepped: true }, {}))), [], "a stepped front");
  assert.deepEqual(kinds(describe(chart({ tension: 0.4 }, {}))), [], "a curved front");
  assert.deepEqual(kinds(describe(chart({}, { cubicInterpolationMode: "monotone" }))), [], "a curved back");
  assert.deepEqual(kinds(describe(chart({}, { pointRadius: 3 }, [19, 23, 21]))), ["series-not-seen:1"], "small dots near the edge");
  assert.deepEqual(kinds(describe(chart({}, { pointRadius: 60 }, [19, 23, 21]))), [], "big dots near the edge");
});

test("covers under half strength never hide a point, however many there are; three at half strength do", () => {
  const layers = (alpha) => ({
    type: "scatter",
    data: {
      datasets: [...["Boys", "Men", "Dogs"], "Girls"].map((label) => ({
        label,
        data: POINTS(),
        backgroundColor: label === "Girls" ? BLUE : `rgba(255, 0, 0, ${alpha})`,
        borderColor: CLEAR,
        borderWidth: 0,
        pointRadius: 3,
      })),
    },
  });
  assert.ok(!kinds(describe(layers(0.45))).includes("series-not-seen:3"), "three covers of 0.45");
  assert.ok(kinds(describe(layers(0.51))).includes("series-not-seen:3"), "three covers of 0.51");
});
