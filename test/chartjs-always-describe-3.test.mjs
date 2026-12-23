// CD-164-3 (register 495, ruling 495-1): the last refusals that were about what the PICTURE shows become descriptions. Each place describes the chart from its
// data and adds one warning, by CD-164-2's rules: one warning for each subject; a value that cannot be read describes with NO warning; a warning only from
// the value that wins in Chart.js's order. Each place has a must-describe row (its data words are its twin's, the same chart with the picture put right) and
// a control that is still refused for a words reason.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);
const read = lib.chartjsRead;

const DAYS = ["Mon", "Tue", "Wed"];
const RED = "rgb(220, 0, 0)";
const BLUE = "rgb(0, 0, 220)";
const INVALID = { supported: false, reason: "invalid-config" };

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

const POINTS = () => [{ x: 1, y: 1 }, { x: 2, y: 5 }, { x: 3, y: 2 }];
const scatter = (dataset = {}, options = {}) => ({ type: "scatter", data: { datasets: [{ label: "S", data: POINTS(), showLine: true, borderColor: RED, backgroundColor: RED, ...dataset }] }, options });
const bar = (dataset = {}, options = {}) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], backgroundColor: RED, ...dataset }] }, options });
const radar = (scale = {}, extra = {}) => ({
  type: "radar",
  data: { labels: ["a", "b", "c", "d", "e"], datasets: [{ label: "Big", data: [90, 90, 90, 90, 90], borderColor: RED }, { label: "Small", data: [40, 40, 40, 40, 40], borderColor: BLUE }] },
  options: { scales: { r: { min: 0, max: 100, ...scale } }, ...extra },
});

// ---------------------------------------------------------------------------------------------------------------------------------
// 1. a scatter chart's joined line
// ---------------------------------------------------------------------------------------------------------------------------------

test("(1) a scatter line the picture does not show is described with line-not-seen; the same line drawn is described with none", () => {
  const twin = scatter();
  assert.equal(describe(twin).warnings, undefined, "the twin carries no warning");
  for (const [name, extra] of Object.entries({
    "a width of 0": { borderWidth: 0 },
    "a clear colour": { borderColor: "rgba(220, 0, 0, 0.04)" },
    "a dash that draws nothing": { borderDash: [0, 10] },
    "a dash under 1 pixel in 20": { borderDash: [1, 100000] },
  })) {
    const got = describedLike(scatter(extra), twin, ["line-not-seen"], name);
    assert.deepEqual(sentences(got), ['The picture does not show the line that joins the points of "S".'], name);
  }
});

test("(1) a scatter line drawn with an area filled under it is described with line-filled; a falsy fill is not a fill", () => {
  const twin = scatter();
  const got = describedLike(scatter({ fill: true }), twin, ["line-filled"], "fill true");
  assert.deepEqual(sentences(got), ['The picture fills the area under the line of "S", which the description does not mention.']);
  describedLike(scatter({ fill: "origin" }), twin, ["line-filled"], "fill origin");
  assert.equal(describe(scatter({ fill: null })).warnings, undefined, "fill null paints none");
  assert.equal(describe(scatter({ fill: false })).warnings, undefined, "fill false paints none");
  // A line that does not show and is filled is one subject, told once, as an area with no line.
  for (const [name, extra] of Object.entries({ "width 0": { borderWidth: 0 }, "a clear line": { borderColor: "rgba(0, 0, 0, 0)" } })) {
    const got = describe(scatter({ fill: true, ...extra }));
    assert.deepEqual(kinds(got), ["line-filled"], name);
    assert.deepEqual(sentences(got), ['The picture fills an area for "S" and draws no line, which the description does not mention.'], name);
  }
});

