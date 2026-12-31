// A bar, line or combined chart with one value axis on the left and one on the right is described as the same chart with one untitled
// value axis, less the sentences that compare the series, with a paragraph that says which series is read against which axis.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const NAMES = ["Jan", "Feb", "Mar", "Apr", "May"];
const RAIN = [12, 19, 3, 5, 2];
const SALES = [200, 150, 320, 280, 400];
const SNOW = [7, 8, 6, 9, 11];
const STAFF = [40, 30, 20, 25, 35];
const HUES = ["#005c84", "#8a1c1c", "#2e7d32", "#6a1b9a", "#8d6e63"];
const REFUSED = { supported: false, reason: "multiple-value-axes" };
const SENTENCE = '"Rain" is read against the left-hand axis and "Sales" against the right-hand axis.';
const HIGHEST = 'The "Sales" series shows the highest overall values.';

const set = ([label, data, yAxisID, extra], i) => ({ label, data: data.slice(), backgroundColor: HUES[i], borderColor: HUES[i], ...(yAxisID ? { yAxisID } : {}), ...extra });
const PAIR = [["Rain", RAIN, "y"], ["Sales", SALES, "y1"]];
const sides = (y, y1) => ({ y: { position: "left", ...y }, y1: { position: "right", ...y1 } });
const titled = (text, more) => ({ title: { display: true, text, ...more } });

function chart({ type = "line", sets = PAIR, scales = sides(), options = {}, labels = NAMES } = {}) {
  return { type, data: { labels: labels.slice(), datasets: sets.map(set) }, options: { ...options, scales } };
}

/** The same chart with every series on one untitled value axis. */
function twinOf(config) {
  const twin = JSON.parse(JSON.stringify(config));
  for (const ds of twin.data.datasets) delete ds.yAxisID;
  twin.options.scales = twin.options.scales && twin.options.scales.x ? { x: twin.options.scales.x } : {};
  return twin;
}

const words = (html) => html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"');
const described = (config) => {
  const got = describe(config);
  assert.equal(got.supported, true, got.reason);
  return got;
};
/** The paragraph that follows the one about the x-axis. */
const paragraphAfterAxis = (got) => {
  const found = got.detailed.match(/on the x-axis\.<\/p>\n<p>([^\n]*)<\/p>/);
  assert.ok(found, "no paragraph after the axis sentence");
  return words(found[1]);
};

/** The description is the twin's, whole, less its comparing sentences and with the one paragraph added. */
function assertTwin(config, sentence = SENTENCE) {
  const got = described(config);
  const twin = described(twinOf(config));
  assert.equal(paragraphAfterAxis(got), sentence);
  const comparing = /<li>(<strong>)?[^\n]*(highest overall values|the same average|same values? )[^\n]*<\/li>\n/g;
  assert.match(twin.detailed, comparing);
  assert.equal(got.detailed.replace(/(on the x-axis\.<\/p>)\n<p>[^\n]*<\/p>/, "$1"), twin.detailed.replace(comparing, ""));
  assert.equal(`${got.short} ${HIGHEST}`, twin.short);
  return got;
}

test("a line chart with two value axes is the twin with the sentence added and the comparison gone", () => {
  const got = assertTwin(chart());
  assert.equal(got.short, "A line chart over five months.");
  assert.doesNotMatch(got.detailed, /<li><strong>/);
});

test("a bar chart with two value axes is the twin with the sentence added and the comparison gone", () => {
  assertTwin(chart({ type: "bar" }));
});

test("a combined chart with two value axes is the twin with the sentence added and the comparison gone", () => {
  const got = assertTwin(chart({ type: "bar", sets: [PAIR[0], ["Sales", SALES, "y1", { type: "line" }]] }));
  assert.equal(got.short, "A combined chart with one bar series and one line series over five shared months.");
});

test("several series on the left", () => {
  const sets = [PAIR[0], ["Snow", SNOW, "y"], PAIR[1]];
  assertTwin(chart({ sets }), '"Rain" and "Snow" are read against the left-hand axis, and "Sales" against the right-hand axis.');
});

