// These tests pin the shared rules of the Chart.js adapter for bar, line and pie charts that the owner ruled on (register 398) and that
// three reviews found (CD-115a F1 to F11 and the shared findings of CD-115d, CD-115p and CD-115r). Every drawn fact was measured in
// Chart.js 4.5.1 on a canvas (CD-117s). Each test builds a config and checks the exact result: the words of a named plain chart, or a refusal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const DAYS = ["Mon", "Tue", "Wed"];
const INVALID = { supported: false, reason: "invalid-config" };
const CLEAR = "rgba(0,0,0,0)";
const RED = { backgroundColor: "rgb(200,0,0)", borderColor: "rgb(200,0,0)" };
const BLUE = { backgroundColor: "rgb(0,0,200)", borderColor: "rgb(0,0,200)" };

// One named series with no y-axis title: the shape whose words change with the legend, the title and the axis titles.
const one = (type, options, extra = {}, data = [3, 5, 4]) => ({
  type,
  data: { labels: DAYS.slice(), datasets: [{ label: type === "pie" ? "Share" : "Sales", data: data.slice(), ...extra }] },
  ...(options === undefined ? {} : { options }),
});
// Two series, A and B, each with a solid colour, so that a colour set on one does not leave the other in Chart.js's own faint grey.
const two = (type, extraB = {}, options, extraA = {}) => ({
  type,
  data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5], ...RED, ...extraA }, { label: "B", data: [3, 4, 3.5], ...BLUE, ...extraB }] },
  ...(options === undefined ? {} : { options }),
});
const legendOff = { plugins: { legend: { display: false } } };
const TYPES = ["bar", "line", "pie"];

// CD-164 (register 492, ruling 450: the data is always described). A chart the picture shows less of than the words say is still described from
// its data, with a warning for each series or segment: `told` reads the warnings as "kind:what it names", and the data words are the plain
// chart's own. A chart whose picture the config cannot answer for (a colour from a function, a size over the limit) is described with no warning.
const told = (got) => got.warnings.map((w) => `${w.kind}:${w.series ?? w.item ?? ""}`);
// A plain chart may carry a warning of its own (series in one colour, CD-164-2, register 494), so its data words are read from `dataOnly` where it has one.
const dataWordsOf = (plain) => ({ short: (plain.dataOnly || plain).short, shortHTML: (plain.dataOnly || plain).shortHTML, detailed: (plain.dataOnly || plain).detailed });
function describedWith(config, plain, expected, name) {
  const got = describe(config);
  assert.equal(got.supported, true, `${name}: described`);
  assert.deepEqual(told(got), expected, `${name}: its warnings`);
  assert.deepEqual(got.dataOnly, dataWordsOf(plain), `${name}: its data words are the plain chart's`);
}

const NAMED = 'A bar chart showing "Sales" for three days. Values range from 3 to 5 with an average of 4.';
const UNNAMED = "A bar chart for three days. Values range from 3 to 5 with an average of 4.";

test("the plain charts these tests compare with are described", () => {
  assert.equal(describe(one("bar")).short, NAMED);
  assert.equal(describe(one("bar", legendOff)).short, UNNAMED);
  for (const type of TYPES) assert.equal(describe(one(type)).supported, true, type);
  for (const type of ["bar", "line"]) assert.equal(describe(two(type)).supported, true, type);
});

// ---------------------------------------------------------------------
// parsing (CD-115a F1, F2)
// ---------------------------------------------------------------------

test("parsing false in the dataset's own datasets.<type> entry is refused: Chart.js reads it there and draws nothing (F1)", () => {
  for (const type of ["bar", "line"]) assert.deepEqual(describe(one(type, undefined, { datasets: { [type]: { parsing: false } } })), INVALID, type);
  const mixed = two("bar", { type: "line", datasets: { line: { parsing: false } } });
  assert.deepEqual(describe(mixed), INVALID);
});

test("parsing from a function is refused at every place: Chart.js calls it, and the config cannot say what it answers (F2)", () => {
  const off = () => false;
  for (const type of ["bar", "line"]) {
    assert.deepEqual(describe(one(type, { parsing: off })), INVALID, `${type}, options`);
    assert.deepEqual(describe(one(type, undefined, { parsing: off })), INVALID, `${type}, dataset`);
    assert.deepEqual(describe(one(type, { datasets: { [type]: { parsing: off } } })), INVALID, `${type}, options.datasets`);
  }
});

test("a parsing value nearer the dataset beats parsing false further out, as in Chart.js, and the chart is described", () => {
  for (const type of ["bar", "line"]) {
    const plain = describe(one(type));
    assert.deepEqual(describe(one(type, { parsing: false }, { parsing: true })), plain, `${type}, the dataset`);
    assert.deepEqual(describe(one(type, { parsing: false }, { datasets: { [type]: { parsing: true } } })), plain, `${type}, the dataset's own datasets entry`);
  }
});

// ---------------------------------------------------------------------
// options that make Chart.js throw (F3)
// ---------------------------------------------------------------------

test("an option Chart.js reads a property of, set to null, is refused for bar, line and pie: Chart.js throws and draws nothing (F3)", () => {
  const thrown = {
    "plugins null": { plugins: null },
    "layout null": { layout: null },
    "elements.bar null": { elements: { bar: null } },
    "elements.line null": { elements: { line: null } },
    "elements.point null": { elements: { point: null } },
    "elements.arc null": { elements: { arc: null } },
    "legend a list": { plugins: { legend: [] } },
    "legend labels null": { plugins: { legend: { labels: null } } },
    "legend title null": { plugins: { legend: { title: null } } },
    "y title null": { scales: { y: { title: null } } },
    "y ticks null": { scales: { y: { ticks: null } } },
    "y grid null": { scales: { y: { grid: null } } },
    "y border null": { scales: { y: { border: null } } },
    "x title null": { scales: { x: { title: null } } },
    "x ticks null": { scales: { x: { ticks: null } } },
    "x grid null": { scales: { x: { grid: null } } },
    "x border null": { scales: { x: { border: null } } },
  };
  for (const type of TYPES) for (const [name, options] of Object.entries(thrown)) assert.deepEqual(describe(one(type, options)), INVALID, `${type}, ${name}`);
});