test("a scatter fill under the opacity floor, or with the filler plugin off, paints nothing and is not told", () => {
  const faint = { fill: true, backgroundColor: "rgba(0, 0, 200, 0.04)", pointBackgroundColor: "rgb(0, 0, 200)" };
  assert.equal(describe(scatter(faint)).warnings, undefined, "0.04");
  assert.deepEqual(kinds(describe(scatter({ ...faint, backgroundColor: "rgba(0, 0, 200, 0.05)" }))), ["line-filled"], "0.05");
  assert.deepEqual(kinds(describe(scatter({ ...faint, borderWidth: 0 }))), ["line-not-seen"], "0.04 and no line");
  const off = scatter({ fill: true });
  off.options = { ...off.options, plugins: { ...(off.options || {}).plugins, filler: false } };
  assert.equal(describe(off).warnings, undefined, "filler off");
});

test("(1) a scatter line the config cannot answer for is described with no warning; a series that is not joined is not asked", () => {
  for (const [name, extra] of Object.entries({
    "a segment style": { segment: { borderColor: () => "red" } },
    "a width from a function": { borderWidth: () => 0 },
    "a colour from a function": { borderColor: () => "rgba(0, 0, 0, 0)" },
    "a dash that is not a list": { borderDash: "4 4" },
    "a dash with a length that is not a number": { borderDash: [4, "x"] },
    "a width that is not a number": { borderWidth: "wide" },
  })) {
    const got = describe(scatter(extra));
    assert.equal(got.supported, true, `${name}: described`);
    assert.equal(got.warnings, undefined, `${name}: no warning`);
  }
  const notJoined = describe(scatter({ showLine: false, borderWidth: 0, fill: true }));
  assert.equal(notJoined.supported, true);
  assert.equal(notJoined.warnings, undefined, "a line that is not drawn is not asked about");
  // The control: a scatter whose showLine is read from a function is still refused, because the words cannot say whether the points are joined.
  assert.deepEqual(describe(scatter({ showLine: () => true })), INVALID);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// 2. a radar's axis names
// ---------------------------------------------------------------------------------------------------------------------------------

test("(2) a radar's axis names the picture does not draw, or covers, are described with axis-names-not-seen; names it draws are described with none", () => {
  const twin = radar();
  assert.equal(describe(twin).warnings, undefined, "the twin carries no warning");
  for (const [name, scale] of Object.entries({
    "the scale off": { display: false },
    "the names off": { pointLabels: { display: false } },
    "pointLabels false": { pointLabels: false },
    "text under the floor": { pointLabels: { font: { size: 3 } } },
    "a clear colour": { pointLabels: { color: "rgba(0, 0, 0, 0)" } },
    "a backdrop in the colour of the names": { pointLabels: { backdropColor: "#666", color: "#666" } },
  })) {
    const got = describedLike(radar(scale), twin, ["axis-names-not-seen"], name);
    assert.deepEqual(sentences(got), ["The picture does not show the names of the axes."], name);
  }
  // CD-166 (ruling 498-1; CD-165 T7): a backdrop padded over the limit, and an angle line over the width limit, are described with NO warning: all five names
  // showed on yellow boxes padded 26, 40 and 100 and beside spokes 21, 30 and 60 wide. The drawn call counts each name's own pixels.
  for (const [name, scale] of Object.entries({
    "a backdrop padding over the limit": { pointLabels: { backdropColor: "#fff", backdropPadding: 300 } },
    "a backdrop padding of 26": { pointLabels: { backdropColor: "#ff0", backdropPadding: 26 } },
    "an angle line over the width limit": { angleLines: { lineWidth: 600, color: "#fff" } },
    "an angle line of 21": { angleLines: { lineWidth: 21 } },
  })) describedLike(radar(scale), twin, [], name);
  // Two causes are one warning, as the drawn call tells them.
  assert.deepEqual(kinds(describe(radar({ display: false, angleLines: { lineWidth: 600 } }))), ["axis-names-not-seen"]);
});

test("(2) radar names the config cannot answer for are described with no warning; names the words would get wrong stay refused", () => {
  for (const [name, scale] of Object.entries({
    "a font from a function": { pointLabels: { font: () => ({ size: 0 }) } },
    "a colour from a function": { pointLabels: { color: () => "red" } },
    "a backdrop padding from a function": { pointLabels: { backdropColor: "#fff", backdropPadding: () => 4 } },
    "an angle line width from a function": { angleLines: { lineWidth: () => 2 } },
  })) {
    const got = describe(radar(scale));
    assert.equal(got.supported, true, `${name}: described`);
    assert.equal(got.warnings, undefined, `${name}: no warning`);
  }
  for (const [name, scale] of Object.entries({
    "a callback that rewrites the names": { pointLabels: { callback: (label) => String(label).toUpperCase() } },
    "a null callback": { pointLabels: { callback: null } },
    "names drawn half a step from their axes": { pointLabels: { centerPointLabels: true } },
    "pointLabels null, which makes Chart.js throw": { pointLabels: null },
    "a callback beside names that are not drawn": { display: false, pointLabels: { callback: (label) => label } },
  })) assert.deepEqual(describe(radar(scale)), INVALID, name);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// 3. a negative padding on a title, an axis title or the layout
// ---------------------------------------------------------------------------------------------------------------------------------

const titled = (title, scales, layout) => bar({}, { plugins: { title: { display: true, text: "Weekly sales", ...title } }, ...(scales ? { scales } : {}), ...(layout ? { layout } : {}) });

test("(3) a chart title laid off the canvas by a negative padding is described, with the title in the words and a title-not-seen warning", () => {
  const twin = titled({ padding: { top: 0, bottom: 25 } });
  const got = describedLike(titled({ padding: { top: -25, bottom: 25 } }), twin, ["title-not-seen"], "title padding");
  assert.deepEqual(sentences(got), ['The picture does not show the title "Weekly sales" clearly.']);
  assert.match(got.dataOnly.detailed, /Weekly sales/, "the title stays in the words");
  describedLike(titled({ padding: -25 }), twin, ["title-not-seen"], "a padding that is one negative number");
  // CD-166 (ruling 498-1; CD-165 T4): only a padding on the side that moves the text, negative by at least the text's own size (12). A title moved by 1, 3 or 10
  // pixels is whole; the other side of a padding only resizes the box.
  describedLike(titled({ padding: -12 }), twin, ["title-not-seen"], "equal to the font size");
  for (const padding of [-1, -3, -6, -11, { top: 10, bottom: -10 }, { top: 10, bottom: -25 }, { top: 0, bottom: -1 }]) describedLike(titled({ padding }), twin, [], `padding ${JSON.stringify(padding)}`);
  // The title's own size is the measure: at 20 pixels, -12 is not enough and -20 is.
  describedLike(titled({ font: { size: 20 }, padding: -12 }), titled({ font: { size: 20 } }), [], "-12 under a 20 pixel title");
  describedLike(titled({ font: { size: 20 }, padding: -20 }), titled({ font: { size: 20 } }), ["title-not-seen"], "-20 under a 20 pixel title");
  // A title at the bottom is moved by the bottom padding, and one at the left or right by the top.
  describedLike(titled({ position: "bottom", padding: { top: 10, bottom: -12 } }), titled({ position: "bottom" }), ["title-not-seen"], "bottom");
  describedLike(titled({ position: "bottom", padding: { top: -25, bottom: 10 } }), titled({ position: "bottom" }), [], "bottom, the other side");
  describedLike(titled({ position: "left", padding: { top: -12 } }), titled({ position: "left" }), ["title-not-seen"], "left");
  // A title that is not drawn anyway has nothing to cut off.
  assert.equal(describe(bar({}, { plugins: { title: { display: false, text: "Weekly sales", padding: -25 } } })).warnings, undefined);
  // A title text from a function is still refused: the words would quote its source.
  assert.deepEqual(describe(titled({ text: () => "x", padding: -25 })), INVALID);
});

test("(3) an axis title laid off the canvas by a negative padding is described with title-not-seen, for the axis it is on", () => {
  const axis = (id, padding) => ({ [id]: { title: { display: true, text: id === "y" ? "Units" : "Days", padding } } });
  const got = describedLike(bar({}, { scales: axis("y", { top: -25, bottom: 25 }) }), bar({}, { scales: axis("y", { top: 4, bottom: 25 }) }), ["title-not-seen"], "y");
  assert.deepEqual(sentences(got), ['The picture does not show the y-axis title "Units" clearly.']);
  // CD-166 (ruling 498-1): at the text's own size (12). The x axis at the bottom is moved by its bottom padding, the y axis at the left by its top.
  assert.deepEqual(sentences(describe(bar({}, { scales: axis("x", -12) }))), ['The picture does not show the x-axis title "Days" clearly.']);
  const horizontal = describe({ ...bar({}, { indexAxis: "y", scales: axis("y", -12) }) });
  assert.deepEqual(kinds(horizontal), ["title-not-seen"], "a horizontal bar chart's category axis");
  // CD-166-2 (ruling 499-2): an axis title is under half seen from half its font size (6), measured by picture.
  assert.deepEqual(kinds(describe(bar({}, { scales: axis("x", -6) }))), ["title-not-seen"], "half the text's size");
  for (const padding of [-1, -4, -5, { top: -25, bottom: 4 }]) assert.equal(describe(bar({}, { scales: axis("x", padding) })).warnings, undefined, `x ${JSON.stringify(padding)}: over half the title shows`);
  for (const padding of [-1, -4, -5, { top: 4, bottom: -25 }]) assert.equal(describe(bar({}, { scales: axis("y", padding) })).warnings, undefined, `y ${JSON.stringify(padding)}: the title is whole`);
  // A scatter chart reads its axis titles from its own shape.
  const scatterAxis = scatter({}, { scales: { x: { title: { display: true, text: "Hours", padding: -12 } } } });
  assert.deepEqual(sentences(describe(scatterAxis)), ['The picture does not show the x-axis title "Hours" clearly.']);
  // A padding that cannot be read says nothing.
  assert.equal(describe(bar({}, { scales: axis("y", () => -12) })).warnings, undefined);
  // A title with a text from a function is still refused.
  assert.deepEqual(describe(bar({}, { scales: { y: { title: { display: true, text: () => "Units", padding: -5 } } } })), INVALID);
});

test("(3) a negative layout padding warns of the titles on the side it cuts, and of nothing else; a pie's own padding rule stays", () => {
  const twin = titled({}, undefined, { padding: { top: 0 } });
  describedLike(titled({}, undefined, { padding: { top: -25 } }), twin, ["title-not-seen"], "the top, with the title at the top");
  describedLike(titled({}, undefined, { padding: { y: -25 } }), twin, ["title-not-seen"], "y reaches the top");
  describedLike(titled({}, undefined, { padding: -12 }), twin, ["title-not-seen"], "one number reaches every side, at the title's own size");
  // CD-166 (ruling 498-1; CD-165 T4 looked at -1, -5 and -10): under the title's size the title is whole, so nothing is said.
  for (const padding of [-1, -5, -10, -11, { top: -11 }]) describedLike(titled({}, undefined, { padding }), twin, [], `layout padding ${JSON.stringify(padding)}`);
  assert.equal(describe(titled({}, undefined, { padding: { bottom: -25 } })).warnings, undefined, "the bottom, with the title at the top");
  assert.deepEqual(kinds(describe(titled({ position: "bottom" }, undefined, { padding: { bottom: -25 } }))), ["title-not-seen"], "the bottom, with the title at the bottom");
  const axes = { x: { title: { display: true, text: "Days" } } };
  assert.deepEqual(kinds(describe(titled({}, axes, { padding: { bottom: -25 } }))), ["title-not-seen"], "the x-axis title sits at the bottom");
  assert.deepEqual(kinds(describe(titled({}, { x: { position: "top", title: { display: true, text: "Days" } } }, { padding: { top: -25 } }))), ["title-not-seen", "title-not-seen"], "the title and an x axis moved to the top");
  assert.equal(describe(bar({}, { layout: { padding: { top: -25 } } })).warnings, undefined, "no title on any side: described with no warning");
  // A pie and a doughnut take a layout padding by their own range rule (chartjs-proportion.js), which stays as CD-164-2 left it: a negative number is refused with
  // the pie's own reason, a negative side is described as before (no title warning is made for a pie), and one over the limit is described with no
  // warning (CD-166, ruling 498-1: it was told as oversized).
  const pie = (padding) => ({ type: "pie", data: { labels: DAYS.slice(), datasets: [{ data: [3, 5, 4] }] }, options: { layout: { padding }, plugins: { title: { display: true, text: "Weekly sales" } } } });
  assert.deepEqual(describe(pie(-25)), { supported: false, reason: "unsupported-pie-option" });
  assert.equal(describe(pie({ top: -25 })).warnings, undefined, "a negative side of a pie is not told as a title cut off");
  assert.equal(describe(pie({ top: 5000 })).supported, true, "a pie padding over the limit is described");
  assert.equal(describe(pie({ top: 5000 })).warnings, undefined, "and with no warning");
});

test("(3) the readers keep the title and say it may not be seen: readTitleBlock and readAxisTitle give `unseen` for a negative padding, and only then", () => {
  const block = (padding) => read.readTitleBlock({ plugins: { title: { display: true, text: "T", padding } } }, "title");
  // CD-166 (ruling 498-1): `unseen` only for a padding on the side that moves the text, negative by at least the text's own size (12).
  assert.deepEqual(block({ top: -12 }), { text: "T", refused: false, unseen: true });
  assert.deepEqual(block({ top: -11 }), { text: "T", refused: false }, "under the size: the title is whole");
  assert.deepEqual(block({ top: 10, bottom: -50 }), { text: "T", refused: false }, "the other side only resizes the box");
  assert.deepEqual(block({ top: 0 }), { text: "T", refused: false });
  assert.deepEqual(read.readTitleBlock({ plugins: { title: { display: false, text: "T", padding: -5 } } }, "title"), { text: undefined, refused: false }, "not drawn: nothing to cut off");
  assert.equal(read.readTitleBlock({ plugins: { title: { display: true, text: () => "T", padding: -5 } } }, "title").refused, true, "a text from a function refuses");
  assert.equal(read.readTitleBlock({ plugins: { title: { display: true, text: "T", padding: () => 5 } } }, "title").refused, true, "a padding that cannot be read refuses");
  assert.deepEqual(read.readAxisTitle({ title: { display: true, text: "A", padding: { top: -12 } } }, "y"), { text: "A", refused: false, unseen: true });
  assert.deepEqual(read.readAxisTitle({ title: { display: true, text: "A", padding: { top: -6 } } }, "y"), { text: "A", refused: false, unseen: true }, "half the size");
  assert.deepEqual(read.readAxisTitle({ title: { display: true, text: "A", padding: { top: -5 } } }, "y"), { text: "A", refused: false }, "under half the size");
  assert.deepEqual(read.readAxisTitle({ title: { display: true, text: "A", padding: { top: -30, bottom: 3 } } }, "x"), { text: "A", refused: false }, "the x axis sits at the bottom: its bottom padding moves it");
  assert.deepEqual(read.readAxisTitle({ title: { display: true, text: "A", padding: { bottom: -12 } } }, "x"), { text: "A", refused: false, unseen: true });
  assert.deepEqual(read.readAxisTitle({ title: { display: true, text: "A", padding: { top: -30 } } }), { text: "A", refused: false }, "no id and no position: nothing is said");
  assert.deepEqual(read.readAxisTitle({ title: { display: true, text: "A", padding: 3 } }, "y"), { text: "A", refused: false });
  assert.deepEqual(read.readAxisTitle({ title: { display: true, text: "A", padding: () => -2 } }, "y"), { text: "A", refused: false }, "a padding that cannot be read says nothing");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// 4. the options every type shares (pictureIsRefused)
// ---------------------------------------------------------------------------------------------------------------------------------

test("(4) a pixel ratio under the floor is described with chart-too-small; one that cannot be read is still refused", () => {
  for (const type of ["bar", "line"]) {
    const make = (ratio) => ({ type, data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4] }] }, options: { devicePixelRatio: ratio } });
    // CD-166 (ruling 498-1; CD-165 T10): the floor is 0.3 and the sentence is about blur, not size.
    for (const ratio of [0.1, 0.25, 0.29]) {
      const got = describedLike(make(ratio), make(1), ["chart-too-small"], `${type} at ${ratio}`);
      assert.deepEqual(sentences(got), ["The picture is drawn too blurred to read its text."]);
    }
    for (const ratio of [0.3, 0.4, 0.49, 0.5]) assert.equal(describe(make(ratio)).warnings, undefined, `${ratio}: a plain chart, a little soft`);
    assert.deepEqual(describe(make(() => 0.1)), INVALID, "a function cannot be read");
    assert.deepEqual(describe(make(-1)), INVALID, "a negative ratio");
  }
});

test("(4) a clip too large for a canvas is described with series-not-seen for each series it sets it on; a pie still goes by its own rule", () => {
  const two = (first, second) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 3], backgroundColor: RED, ...first }, { label: "B", data: [3, 2, 1], backgroundColor: BLUE, ...second }] } });
  const got = describedLike(two({}, { clip: 1e39 }), two({}, { clip: 1e38 }), ["series-not-seen"], "the second only");
  assert.deepEqual(sentences(got), ['The picture does not show "B".']);
  assert.deepEqual(got.warnings.map((w) => w.series), [1]);
  assert.deepEqual(describe(two({ clip: 1e39 }, { clip: { left: 1e39 } })).warnings.map((w) => w.series), [0, 1], "a number and an object's edge");
  const line = { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 3], borderColor: RED, clip: 1e39 }] } };
  assert.deepEqual(kinds(describe(line)), ["series-not-seen"]);
  assert.equal(describe(scatter({ clip: 1e39 })).warnings[0].kind, "series-not-seen");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// 5. a size over its limit (the two lane charts the dispatch named as negative paddings are these: a title padding of 30 and a layout padding of 40)