test("several series on the right, and two on each side", () => {
  const three = [PAIR[0], PAIR[1], ["Snow", SNOW, "y1"]];
  assert.equal(paragraphAfterAxis(described(chart({ sets: three }))), '"Rain" is read against the left-hand axis and "Sales" and "Snow" against the right-hand axis.');
  const four = [PAIR[0], ["Snow", SNOW, "y"], PAIR[1], ["Staff", STAFF, "y1"]];
  assert.equal(paragraphAfterAxis(described(chart({ sets: four }))), '"Rain" and "Snow" are read against the left-hand axis, and "Sales" and "Staff" against the right-hand axis.');
  const threeLeft = [PAIR[0], ["Snow", SNOW, "y"], ["Staff", STAFF, "y"], PAIR[1]];
  assert.equal(paragraphAfterAxis(described(chart({ sets: threeLeft }))), '"Rain", "Snow" and "Staff" are read against the left-hand axis, and "Sales" against the right-hand axis.');
});

test("the left-hand side is told first, whichever series is on it", () => {
  assert.equal(
    paragraphAfterAxis(described(chart({ scales: { y: { position: "right" }, y1: { position: "left" } } }))),
    '"Sales" is read against the left-hand axis and "Rain" against the right-hand axis.',
  );
});

test("an axis title is said for the axis that has one, and nowhere else", () => {
  const both = described(chart({ scales: sides(titled("Rainfall (mm)"), titled("Sales (pounds)")) }));
  assert.equal(paragraphAfterAxis(both), '"Rain" is read against the left-hand axis, titled "Rainfall (mm)", and "Sales" against the right-hand axis, titled "Sales (pounds)".');
  assert.equal(both.detailed.split("Rainfall (mm)").length, 2);
  assert.doesNotMatch(both.short, /Rainfall|pounds/);
  const left = described(chart({ scales: sides(titled("Rainfall (mm)")) }));
  assert.equal(paragraphAfterAxis(left), '"Rain" is read against the left-hand axis, titled "Rainfall (mm)", and "Sales" against the right-hand axis.');
  const right = described(chart({ scales: sides({}, titled("Sales (pounds)")) }));
  assert.equal(paragraphAfterAxis(right), '"Rain" is read against the left-hand axis and "Sales" against the right-hand axis, titled "Sales (pounds)".');
});

test("a title that is not one line of displayed text is not said", () => {
  for (const title of [{ title: { display: 1, text: "Rainfall" } }, titled(["Rainfall", "(mm)"]), titled("Rainfall\n(mm)"), { title: { text: "Rainfall" } }, titled("  "), titled("Rainfall", { color: "rgba(0,0,0,0)" })]) {
    assert.equal(paragraphAfterAxis(described(chart({ scales: sides(title) }))), SENTENCE, JSON.stringify(title));
  }
});

test("an unset position is the left, and a dataset with no axis id is on y", () => {
  assert.equal(paragraphAfterAxis(described(chart({ scales: { y: {}, y1: { position: "right" } } }))), SENTENCE);
  assert.equal(paragraphAfterAxis(described(chart({ sets: [["Rain", RAIN, undefined], PAIR[1]] }))), SENTENCE);
});

test("what changes nothing in the picture is allowed", () => {
  const scales = sides({ beginAtZero: true, type: "linear", axis: "y", reverse: false, stacked: false }, { display: true, grid: { drawOnChartArea: false } });
  assert.equal(paragraphAfterAxis(described(chart({ scales }))), SENTENCE);
});

test("the sentences that compare two series are gone, and the ones about counts stay", () => {
  const equal = described(chart({ sets: [["Rain", RAIN, "y"], ["Sales", RAIN, "y1"]] }));
  assert.doesNotMatch(equal.detailed, /same average|same value|highest overall/);
  const shorter = described(chart({ sets: [["Rain", RAIN.slice(0, 3), "y"], PAIR[1]] }));
  assert.equal(shorter.short, "A line chart over five months. The chart's series have different numbers of values.");
});

test("equal values on two axes are not called hidden", () => {
  const sets = [["Rain", RAIN, "y", { grouped: false }], ["Sales", RAIN, "y1", { grouped: false }]];
  const got = described(chart({ type: "bar", sets }));
  assert.deepEqual(got.warnings.map((w) => w.kind), ["bars-behind"]);
  assert.deepEqual(described(twinOf(chart({ type: "bar", sets }))).warnings.map((w) => w.kind), ["series-same-place"]);
});

test("a line is not called covered by a fill on the other axis", () => {
  const sets = [["Rain", [9, 9, 9], "y", { fill: "start" }], ["Sales", [1, 1, 1], "y1", { fill: false }]];
  const config = chart({ sets, labels: NAMES.slice(0, 3) });
  assert.equal((described(config).warnings || []).length, 0);
  assert.ok(described(twinOf(config)).warnings.length > 0);
});