test("a null Chart.js draws beside changes nothing", () => {
  const drawn = {
    "elements null": { elements: null },
    "layout a list": { layout: [] },
    "layout padding null": { layout: { padding: null } },
    "title a list": { plugins: { title: [] } },
    "subtitle null": { plugins: { subtitle: null } },
    "y ticks font null": { scales: { y: { ticks: { font: null } } } },
    "animations null": { animations: null },
  };
  for (const type of TYPES) {
    const plain = describe(one(type));
    for (const [name, options] of Object.entries(drawn)) {
      // CD-121: any scale on a pie or doughnut is refused (owner ruling 5, register 407).
      const expected = options.scales && (type === "pie" || type === "doughnut") ? INVALID : plain;
      assert.deepEqual(describe(one(type, options)), expected, `${type}, ${name}`);
    }
  }
  // A legend that is not drawn never reads its labels or its title.
  const off = describe(one("bar", legendOff));
  assert.deepEqual(describe(one("bar", { plugins: { legend: { display: false, labels: null } } })), off);
  assert.deepEqual(describe(one("bar", { plugins: { legend: { display: false, title: null } } })), off);
});

// ---------------------------------------------------------------------
// axis titles (ruling 3; F4, F5)
// ---------------------------------------------------------------------

test("a y-axis title Chart.js does not draw is not used: the words are those of the chart with no title (F4)", () => {
  const undrawn = {
    "no display key": { title: { text: "Revenue" } },
    "display 0": { title: { text: "Revenue", display: 0 } },
    "display null": { title: { text: "Revenue", display: null } },
    'display ""': { title: { text: "Revenue", display: "" } },
    "the axis not shown": { title: { text: "Revenue", display: true }, display: false },
    "the axis display 0": { title: { text: "Revenue", display: true }, display: 0 },
    "a clear colour": { title: { text: "Revenue", display: true, color: CLEAR } },
    "a font of size 0": { title: { text: "Revenue", display: true, font: { size: 0 } } },
    "a font of size 5": { title: { text: "Revenue", display: true, font: { size: 5 } } },
    "display from a function": { title: { text: "Revenue", display: () => true } },
  };
  for (const type of ["bar", "line"]) {
    for (const [name, y] of Object.entries(undrawn)) {
      const expected = describe(one(type, { scales: { y: y.display === undefined ? {} : { display: y.display } } }));
      assert.equal(expected.supported, true);
      assert.deepEqual(describe(one(type, { scales: { y } })), expected, `${type}, ${name}`);
    }
  }
});

test("a y-axis title Chart.js draws is used", () => {
  const titled = 'A bar chart showing "Revenue" for three days. Values range from 3 to 5 with an average of 4.';
  for (const y of [{ title: { text: "Revenue", display: true } }, { title: { text: "Revenue", display: 1 }, display: "auto" }, { title: { text: "Revenue", display: true, font: { size: 6 } } }]) {
    assert.equal(describe(one("bar", { scales: { y } })).short, titled, JSON.stringify(y));
  }
  // `options.color` does not reach an axis title (measured: it stays Chart.js's grey), and the legend's name it does clear is not needed here.
  assert.equal(describe(one("bar", { color: CLEAR, scales: { y: { title: { text: "Revenue", display: true } } } })).short, titled);
});

test("an x-axis title Chart.js does not draw is not used, so three days stay three days (F5)", () => {
  for (const x of [{ title: { text: "Weekday" } }, { title: { text: "Weekday", display: 0 } }, { title: { text: "Weekday", display: true, color: "transparent" } }]) {
    assert.deepEqual(describe(one("bar", { scales: { x } })), describe(one("bar")), JSON.stringify(x));
  }
  assert.equal(describe(one("bar", { scales: { x: { title: { text: "Weekday", display: true } } } })).short, 'A bar chart showing "Sales" for three categories. Values range from 3 to 5 with an average of 4.');
});

test("toModel gives no title to an axis whose title is not drawn", () => {
  const model = lib.chartjs.toModel(one("bar", { scales: { x: { title: { text: "Weekday" } }, y: { title: { text: "Revenue" } } } }));
  assert.equal(model.domainAxis.title, null);
  assert.equal(model.valueAxis, null);
  const drawn = lib.chartjs.toModel(one("bar", { scales: { x: { title: { text: "Weekday", display: true } }, y: { title: { text: "Revenue", display: true } } } }));
  assert.equal(drawn.domainAxis.title, "Weekday");
  assert.equal(drawn.valueAxis.title, "Revenue");
});

// ---------------------------------------------------------------------
// the chart title (ruling 1; F6, CD-115p R10, CD-115r RR20)
// ---------------------------------------------------------------------

test("a chart title Chart.js does not draw, or draws too small or too faint to see, leaves the words (F6, R10, RR20)", () => {
  const unseen = {
    "display from a function": { display: () => false, text: "Takings" },
    "a clear colour": { display: true, text: "Takings", color: CLEAR },
    "the word transparent": { display: true, text: "Takings", color: "transparent" },
    "opacity 0.19": { display: true, text: "Takings", color: "rgba(0,0,0,0.19)" },
    "a font of size 0": { display: true, text: "Takings", font: { size: 0 } },
    "a font of size 5.9": { display: true, text: "Takings", font: { size: 5.9 } },
    'a font of size "5"': { display: true, text: "Takings", font: { size: "5" } },
  };
  for (const type of TYPES) {
    const plain = describe(one(type));
    for (const [name, title] of Object.entries(unseen)) assert.deepEqual(describe(one(type, { plugins: { title } })), plain, `${type}, ${name}`);
  }
});

test("a chart title at the floors is used, and options.color does not hide it", () => {
  const titled = 'A bar chart titled "Takings" showing "Sales" for three days. Values range from 3 to 5 with an average of 4.';
  for (const title of [{ display: true, text: "Takings" }, { display: true, text: "Takings", color: "rgba(0,0,0,0.2)", font: { size: 6 } }, { display: true, text: "Takings", font: { size: "6" } }]) {
    assert.equal(describe(one("bar", { plugins: { title } })).short, titled, JSON.stringify(title));
  }
  // `options.color` clears the legend's name and not the title (measured).
  assert.equal(describe(one("bar", { color: CLEAR, plugins: { title: { display: true, text: "Takings" } } })).short, 'A bar chart titled "Takings" for three days. Values range from 3 to 5 with an average of 4.');
});