// ---------------------------------------------------------------------------------------------------------------------------------

test("(5) a padding over its limit, as the two lane charts set it, is described with NO warning (CD-166, ruling 498-1; it was told as oversized)", () => {
  const chart = (options) => bar({}, options);
  const title = { plugins: { title: { display: true, text: "Weekly sales" } } };
  const twin = describe(chart(title));
  const titlePadding = describe(chart({ plugins: { title: { display: true, text: "Weekly sales", padding: { top: 30, bottom: 4 } } } }));
  assert.equal(titlePadding.supported, true, "tt-bar-title-padding-object: described");
  assert.equal(titlePadding.warnings, undefined, "tt-bar-title-padding-object: CD-165 T11 looked at it, a plain chart with a little more space");
  assert.deepEqual({ short: titlePadding.short, shortHTML: titlePadding.shortHTML, detailed: titlePadding.detailed }, { short: twin.short, shortHTML: twin.shortHTML, detailed: twin.detailed });
  const layoutPadding = describe(chart({ ...title, layout: { padding: { left: 40, top: 25, right: 5, bottom: 12 } } }));
  assert.equal(layoutPadding.supported, true, "tt-bar-title-layout-padding-uneven: described");
  assert.equal(layoutPadding.warnings, undefined, "tt-bar-title-layout-padding-uneven: no warning");
  assert.equal(describe(chart({ ...title, layout: { padding: { left: 25, top: 25, right: 5, bottom: 12 } } })).warnings, undefined, "at the limit: no warning");
  assert.equal(describe(chart({ plugins: { title: { display: true, text: "T", padding: 30 } }, scales: { y: { display: false, ticks: { font: { size: 500 } } } } })).warnings, undefined, "a scale turned off: no warning");
});