const refused = (name, how) => test(`refused: ${name}`, () => assert.deepEqual(describe(chart(how)), REFUSED));

refused("both scales on the left", { scales: { y: {}, y1: { position: "left" } } });
refused("a scale on the top", { scales: sides({ position: "top" }) });
refused("a third scale no series uses", { scales: { ...sides(), y2: { position: "right" } } });

test("a chart with one value axis gets no sentence about two", () => {
  const got = described(chart({ sets: [["Rain", RAIN], ["Sales", SALES]], scales: { y: {} } }));
  assert.doesNotMatch(got.detailed, /read against/);
  assert.ok(got.short.endsWith(HIGHEST));
});

refused("a horizontal chart with two index scales", { type: "bar", options: { indexAxis: "y" } });
refused("five series", { sets: [...PAIR, ["Snow", SNOW, "y"], ["Staff", STAFF, "y1"], ["Wind", SNOW, "y1"]] });
refused("an extra scale no series uses", { sets: [["Rain", RAIN], ["Sales", SALES]] });
refused("three axis ids", { sets: [...PAIR, ["Snow", SNOW, "y2"]], scales: { ...sides(), y2: { position: "right" } } });
refused("a scale the options do not write", { scales: { y1: { position: "right" } } });
for (const setting of [{ min: 0 }, { max: 500 }, { suggestedMin: 0 }, { suggestedMax: 500 }, { reverse: true }, { display: false }, { stack: "s" }, { stackWeight: 2 }, { axis: "x" }, { type: "logarithmic" }]) {
  refused(`a value scale with ${JSON.stringify(setting)}`, { scales: sides(setting) });
}
refused("options.scale sets a value setting", { options: { scale: { min: 1 } } });
refused("options.scale moves an unset scale", { scales: { y: {}, y1: { position: "right" } }, options: { scale: { position: "right" } } });
refused("an id Chart.js takes for an x axis", { sets: [["Rain", RAIN, "xa"], ["Sales", SALES, "b"]], scales: { xa: {}, b: { position: "right" } } });
refused("a series with no name", { sets: [PAIR[0], [undefined, SALES, "y1"]] });
refused("a series with a blank name", { sets: [PAIR[0], ["  ", SALES, "y1"]] });
refused("two names alike", { sets: [PAIR[0], ["Rain ", SALES, "y1"]] });
refused("a name that is not text", { sets: [PAIR[0], [2024, SALES, "y1"]] });
refused("a series of another type", { type: "bar", sets: [PAIR[0], ["Sales", SALES, "y1", { type: "radar" }]] });
refused("a reversed category axis", { scales: { x: { reverse: true }, ...sides() } });
refused("a window on the category axis", { scales: { x: { min: "Feb" }, ...sides() } });
refused("a series on a category axis of its own", { sets: [["Rain", RAIN, "y", { xAxisID: "x2" }], PAIR[1]] });
refused("a horizontal chart", { type: "bar", options: { indexAxis: "y" }, sets: [["Rain", RAIN], ["Sales", SALES, undefined, { xAxisID: "x1" }]], scales: { x: {}, x1: { position: "top" } } });
refused("a chart something else would refuse", { type: "bar", sets: [["Rain", RAIN, "y", { minBarLength: 50 }], PAIR[1]] });
refused("an axis title laid off the canvas", { scales: sides(titled("Rain", { padding: -100 })) });

test("a stacked chart with two value axes is refused as stacked", () => {
  const scales = { x: { stacked: true }, ...sides({ stacked: true }, { stacked: true }) };
  assert.deepEqual(describe(chart({ type: "bar", scales })), { supported: false, reason: "stacked" });
});

test("a scatter chart with two value axes is refused", () => {
  const sets = [["Rain", [{ x: 1, y: 2 }], "y"], ["Sales", [{ x: 2, y: 30 }], "y1"]];
  assert.deepEqual(describe(chart({ type: "scatter", sets })), REFUSED);
});

// The drawn call checks each side's quoted title as it checks a single value axis's, and names it by its side.

const drawnFile = require("../src/chartjs-drawn.js");

/** A two-axis chart with both titles, its model and the claims a warning is written from. */
function titledPair(left = titled("Rain (mm)"), right = titled("Sales"), more = {}) {
  const config = chart({ scales: sides(left, right), ...more });
  const model = lib.chartjs.toModel(config);
  const claims = { family: "cartesian", model, title: null, domainTitle: null, valueTitle: null };
  return { config, model, claims };
}
const sentenceFor = (title, claims) => lib.chartjs.warningSentence({ kind: "title-not-seen", title }, claims);