test("a title that is a list is read joined when it is drawn, and is not read when it is not", () => {
  assert.deepEqual(describe(one("bar", { plugins: { title: { display: true, text: ["a", "b"] } } })), describe(one("bar", { plugins: { title: { display: true, text: "a b" } } })));
  for (const text of [[], ["a", 2]]) {
    assert.deepEqual(describe(one("bar", { plugins: { title: { display: true, text } } })), { supported: false, reason: "multi-line-title" }, JSON.stringify(text));
  }
  assert.deepEqual(describe(one("bar", { plugins: { title: { display: true, text: ["a", "b"], color: CLEAR } } })), describe(one("bar")));
});

// ---------------------------------------------------------------------
// the legend's series name (rulings 1 and 10; F7, F8, F9)
// ---------------------------------------------------------------------

test("legend text a reader cannot see gives the words of a legend turned off (F7, F8, F9)", () => {
  const unseen = {
    "labels.color clear": { plugins: { legend: { labels: { color: CLEAR } } } },
    "labels.color transparent": { plugins: { legend: { labels: { color: "transparent" } } } },
    "labels.color #00000000": { plugins: { legend: { labels: { color: "#00000000" } } } },
    "labels.color at 0.19": { plugins: { legend: { labels: { color: "rgba(0,0,0,0.19)" } } } },
    "options.color clear": { color: CLEAR },
    "font size Number.MIN_VALUE": { plugins: { legend: { labels: { font: { size: Number.MIN_VALUE } } } } },
    "font size 0.4": { plugins: { legend: { labels: { font: { size: 0.4 } } } } },
    "font size 1": { plugins: { legend: { labels: { font: { size: 1 } } } } },
    'font size "1e3"': { plugins: { legend: { labels: { font: { size: "1e3" } } } } },
    "font size 5": { plugins: { legend: { labels: { font: { size: 5 } } } } },
    "maxHeight 1": { plugins: { legend: { maxHeight: 1 } } },
    "maxHeight 14": { plugins: { legend: { maxHeight: 14 } } },
    "maxWidth 30 on the right": { plugins: { legend: { position: "right", maxWidth: 30 } } },
    "a position Chart.js does not know": { plugins: { legend: { position: "middle" } } },
  };
  for (const type of ["bar", "line"]) {
    const off = describe(one(type, legendOff));
    for (const [name, options] of Object.entries(unseen)) assert.deepEqual(describe(one(type, options)), off, `${type}, ${name}`);
  }
});

test("legend text at the floors keeps the series name", () => {
  for (const options of [{ plugins: { legend: { labels: { color: "rgba(0,0,0,0.2)", font: { size: 6 } } } } }, { plugins: { legend: { labels: { font: null } } } }, { plugins: { legend: { maxHeight: 0 } } }, { plugins: { legend: { position: "bottom" } } }]) {
    assert.equal(describe(one("bar", options)).short, NAMED, JSON.stringify(options));
  }
});

// ---------------------------------------------------------------------
// size limits (ruling 10; F9, CD-115p R11, CD-115d E13)
// ---------------------------------------------------------------------

// CD-164-3 (register 495, ruling 495-1): an option over a size limit is described with one `oversized` warning, in the drawn call's own words, and the data words are
// the at-limit chart's. One that cannot be read still refuses.
const oversizedThings = (got) => (got.warnings || []).filter((w) => w.kind === "oversized").map((w) => w.thing);
const dataWords = (got) => got.dataOnly || { short: got.short, shortHTML: got.shortHTML, detailed: got.detailed };
function overTheLimit(over, atLimit, thing, name) {
  const [plain, got] = [describe(atLimit), describe(over)];
  assert.equal(plain.supported, true, `${name}, at the limit`);
  assert.deepEqual(oversizedThings(plain), [], `${name}, at the limit: no oversized warning`);
  assert.equal(got.supported, true, `${name}, over the limit: described`);
  // CD-166 (ruling 498-1; CD-165 T11): over the limit it is described with NO warning (CD-164-3 told it as `oversized`, "the picture gives so much room to ${thing}").
  assert.equal(got.warnings, undefined, `${name}, over the limit: no warning at all (CD-164-3 said oversized: ${thing})`);
  assert.deepEqual(dataWords(got), dataWords(plain), `${name}, over the limit: its data words are the at-limit chart's`);
}

test("an option over a size limit is described, with no warning, for bar, line and pie, and the same option at the limit has none (ruling 10; CD-166)", () => {
  const pairs = {
    "layout padding": [{ layout: { padding: 25 } }, { layout: { padding: 26 } }, "the space round the chart"],
    "layout padding, one side": [{ layout: { padding: { left: 25 } } }, { layout: { padding: { left: 300, right: 300 } } }, "the space round the chart"],
    "title padding": [{ plugins: { title: { display: true, text: "T", padding: 25 } } }, { plugins: { title: { display: true, text: "T", padding: 200 } } }, "the space round the title"],
    "title padding, one side": [{ plugins: { title: { display: true, text: "T", padding: { top: 25 } } } }, { plugins: { title: { display: true, text: "T", padding: { top: 26 } } } }, "the space round the title"],
    "title text": [{ plugins: { title: { display: true, text: "T", font: { size: 30 } } } }, { plugins: { title: { display: true, text: "T", font: { size: 31 } } } }, "the title"],
    "subtitle padding": [{ plugins: { subtitle: { display: true, text: "S", padding: 25 } } }, { plugins: { subtitle: { display: true, text: "S", padding: 26 } } }, "the space round the subtitle"],
    "subtitle text": [{ plugins: { subtitle: { display: true, text: "S", font: { size: 30 } } } }, { plugins: { subtitle: { display: true, text: "S", font: { size: 31 } } } }, "the subtitle"],
    "legend text": [{ plugins: { legend: { labels: { font: { size: 100 } } } } }, { plugins: { legend: { labels: { font: { size: 5000 } } } } }, "the legend's text"],
    "legend box width": [{ plugins: { legend: { labels: { boxWidth: 100 } } } }, { plugins: { legend: { labels: { boxWidth: 5000 } } } }, "the legend's colour keys"],
    "legend label padding": [{ plugins: { legend: { labels: { padding: 50 } } } }, { plugins: { legend: { labels: { padding: 51 } } } }, "the space in the legend"],
  };
  for (const type of TYPES) {
    for (const [name, [atLimit, over, thing]] of Object.entries(pairs)) overTheLimit(one(type, over), one(type, atLimit), thing, `${type}, ${name}`);
  }
});