test("(5) several parts over their limits are described with no warning at all (CD-166, ruling 498-1)", () => {
  const got = describe(bar({}, { plugins: { title: { display: true, text: "T", font: { size: 40 } }, legend: { labels: { boxWidth: 200, padding: 80 } } }, layout: { padding: 40 }, scales: { y: { ticks: { count: 5000 }, grid: { lineWidth: 30 } } } }));
  assert.equal(got.supported, true);
  assert.equal(got.warnings, undefined);
  assert.doesNotMatch(got.short, /may be hard to see/);
});

test("(5) a size or colour that cannot be read, and the other conditions pictureIsRefused tests, still refuse (the table is in the report)", () => {
  const withOptions = (options) => bar({}, options);
  for (const [name, config] of Object.entries({
    "a layout padding that cannot be read": withOptions({ layout: { padding: () => 5 } }),
    "a title padding that cannot be read": withOptions({ plugins: { title: { display: true, text: "T", padding: () => 5 } } }),
    "a title font from a function": withOptions({ plugins: { title: { display: true, text: "T", font: () => ({ size: 12 }) } } }),
    "a title colour the reader cannot read": withOptions({ plugins: { title: { display: true, text: "T", color: "hwb(0 0% 0%)" } } }),
    "a legend box width from a function": withOptions({ plugins: { legend: { labels: { boxWidth: () => 5 } } } }),
    "a tick count that is not a number": withOptions({ scales: { y: { ticks: { count: () => 5 } } } }),
    "a tick font from a function": withOptions({ scales: { y: { ticks: { font: () => ({ size: 12 }) } } } }),
    "a grid line width from a function": withOptions({ scales: { x: { grid: { lineWidth: () => 1 } } } }),
    "a legend that renames its entries": withOptions({ plugins: { legend: { labels: { generateLabels: () => [] } } } }),
    "an animation that never ends": withOptions({ animation: { duration: Infinity } }),
    "a scale hook": withOptions({ scales: { y: { afterDataLimits: () => {} } } }),
    "a null plugins option, which makes Chart.js throw": withOptions({ plugins: null }),
    "a radar's grid order from a function": { type: "radar", data: { labels: ["a", "b", "c"], datasets: [{ label: "A", data: [1, 2, 3] }] }, options: { scales: { r: { grid: { z: () => 1 } } } } },
  })) assert.deepEqual(describe(config), INVALID, name);
});

test("a long animation, and a radar grid or ring numbers drawn over the series, are described with no warning (register 498-3)", () => {
  const radar = (scales) => ({ type: "radar", data: { labels: ["a", "b", "c"], datasets: [{ label: "A", data: [1, 2, 3] }] }, ...(scales ? { options: { scales } } : {}) });
  for (const scales of [{ r: { grid: { z: 1 } } }, { r: { ticks: { z: 5 } } }]) {
    const got = describe(radar(scales));
    assert.equal(got.supported, true, JSON.stringify(scales));
    assert.equal(got.warnings, undefined, JSON.stringify(scales));
    assert.deepEqual(got.detailed, describe(radar()).detailed, "the words are the plain radar's");
  }
  const long = describe(bar({}, { animation: { duration: 20000 } }));
  assert.equal(long.supported, true);
  assert.equal(long.warnings, undefined);
  for (const z of ["1", NaN, Infinity]) assert.deepEqual(describe(radar({ r: { grid: { z } } })), INVALID, `z ${z}`);
});