test("an unseen left-hand axis title is named by its side", () => {
  assert.equal(sentenceFor("y", titledPair().claims), 'The picture does not show the left-hand axis title "Rain (mm)" clearly.');
});

test("an unseen right-hand axis title is named by its side", () => {
  assert.equal(sentenceFor("y1", titledPair().claims), 'The picture does not show the right-hand axis title "Sales" clearly.');
});

test("the side follows the position, not the scale id", () => {
  const { claims } = titledPair({ position: "right", ...titled("Rain (mm)") }, { position: "left", ...titled("Sales") });
  assert.equal(sentenceFor("y", claims), 'The picture does not show the right-hand axis title "Rain (mm)" clearly.');
  assert.equal(sentenceFor("y1", claims), 'The picture does not show the left-hand axis title "Sales" clearly.');
});

test("a single value axis keeps its own words", () => {
  const model = lib.chartjs.toModel(chart({ sets: [["Rain", RAIN]], scales: { y: titled("Rain (mm)") } }));
  const claims = { family: "cartesian", model, title: null, domainTitle: null, valueTitle: model.valueAxis.title };
  assert.equal(sentenceFor("y", claims), 'The picture does not show the y-axis title "Rain (mm)" clearly.');
});

test("the pixel check's side keys name each side's own scale", () => {
  const { claims } = titledPair({ position: "right", ...titled("Rain (mm)") }, { position: "left", ...titled("Sales") });
  assert.equal(drawnFile.titleIdOf(claims, "leftTitle"), "y1");
  assert.equal(drawnFile.titleIdOf(claims, "rightTitle"), "y");
});

test("a quoted title is laid off the canvas by its own padding or the layout's, on either side", () => {
  const off = (left, right, more) => {
    const { config, model } = titledPair(left, right, more);
    return lib.chartjs.sidesWithTitleLaidOff(model, config);
  };
  const moved = (text) => titled(text, { padding: { top: -40 } });
  assert.deepEqual(off(), []);
  assert.deepEqual(off(undefined, moved("Sales")), ["right"]);
  assert.deepEqual(off(moved("Rain (mm)"), undefined), ["left"]);
  assert.deepEqual(off(undefined, undefined, { options: { layout: { padding: { right: -40 } } } }), ["right"]);
  assert.deepEqual(off(undefined, undefined, { options: { layout: { padding: { left: -40 } } } }), ["left"]);
});

test("a side with no quoted title is never said to be laid off", () => {
  // A title of two lines is drawn and is not quoted.
  const { config, model } = titledPair(titled("Rain (mm)"), titled(["Sales", "(pounds)"]), { options: { layout: { padding: { right: -40 } } } });
  assert.deepEqual(lib.chartjs.sidesWithTitleLaidOff(model, config), []);
});

test("a left scale with no position of its own is asked as a left scale", () => {
  const config = chart({ sets: [["Rain", RAIN, "a"], ["Sales", SALES, "b"]], scales: { a: titled("Rain (mm)", { padding: { top: -40 } }), b: { position: "right" } } });
  assert.deepEqual(lib.chartjs.sidesWithTitleLaidOff(lib.chartjs.toModel(config), config), ["left"]);
});

test("the left-hand title's finding is put before the right-hand one's, and nothing else moves", () => {
  const { claims } = titledPair();
  const about = (title) => ({ kind: "title-not-seen", title });
  const other = { kind: "series-not-seen", series: 0 };
  const found = [about("y1"), other, about("y")];
  drawnFile.leftTitleFirst(found, claims);
  assert.deepEqual(found, [about("y"), about("y1"), other]);
  const inOrder = [about("y"), other, about("y1")];
  drawnFile.leftTitleFirst(inOrder, claims);
  assert.deepEqual(inOrder, [about("y"), other, about("y1")]);
});

test("floating bars on two value axes stay refused", () => {
  const london = [[2, 8], [3, 9], [5, 12], [8, 15], [11, 19]];
  const oslo = [[-4, 3], [-2, 5], [1, 9], [4, 13], [7, 16]];
  const config = chart({ type: "bar", sets: [["London", london, undefined], ["Oslo", oslo, "y1"]], scales: { y: {}, y1: { position: "right" } } });
  assert.deepEqual(describe(config), { supported: false, reason: "range-data" });
});