test("a scale's text and grid lines have limits too (described with no warning, CD-166; told as oversized in CD-164-3), and a title or subtitle that is off is not tested", () => {
  const pairs = {
    "axis title text": [{ scales: { y: { title: { display: true, text: "R", font: { size: 100 } } } } }, { scales: { y: { title: { display: true, text: "R", font: { size: 101 } } } } }, "the title of the y-axis"],
    "tick text": [{ scales: { y: { ticks: { font: { size: 100 } } } } }, { scales: { y: { ticks: { font: { size: 101 } } } } }, "the labels on the y-axis"],
    "grid line width": [{ scales: { x: { grid: { lineWidth: 20 } } } }, { scales: { x: { grid: { lineWidth: 21 } } } }, "the grid lines of the x-axis"],
    "grid line widths in a list": [{ scales: { x: { grid: { lineWidth: [1, 20] } } } }, { scales: { x: { grid: { lineWidth: [1, 21] } } } }, "the grid lines of the x-axis"],
  };
  for (const type of ["bar", "line"]) {
    for (const [name, [atLimit, over, thing]] of Object.entries(pairs)) overTheLimit(one(type, over), one(type, atLimit), thing, `${type}, ${name}`);
    assert.deepEqual(describe(one(type, { scales: { x: { grid: { lineWidth: () => 1 } } } })), INVALID, `${type}, a grid width from a function`);
  }
  const plain = describe(one("bar"));
  assert.deepEqual(describe(one("bar", { plugins: { title: { display: false, text: "T", padding: 200, font: { size: 400 } } } })), plain);
  assert.deepEqual(describe(one("bar", { plugins: { subtitle: { text: "S", padding: 200 } } })), plain);
});

test("a line series' point radius over 20 cannot be read, so it is described with no warning (register 492); two lines 20 wide or more are told (CD-166-2)", () => {
  const plain = describe(two("line"));
  assert.equal(describe(two("line", { pointRadius: 20 })).supported, true);
  assert.deepEqual(describe(two("line", { pointRadius: 21 })), plain);
  // `two` sets the extra on one of its two series: the wide one is told, the other is not.
  for (const width of [20, 21]) assert.deepEqual(describe(two("line", { borderWidth: width })).warnings.map((w) => w.kind), ["oversized"], `width ${width}`);
  assert.equal(describe(two("line", { borderWidth: 19 })).warnings, undefined);
  assert.deepEqual(describe(two("line", {}, { elements: { point: { radius: 21 } } })), plain);
  assert.deepEqual(describe(two("line", { pointRadius: [3, 21, 3] })), plain);
});

// ---------------------------------------------------------------------
// a font or a colour that cannot be read (ruling 1)
// ---------------------------------------------------------------------

test("a text size or colour the library cannot read is refused, never trusted", () => {
  const unread = {
    "a title font from a function": { plugins: { title: { display: true, text: "T", font: () => ({ size: 3 }) } } },
    "a title size from a function": { plugins: { title: { display: true, text: "T", font: { size: () => 3 } } } },
    "a title colour from a function": { plugins: { title: { display: true, text: "T", color: () => CLEAR } } },
    "a title colour in hwb": { plugins: { title: { display: true, text: "T", color: "hwb(0 0% 0% / 0)" } } },
    "a legend colour in oklch": { plugins: { legend: { labels: { color: "oklch(60% 0.15 50 / 0)" } } } },
    "a chart colour in color()": { color: "color(srgb 1 0 0 / 0)" },
    "a legend font from a function": { plugins: { legend: { labels: { font: () => ({ size: 0 }) } } } },
    "an axis title colour in lab": { scales: { y: { title: { display: true, text: "R", color: "lab(50% 40 59.5 / 0)" } } } },
  };
  for (const [name, options] of Object.entries(unread)) assert.deepEqual(describe(one("bar", options)), INVALID, name);
});

test("a series colour the library cannot read is described with no warning, whatever it would draw (register 492)", () => {
  for (const colour of ["hwb(0 0% 0%)", "hwb(0 0% 0% / 0)", "color-mix(in srgb, red, blue)", "rgb(calc(100 + 100) 0 0)", "currentcolor", () => "red"]) {
    assert.deepEqual(describe(two("bar", { backgroundColor: colour })), describe(two("bar")), `bar, ${String(colour)}`);
    assert.deepEqual(describe(two("line", { borderColor: colour })), describe(two("line")), `line, ${String(colour)}`);
    assert.deepEqual(describe(one("pie", undefined, { backgroundColor: colour })), describe(one("pie")), `pie, ${String(colour)}`);
  }
  // A null colour is a value Chart.js uses, and a canvas does not read it, where another dataset's colour keeps the colours plugin from writing.
  assert.deepEqual(describe(two("bar", { backgroundColor: null })), describe(two("bar")));
  // On its own the plugin paints over it with the palette (CD-116m), so the chart is the plain one.
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: null })), describe(one("pie")));
});

// ---------------------------------------------------------------------
// animation, pixel ratio, scale hooks and ticks (ruling 2; RR16, RR18, E10 to E12, E14)
// ---------------------------------------------------------------------

test("a long animation is described; a delay or duration that is not a finite number is refused at every place Chart.js reads it (register 498-3)", () => {
  for (const type of TYPES) {
    const plain = describe(one(type));
    for (const [name, config] of [
      ["delay", one(type, { animation: { delay: 10001 } })],
      ["duration", one(type, { animation: { duration: 1e9 } })],
      ["the dataset", one(type, undefined, { animation: { delay: 60000 } })],
      ["options.datasets", one(type, { datasets: { [type]: { animation: { duration: 60000 } } } })],
      ["one property's duration", one(type, { animations: { numbers: { duration: 1e9 } } })],
      ["delay and duration together", one(type, { animation: { delay: 10000, duration: 10000 } })],
      ["transitions.default duration", one(type, { transitions: { default: { animation: { duration: 1e9 } } } })],
      ["a hover transition", one(type, { transitions: { active: { animation: { duration: 1e9 } } } })],
    ]) assert.deepEqual(describe(config), plain, `${type}, ${name}`);
    for (const [name, config] of [
      ["a delay from a function", one(type, { animation: { delay: () => 0 } })],
      ["an infinite duration", one(type, { animation: { duration: Infinity } })],
      ["a duration written as text", one(type, { animation: { duration: "11000" } })],
      ["a loop with a long duration", one(type, { animation: { duration: 20000, loop: true } })],
      ["a function in the dataset's place", one(type, undefined, { animation: () => ({}) })],
      ["transitions.default end value", one(type, { transitions: { default: { animations: { numbers: { to: 0 } } } } })],
    ]) assert.deepEqual(describe(config), INVALID, `${type}, ${name}`);
  }
});

test("an animation with an end value is refused: Chart.js finishes on a picture that is not the data's (E10, E11)", () => {
  for (const type of TYPES) {
    assert.deepEqual(describe(one(type, { animations: { numbers: { to: 0 } } })), INVALID, type);
    assert.deepEqual(describe(one(type, { animations: { hole: { type: "number", properties: ["innerRadius"], to: 60 } } })), INVALID, type);
    assert.deepEqual(describe(one(type, { animations: { y: { from: 0 } } })), describe(one(type)), `${type}, a start value only`);
  }
});

test("a devicePixelRatio below 0.3 is described with a chart-too-small warning, worded as blur (CD-166, ruling 498-1; 0.5 in CD-164-3); one that cannot be read is refused; one Chart.js does not use is not (E14)", () => {
  for (const type of TYPES) {
    const plain = describe(one(type));
    for (const ratio of [0.29, 0.1, 0.01, "0.01"]) {
      const got = describe(one(type, { devicePixelRatio: ratio }));
      assert.deepEqual(got.warnings.map((w) => w.kind), ["chart-too-small"], `${type}, ${String(ratio)}`);
      assert.deepEqual(got.warnings.map((w) => w.sentence), ["The picture is drawn too blurred to read its text."], `${type}, ${String(ratio)}: the sentence`);
      assert.deepEqual(got.dataOnly, { short: plain.short, shortHTML: plain.shortHTML, detailed: plain.detailed }, `${type}, ${String(ratio)}: its data words are the plain chart's`);
    }
    for (const ratio of [-1, () => 0.01, "x"]) assert.deepEqual(describe(one(type, { devicePixelRatio: ratio })), INVALID, `${type}, ${String(ratio)}`);
    // 0.3 is the floor itself, and 0.49 and 0.4 are a plain chart a little soft (CD-165 T10): no warning.
    for (const ratio of [0.3, 0.4, 0.49, 0.5, 1, 2, "2", 0, "", null, undefined]) assert.deepEqual(describe(one(type, { devicePixelRatio: ratio })), plain, `${type}, ${String(ratio)}`);
  }
});

test("a scale hook function is refused: it can move the axis after the config was read (ruling 2)", () => {
  for (const type of ["bar", "line"]) {
    for (const hook of ["afterDataLimits", "beforeFit", "afterBuildTicks", "beforeUpdate"]) {
      assert.deepEqual(describe(one(type, { scales: { y: { [hook]: () => {} } } })), INVALID, `${type}, ${hook}`);
    }
    assert.deepEqual(describe(one(type, { scales: { y: { afterDataLimits: undefined, beforeFit: null } } })), describe(one(type)), `${type}, hooks that are not functions`);
  }
});

test("a tick count over 1000 is described with no warning (CD-166; oversized in CD-164-3), one that cannot be read is refused, and a tick count Chart.js draws in milliseconds has no warning (RR18)", () => {
  for (const type of ["bar", "line"]) {
    overTheLimit(one(type, { scales: { y: { ticks: { count: 1001 } } } }), one(type, { scales: { y: { ticks: { count: 1000 } } } }), "the marks on the y-axis", `${type}, 1001`);
    overTheLimit(one(type, { scales: { y: { ticks: { count: 1e6 } } } }), one(type, { scales: { y: { ticks: { count: 1000 } } } }), "the marks on the y-axis", `${type}, 1e6`);
    assert.deepEqual(describe(one(type, { scales: { y: { ticks: { count: () => 5 } } } })), INVALID, type);
    assert.deepEqual(describe(one(type, { scales: { y: { ticks: { count: 1000 } } } })), describe(one(type)), type);
  }
});

test("a tick callback or format is refused only beside a min or max, because only then do the words state the axis's ends (ruling 2)", () => {
  const callback = (value) => String(value * 2);
  for (const type of ["bar", "line"]) {
    assert.deepEqual(describe(one(type, { scales: { y: { min: 0, max: 100, ticks: { callback } } } })), INVALID, `${type}, both ends`);
    assert.deepEqual(describe(one(type, { scales: { y: { max: 100, ticks: { callback } } } })), INVALID, `${type}, one end`);
    assert.deepEqual(describe(one(type, { scales: { y: { min: 0, ticks: { format: { style: "percent" } } } } })), INVALID, `${type}, a format`);
    assert.deepEqual(describe(one(type, { scales: { y: { ticks: { callback } } } })), describe(one(type)), `${type}, no end set`);
    // CD-121: a callback on the category axis is refused, end or no end (owner ruling 4, register 407; CD-120a A12).
    assert.deepEqual(describe(one(type, { scales: { y: { min: 0, max: 100 }, x: { ticks: { callback } } } })), INVALID, `${type}, a callback on the category axis`);
    assert.deepEqual(describe(one(type, { scales: { x: { ticks: { callback } } } })), INVALID, `${type}, a category-axis callback alone`);
    assert.equal(describe(one(type, { scales: { xNames: { axis: "x", ticks: { callback } } } })).supported, false, `${type}, a category-axis callback on a scale named otherwise`);
    assert.deepEqual(describe(one(type, { indexAxis: "y", scales: { x: { ticks: { callback } } } })).supported, true, `${type}, horizontal: x is the value axis`);
    assert.deepEqual(describe(one(type, { indexAxis: "y", scales: { y: { ticks: { callback } } } })), INVALID, `${type}, horizontal: y is the category axis`);
  }
  assert.match(describe(one("bar", { scales: { y: { min: 0, max: 100 } } })).detailed, /the y-axis runs from 0 to 100/);
});

// ---------------------------------------------------------------------
// a series drawn with nothing, or below a floor (rulings 1 and 4; F10)
// ---------------------------------------------------------------------

test("a bar series drawn with nothing is described, with a warning that the picture does not show it (F10; register 492)", () => {
  const unseen = {
    "a clear fill": { backgroundColor: CLEAR },
    "the word transparent": { backgroundColor: "transparent" },
    "a fill at 0.04": { backgroundColor: "rgba(0,0,200,0.04)" },
    "a clear fill and a clear border": { backgroundColor: CLEAR, borderWidth: 3, borderColor: CLEAR },
    "a thickness of 0": { barThickness: 0 },
    "a largest thickness of 0": { maxBarThickness: 0 },
    "a bar percentage of 0": { barPercentage: 0 },
    "a category percentage of 0": { categoryPercentage: 0 },
  };
  const plain = describe(two("bar"));
  for (const [name, extraB] of Object.entries(unseen)) describedWith(two("bar", extraB), plain, ["series-not-seen:1"], name);
  // One hidden bar does not hide the series: the other two are plain.
  describedWith(two("bar", { backgroundColor: ["red", CLEAR, "blue"] }), plain, ["marks-not-seen:1"], "one bar of three clear");
  describedWith(two("bar", {}, { elements: { bar: { backgroundColor: CLEAR } } }, { backgroundColor: undefined }), plain, ["series-not-seen:0"], "options.elements.bar");
  // A thickness from a function cannot be read: described with no warning (CD-164-2, register 494; barsOverlap used to refuse it, CD-120a A10).
  assert.deepEqual(describe(two("bar", { barThickness: () => 10 })), plain, "a thickness from a function");
});

test("a bar series at the floors is described", () => {
  const plain = describe(two("bar"));
  const seen = {
    "a fill at 0.05": { backgroundColor: "rgba(0,0,200,0.05)" },
    "a clear fill and a border of one pixel": { backgroundColor: CLEAR, borderWidth: 1 },
    // CD-166 (ruling 498-1; CD-165 T5): a width is absent only at 0, so a border or a bar a little under a pixel is drawn, thin (it was "not drawn" under 1).
    "a clear fill and a border of half a pixel": { backgroundColor: CLEAR, borderWidth: 0.5 },
    "a thickness of half a pixel": { barThickness: 0.5 },
    "a thickness of 0.9": { barThickness: 0.9 },
    "a thickness of one pixel": { barThickness: 1 },
    "a flex thickness": { barThickness: "flex" },
    "a fill for each bar": { backgroundColor: ["red", "green", "blue"] },
  };
  for (const [name, extraB] of Object.entries(seen)) assert.deepEqual(describe(two("bar", extraB)), plain, name);
});

test("a line series drawn with nothing is described, with a warning that the picture does not show it (F10; register 492)", () => {
  const unseen = {
    "no line and no points": { showLine: false, pointRadius: 0 },
    "a clear line and no points": { borderColor: CLEAR, pointRadius: 0 },
    "a line of width 0 and no points": { borderWidth: 0, pointRadius: 0 },
    "a line at 0.04 and no points": { borderColor: "rgba(0,0,0,0.04)", pointRadius: 0 },
    "every colour clear": { borderColor: CLEAR, backgroundColor: CLEAR, pointBorderColor: CLEAR, pointBackgroundColor: CLEAR },
    "no line and points of half a pixel": { showLine: false, pointRadius: 0.5 },
    "no line and pointStyle false": { showLine: false, pointStyle: false },
    "no line and a clear point with no border": { showLine: false, pointBackgroundColor: CLEAR, pointBorderWidth: 0 },
  };
  const plain = describe(two("line"));
  for (const [name, extraB] of Object.entries(unseen)) describedWith(two("line", extraB), plain, ["series-not-seen:1"], name);
  // One hidden point does not hide the series.
  describedWith(two("line", { showLine: false, pointRadius: [3, 0, 3] }), plain, ["marks-not-seen:1"], "no line and one point of three with no radius");
  describedWith(two("line", {}, { datasets: { line: { showLine: false } }, elements: { point: { radius: 0 } } }), plain, ["series-not-seen:0", "series-not-seen:1"], "options");
  // A radius from a function cannot be read: nothing is known about the picture, so there is no warning.
  assert.deepEqual(describe(two("line", { showLine: false, pointRadius: () => 3 })), plain, "no line and a radius from a function");
  // One value has no line to draw, so its point is all there is.
  const single = (extra) => ({ type: "line", data: { labels: ["Mon"], datasets: [{ label: "Sales", data: [3], ...extra }] } });
  describedWith(single({ pointRadius: 0 }), describe(single({})), ["series-not-seen:0"], "one value and no point");
  assert.equal(describe(single({})).supported, true);
});

test("a line series with its line or its points in the picture is described", () => {
  const plain = describe(two("line"));
  const seen = {
    "points off alone": { pointRadius: 0 },
    "the line off alone": { showLine: false },
    "no line and points of one pixel": { showLine: false, pointRadius: 1 },
    "a line of one pixel and no points": { borderWidth: 1, pointRadius: 0 },
    "a line at 0.05 and no points": { borderColor: "rgba(0,0,200,0.05)", pointRadius: 0 },
    // CD-166 (ruling 498-1; CD-165 T5): a line is absent only at a width of 0, so one a little under a pixel is drawn, thin.
    "a line of half a pixel and no points": { borderWidth: 0.5, pointRadius: 0 },
    "a line of 0.99 and no points": { borderWidth: 0.99, pointRadius: 0 },
    // CD-166 (CD-165 T8(a)): a filled area at or over the opacity floor shows the series, whatever its line and points do.
    "a clear line, no points and an area at 0.5": { borderColor: CLEAR, pointRadius: 0, fill: true, backgroundColor: "rgba(0,0,200,0.5)" },
    "no line, no points and an area at 0.05": { showLine: false, pointRadius: 0, fill: "origin", backgroundColor: "rgba(0,0,200,0.05)" },
    "no line and a clear point with a border": { showLine: false, pointBackgroundColor: CLEAR, pointBorderWidth: 1 },
  };
  for (const [name, extraB] of Object.entries(seen)) assert.deepEqual(describe(two("line", extraB)), plain, name);
});

test("a series left in Chart.js's own 10 per cent black shows, pale as it is, and carries no warning", () => {
  // The colours plugin gives every series a palette colour unless it is off or a colour is set somewhere it looks.
  const plain = (type, extraB, options) => ({ type, data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5] }, { label: "B", data: [3, 4, 3.5], ...extraB }] }, ...(options ? { options } : {}) });
  for (const type of ["bar", "line"]) {
    assert.equal(describe(plain(type, {})).supported, true, `${type}, the palette`);
    const palette = describe(plain(type, {}));
    assert.equal(describe(plain(type, {}, { plugins: { colors: { enabled: false } } })).warnings?.some((w) => w.kind === "series-not-seen") ?? false, false, `${type}, the plugin off`);
    assert.equal(describe(plain(type, {}, { plugins: false })).warnings?.some((w) => w.kind === "series-not-seen") ?? false, false, `${type}, every plugin off`);
    assert.equal(describe(plain(type, { backgroundColor: "rgb(0,0,200)", borderColor: "rgb(0,0,200)" })).warnings?.some((w) => w.kind === "series-not-seen") ?? false, false, `${type}, a colour on B alone`);
    // Under 0.05 a mark is not seen.
    const faint = { backgroundColor: "rgba(0,0,0,0.04)", borderColor: "rgba(0,0,0,0.04)" };
    describedWith(plain(type, faint), palette, ["series-not-seen:1"], `${type}, B at 0.04`);
  }
});

test("a colour set where the colours plugin does not look is painted over by the palette, so the series is drawn (CD-116m)", () => {
  const plain = { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5] }, { label: "B", data: [3, 4, 3.5] }] } };
  const painted = { ...plain, options: { datasets: { bar: { backgroundColor: CLEAR } } } };
  assert.deepEqual(describe(painted), describe(plain));
});

// ---------------------------------------------------------------------
// bars drawn on top of each other (ruling 4; F11)
// ---------------------------------------------------------------------

test("a bar series behind another that is at least as wide is described, with a warning that names both (F11; register 492)", () => {
  const ungrouped = { datasets: { bar: { grouped: false } } };
  const plain = describe(two("bar"));
  // B's bars (3, 4, 3.5) are taller than A's (1, 2, 1.5), so B shows above A: "behind", not "in the same place".
  describedWith(two("bar", {}, ungrouped), plain, ["bars-behind:1"], "the same width");
  describedWith(two("bar", {}, { grouped: false }), plain, ["bars-behind:1"], "options.grouped");
  describedWith(two("bar", { barPercentage: 0.5 }, ungrouped), plain, ["bars-behind:1"], "the one behind is narrower");
  // A is behind B here and its bars are never taller, at the same place and width: no part of A shows. A top fill at or over COVER_OPACITY
  // used to be refused by seriesUnderAnother (CD-122a B2, B3); since CD-164-2 (register 494) it is described, and told once, as the same place.
  // CD-166 (ruling 498-1; CD-165 T9): "hides ... behind" only where every front bar is solid. Half opaque in front, the bars behind show through (purple),
  // so there is no warning: not "bars-behind" either, which is for bars that are TALLER than the ones in front.
  const half = "rgba(0,0,200,0.5)";
  const frontHalf = describe(two("bar", { order: 0, backgroundColor: half, borderColor: half }, ungrouped, { order: 1 }));
  assert.equal(frontHalf.supported, true, "B drawn on top by its order, the same width, half opaque: described");
  assert.equal(frontHalf.warnings, undefined, "half opaque in front: no warning");
  assert.deepEqual(frontHalf.dataOnly, undefined);
  assert.deepEqual({ short: frontHalf.short, shortHTML: frontHalf.shortHTML, detailed: frontHalf.detailed }, dataWordsOf(plain), "half opaque in front: its data words are the plain chart's");
  describedWith(two("bar", { order: 0 }, ungrouped, { order: 1 }), plain, ["series-same-place:0"], "B drawn on top and opaque: told once, as the same place");
  describedWith(two("bar", { grouped: false }), plain, ["bars-behind:1"], "B alone not grouped: A takes the whole category");
  describedWith(two("bar", {}, undefined, { grouped: false }), plain, ["bars-behind:1"], "A alone not grouped");
  describedWith(two("bar", { barThickness: 10 }, ungrouped, { barThickness: 20 }), plain, ["bars-behind:1"], "in pixels");
  // One in pixels and one in shares cannot be compared: nothing is known about the picture, so there is no warning.
  assert.deepEqual(describe(two("bar", { barThickness: 10 }, ungrouped)), plain, "one in pixels and one in shares cannot be compared");
  const behind = describe(two("bar", {}, ungrouped));
  assert.equal(behind.warnings[0].sentence, 'The picture draws the bars of "B" behind the bars of "A".');
});

test("a bar series behind a narrower one shows at its sides, and is described", () => {
  const ungrouped = { datasets: { bar: { grouped: false } } };
  const plain = describe(two("bar"));
  assert.deepEqual(describe(two("bar", {}, ungrouped, { barPercentage: 0.5 })), plain, "the one on top is narrower");
  assert.deepEqual(describe(two("bar", { barThickness: 20 }, ungrouped, { barThickness: 10 })), plain, "in pixels");
  assert.deepEqual(describe(two("bar", {}, { datasets: { bar: { grouped: true } } })), plain, "grouped");
  // A line and a bar are different marks, and one bar series has nothing behind it.
  assert.equal(describe(two("bar", { type: "line" }, ungrouped)).supported, true);
  assert.equal(describe(one("bar", ungrouped)).supported, true);
});

// ---------------------------------------------------------------------
// a series label that is a list (CD-115r RR21)
// ---------------------------------------------------------------------

test("a series label that is a list is refused for a bar or line: Chart.js draws it on two lines of the legend (RR21)", () => {
  for (const type of ["bar", "line"]) assert.deepEqual(describe(one(type, undefined, { label: ["a", "b"] })), INVALID, type);
  assert.equal(describe(one("pie", undefined, { label: ["a", "b"] })).supported, true, "a pie's words never use the dataset's label");
});

// ---------------------------------------------------------------------
// pie (rulings 1, 6 and 7, and the places readOption reads)
// ---------------------------------------------------------------------

test("a pie whose values are all zero is refused: Chart.js draws no segment (ruling 6)", () => {
  assert.deepEqual(describe(one("pie", undefined, {}, [0, 0, 0])), INVALID);
  assert.deepEqual(describe(one("pie", undefined, {}, [0, -0, 0])), INVALID);
  assert.equal(describe(one("pie", undefined, {}, [0, 0, 1])).supported, true);
});

test("a pie of one colour is described, with one same-colour warning for the group (ruling 7; register 492; CD-164-2, register 494)", () => {
  const flat = {
    "one fill, border 0": { backgroundColor: "rgb(200,0,0)", borderWidth: 0 },
    "one fill, a border of that colour": { backgroundColor: "rgb(200,0,0)", borderColor: "RGB(200, 0, 0)" },
    "one fill in a list, border 0": { backgroundColor: ["red", "red", "red"], borderWidth: 0 },
    "one fill, a border of half a pixel": { backgroundColor: "rgb(200,0,0)", borderWidth: 0.5 },
    "one fill, Chart.js's own white border": { backgroundColor: "rgb(200,0,0)" },
  };
  const plain = describe(one("pie"));
  const EVERY = "The picture draws every segment in the same colour.";
  // Every segment in one colour is said once, as that, and not pair by pair.
  for (const [name, extra] of Object.entries(flat)) {
    describedWith(one("pie", undefined, extra), plain, ["same-colour:0"], name);
    assert.equal(describe(one("pie", undefined, extra)).warnings[0].sentence, EVERY, `${name}: one sentence`);
  }
  describedWith(one("pie", { elements: { arc: { backgroundColor: "rgb(200,0,0)", borderWidth: 0 } } }), plain, ["same-colour:0"], "options.elements.arc");
  // Two of three in one colour: one sentence naming the two.
  describedWith(one("pie", undefined, { backgroundColor: ["red", "red", "blue"], borderWidth: 0 }), plain, ["same-colour:0"], "two fills, border 0");
  assert.equal(describe(one("pie", undefined, { backgroundColor: ["red", "red", "blue"], borderWidth: 0 })).warnings[0].sentence, 'The picture draws "Mon" and "Tue" in the same colour.');
  // The palette gives each segment its own colour: nothing to tell.
  assert.deepEqual(describe(one("pie", undefined, { borderWidth: 0 })), plain, "the palette, border 0");
  // One segment has nothing to be told apart from.
  assert.equal(describe({ type: "pie", data: { labels: ["Mon"], datasets: [{ data: [3], backgroundColor: "red", borderWidth: 0 }] } }).warnings, undefined);
});

test("a pie segment drawn with nothing is described, with a warning for each such segment (ruling 1; register 492)", () => {
  const plain = describe(one("pie"));
  describedWith(one("pie", undefined, { backgroundColor: CLEAR, borderWidth: 0 }), plain, ["segment-not-seen:0", "segment-not-seen:1", "segment-not-seen:2"], "every segment clear");
  describedWith(one("pie", undefined, { backgroundColor: ["red", CLEAR, "blue"], borderWidth: 0 }), plain, ["segment-not-seen:1"], "one segment clear");
  describedWith(one("pie", undefined, { backgroundColor: ["rgba(200,0,0,0.04)", "rgba(0,200,0,0.04)", "rgba(0,0,200,0.04)"], borderWidth: 0 }), plain, ["segment-not-seen:0", "segment-not-seen:1", "segment-not-seen:2"], "every segment at 0.04");
  describedWith(one("pie", undefined, { backgroundColor: ["red", "green", CLEAR], borderColor: CLEAR }), plain, ["segment-not-seen:2"], "the last segment clear");
  // CD-118: the doughnut draft's option rules run before this one for every pie, and refuse a border width from a function first.
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: ["red", "green", "blue"], borderWidth: () => 2 })), { supported: false, reason: "unsupported-pie-option" });
  // CD-121: a segment with a clear fill and a visible border is an outline: described, with the warning (owner ruling 1, register 405).
  describedWith(one("pie", undefined, { backgroundColor: ["red", CLEAR, "blue"], borderColor: "black" }), plain, ["segment-not-seen:1"], "a clear segment with a border");
  const ring = describe(one("doughnut", undefined, { backgroundColor: ["red", CLEAR, "blue"], borderColor: "black" }));
  assert.deepEqual(told(ring), ["segment-not-seen:1"], "a doughnut too");
});

test("a pie's cutout or circumference is read from every place Chart.js reads it", () => {
  // CD-118: with the doughnut draft ported, a pie whose cutout draws a ring is described as the doughnut it draws, not refused.
  const ring = describe(one("pie", { cutout: "50%" }));
  assert.match(ring.short, /^A doughnut chart/);
  const part = { supported: false, reason: "partial-circle" };
  assert.deepEqual(describe(one("pie", { datasets: { pie: { cutout: "50%" } } })), ring);
  assert.deepEqual(describe(one("pie", undefined, { datasets: { pie: { cutout: "50%" } } })), ring);
  assert.deepEqual(describe(one("pie", { datasets: { pie: { circumference: 180 } } })), part);
  assert.deepEqual(describe(one("pie", undefined, { datasets: { pie: { circumference: 180 } } })), part);
  // The nearer place wins, as in Chart.js.
  assert.deepEqual(describe(one("pie", { cutout: "50%" }, { cutout: 0 })), describe(one("pie")));
  assert.deepEqual(describe(one("pie", { cutout: "50%" }, { datasets: { pie: { cutout: 0 } } })), describe(one("pie")));
});

test("an empty pie is the empty pie it was", () => {
  const empty = { type: "pie", data: { labels: [], datasets: [{ data: [] }] } };
  assert.equal(describe(empty).supported, true);
});

// ---------------------------------------------------------------------
// ordinary charts
// ---------------------------------------------------------------------

test("ordinary bar, line and pie charts read as they did", () => {
  assert.equal(
    describe({
      type: "bar",
      data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], backgroundColor: "rgba(54, 162, 235, 0.5)", borderColor: "rgb(54, 162, 235)", borderWidth: 1 }] },
      options: { responsive: true, plugins: { title: { display: true, text: "Takings" }, legend: { position: "right" } }, scales: { y: { beginAtZero: true, title: { display: true, text: "Revenue" } } } },
    }).short,
    'A bar chart titled "Takings" showing "Revenue" for three days. Values range from 3 to 5 with an average of 4.',
  );
  assert.equal(
    describe({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], borderColor: "rgb(75, 192, 192)", tension: 0.3, fill: false }] } }).short,
    'A line chart showing "Sales" over three days. The "Sales" series rises to a peak at "Tue", then falls, with values between 3 and 5.',
  );
  assert.equal(describe({ type: "pie", data: { labels: DAYS.slice(), datasets: [{ data: [3, 5, 4], backgroundColor: ["#ff6384", "#36a2eb", "#ffce56"], borderWidth: 1 }] } }).supported, true);
});
