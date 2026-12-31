// These tests pin how the Chart.js adapter describes a radar chart, and what it refuses.
// 1. Each entry in goldens/chartjs-radar.json holds a Chart.js config and the whole result describe() gave for it. A change to any
//    word, tag or refusal reason turns the matching test red.
// 2. Chart.js works a radar's scale out when it draws, so the words give a scale end only where the author set it, and never a ring
//    count. Each rule below was measured in Chart.js 4.5.1 in headless Chromium (CD-112r).
// 3. Mermaid's radar facts carry no `configForm`, so they take the present path; the radar goldens in goldens/radar.json pin that.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const { describe, REASONS } = lib.chartjs;

const goldens = JSON.parse(readFileSync(new URL("./goldens/chartjs-radar.json", import.meta.url), "utf8"));

for (const entry of goldens) {
  test(`chartjs radar golden: ${entry.id}`, () => {
    // describe() is given a fresh copy, so nothing it does to its input can reach the next run.
    assert.deepEqual(describe(JSON.parse(JSON.stringify(entry.config))), entry.expected);
  });
}

const LABELS = ["Eating", "Drinking", "Sleeping", "Designing", "Coding"];
const radar = (r, extra = {}) => ({
  type: "radar",
  data: { labels: [...LABELS], datasets: [{ label: "A", data: [65, 59, 90, 81, 56] }, { label: "B", data: [28, 48, 40, 19, 96] }] },
  options: { ...(r ? { scales: { r } } : {}), ...extra },
});

test("a radar is described, and a refusal for its type is gone", () => {
  const result = describe(radar());
  assert.equal(result.supported, true);
  assert.equal(result.short, "A radar chart with five axes and two series.");
  // The reason stays a public name, so callers that test for it keep working.
  assert.equal(REASONS.UNSUPPORTED_TYPE_RADAR, "unsupported-type-radar");
});

test("no scale end is named unless the author set it, and no ring count is ever given", () => {
  // Measured: auto drew 10 to 100, beginAtZero and suggestedMin 0 drew 0 to 100, suggestedMax 150 drew 0 to 160, ticks.count 6 drew six ticks.
  for (const r of [undefined, {}, { beginAtZero: true }, { suggestedMin: 0 }, { suggestedMax: 150 }, { ticks: { count: 6 } }, { ticks: { stepSize: 20 } }, { grid: { circular: true } }]) {
    const { detailed } = describe(radar(r));
    assert.doesNotMatch(detailed, /scale/i, JSON.stringify(r));
    assert.doesNotMatch(detailed, /\bring/i, JSON.stringify(r));
  }
  for (const entry of goldens.filter((g) => g.expected.supported)) {
    assert.doesNotMatch(entry.expected.detailed, /\brings?\b/i, entry.id);
  }
});

test("each end the author set is named where Chart.js draws it", () => {
  const scaleLine = (r) => /<p>(The scale[^<]*)<\/p>/.exec(describe(radar(r)).detailed)?.[1] ?? null;
  assert.equal(scaleLine({ min: 0, max: 100 }), "The scale runs from 0 at the centre to 100 at the outer edge.");
  assert.equal(scaleLine({ min: 0 }), "The scale has 0 at the centre.");
  assert.equal(scaleLine({ max: 100 }), "The scale has 100 at the outer edge.");
  // Measured: reversed, the maximum is at the centre and the minimum at the outer edge, set or not.
  assert.equal(scaleLine({ reverse: true }), "The scale is reversed, so higher values are drawn nearer the centre.");
  assert.equal(scaleLine({ reverse: true, min: 0, max: 100 }), "The scale is reversed, so higher values are drawn nearer the centre. It runs from 100 at the centre to 0 at the outer edge.");
  assert.equal(scaleLine({ reverse: true, max: 120 }), "The scale is reversed, so higher values are drawn nearer the centre. It has 120 at the centre.");
  assert.equal(scaleLine({ reverse: true, min: 0 }), "The scale is reversed, so higher values are drawn nearer the centre. It has 0 at the outer edge.");
  assert.equal(scaleLine({ reverse: false }), null);
});

test("the first axis is said to be at the top only when Chart.js draws it there", () => {
  const axesLine = (r) => /<p>(The axes, [^,]*,)/.exec(describe(radar(r)).detailed)[1];
  // Measured bearings of the first axis: 0 for no startAngle, 0, 360 and 720; 45, 90 and -90 turn it away from the top.
  for (const startAngle of [undefined, 0, 360, 720, -360]) assert.equal(axesLine({ startAngle }), "The axes, clockwise from the top,", String(startAngle));
  for (const startAngle of [45, 90, -90, 359.5]) assert.equal(axesLine({ startAngle }), "The axes, in clockwise order,", String(startAngle));
  // options.startAngle is not read by Chart.js for a radar (measured), so it changes nothing.
  assert.deepEqual(describe(radar(undefined, { startAngle: 90 })), describe(radar()));
});

test("a radar the words cannot match is refused, each for its reason", () => {
  const INVALID = { supported: false, reason: REASONS.INVALID_CONFIG };
  const cases = {
    // A value outside an author bound: below the minimum is drawn across the centre, above the maximum outside the grid (measured).
    "a value below min": radar({ min: 50 }),
    "a value above max": radar({ max: 80 }),
    "min above max": radar({ min: 100, max: 0 }),
    "min equal to max": radar({ min: 50, max: 50 }),
    "a string min": radar({ min: "0" }),
    "a NaN min": radar({ min: NaN }),
    "an infinite max": radar({ max: Infinity }),
    "a string startAngle": radar({ startAngle: "45" }),
    "a reverse that is not true or false": radar({ reverse: 1 }),
    "a pointLabels callback": radar({ pointLabels: { callback: (label) => String(label).toUpperCase() } }),
    "a scale of another type": radar({ type: "linear" }),
    "options.scale with anything in it": radar(undefined, { scale: { min: 0 } }),
    "options.scale labels": radar(undefined, { scale: { labels: ["P", "Q", "R", "S", "T"] } }),
    "a scale beside r": radar({}, { scales: { r: {}, y: { beginAtZero: true } } }),
    "a dataset on another radar scale": (() => {
      const c = radar();
      c.data.datasets[0].rAxisID = "q";
      return c;
    })(),
    "a dataset index axis": (() => {
      const c = radar();
      c.data.datasets[0].indexAxis = "y";
      return c;
    })(),
    "fewer values than axes": (() => {
      const c = radar();
      c.data.datasets[0].data = [1, 2, 3];
      return c;
    })(),
    "more values than axes": (() => {
      const c = radar();
      c.data.datasets[0].data = [1, 2, 3, 4, 5, 6];
      return c;
    })(),
    "one axis": { type: "radar", data: { labels: ["Only"], datasets: [{ label: "S", data: [5] }] } },
  };
  for (const [name, config] of Object.entries(cases)) assert.deepEqual(describe(config), INVALID, name);

  const named = (reason, config, name) => assert.deepEqual(describe(config), { supported: false, reason }, name);
  const lineSeries = radar();
  lineSeries.data.datasets[1].type = "line";
  named(REASONS.UNSUPPORTED_SERIES_TYPE, lineSeries, "a line dataset in a radar");
  const emptyNames = radar({ labels: [] });
  named(REASONS.MISSING_LABELS, emptyNames, "an empty list of names on the scale");
  const noValues = radar();
  noValues.data.datasets[0].data = [];
  named(REASONS.NO_DATA, noValues, "a series with no values");
});

test("the names come from the scale, then data.yLabels, then data.labels, as Chart.js draws them", () => {
  const names = (config) => /<p>The axes, clockwise from the top, are ([^<]*)\.<\/p>/.exec(describe(config).detailed)[1];
  assert.equal(names(radar()), '"Eating", "Drinking", "Sleeping", "Designing" and "Coding"');
  assert.equal(names(radar({ labels: ["P", "Q", "R", "S", "T"] })), '"P", "Q", "R", "S" and "T"');
  const yLabels = radar();
  yLabels.data.yLabels = ["V", "W", "X", "Y", "Z"];
  assert.equal(names(yLabels), '"V", "W", "X", "Y" and "Z"');
  // data.xLabels is not read for a radar (measured).
  const xLabels = radar();
  xLabels.data.xLabels = ["V", "W", "X", "Y", "Z"];
  assert.equal(names(xLabels), '"Eating", "Drinking", "Sleeping", "Designing" and "Coding"');
});

test("options a bar, line or pie carries draw a radar unchanged, and change nothing here", () => {
  // Measured: every point in the same place as the plain chart for each of these.
  const plain = describe(radar());
  const withDataset = (key, value) => {
    const c = radar();
    c.data.datasets[0][key] = value;
    return c;
  };
  for (const [name, config] of Object.entries({
    "yAxisID": withDataset("yAxisID", "y1"),
    "options.indexAxis y": radar(undefined, { indexAxis: "y" }),
    "options.cutout": radar(undefined, { cutout: "50%" }),
    "dataset cutout": withDataset("cutout", 30),
    "options.circumference": radar(undefined, { circumference: 180 }),
    "dataset stack": withDataset("stack", "a"),
    "scales.r.stacked": radar({ stacked: true }),
    "fill": withDataset("fill", true),
    "empty options.scale": radar(undefined, { scale: {} }),
  })) {
    assert.deepEqual(describe(config), plain, name);
  }
});

test("a legend turned off is said, and each series is named as in the code", () => {
  const { detailed } = describe(radar(undefined, { plugins: { legend: { display: false } } }));
  assert.match(detailed, /<p>There is no legend\.<\/p>/);
  assert.match(detailed, /"A" \(named in the code, not in the picture\), averaging/);
});

// CD-114r: the second draft. Each test below holds a finding of the CD-113r review, or an owner ruling (register 393), and every config in it
// was drawn in Chart.js 4.5.1 in headless Chromium (CD-113r's readings, and CD-114r's own for the forms the review did not draw).
const INVALID = { supported: false, reason: REASONS.INVALID_CONFIG };
const withLegend = (legend) => radar(undefined, { plugins: { legend } });
const withSeries = (index, extra, r) => {
  const c = radar(r);
  Object.assign(c.data.datasets[index], extra);
  return c;
};

test("R1: every way of turning the legend off is said as no legend", () => {
  // Measured: no legend drawn for each of these.
  for (const [name, config] of Object.entries({
    "legend false": withLegend(false),
    "legend null": withLegend(null),
    "display 0": withLegend({ display: 0 }),
    "display null": withLegend({ display: null }),
    'display ""': withLegend({ display: "" }),
  })) {
    const { detailed } = describe(config);
    assert.match(detailed, /<p>There is no legend\.<\/p>/, name);
    assert.doesNotMatch(detailed, /A legend names the series/, name);
  }
  // CD-118, moved by the shared reader: `plugins: false` also turns off the colours plugin, so both series are in Chart.js's own 10 per cent
  // black, which shows, pale as it is (owner ruling 503-A): `plugins: true` is not a legend the shared reader can say draws
  // the names, and the radar's words for no legend would be false, so it is refused.
  const noPlugins = describe(radar(undefined, { plugins: false }));
  assert.equal(noPlugins.supported, true, "plugins false: described");
  assert.equal((noPlugins.warnings || []).some((w) => w.kind === "series-not-seen"), false, "plugins false: the 10 per cent black shows");
  assert.deepEqual(describe(radar(undefined, { plugins: true })), INVALID, "plugins true");
  // Measured: a legend drawn for each of these.
  for (const [name, config] of Object.entries({
    "legend true": withLegend(true),
    "display 1": withLegend({ display: 1 }),
    'display "no"': withLegend({ display: "no" }),
    "display undefined": withLegend({ display: undefined }),
  })) {
    assert.match(describe(config).detailed, /<p>A legend names the series\.<\/p>/, name);
  }
});

test("R2: a legend whose entries the words cannot follow is refused", () => {
  for (const [name, config] of Object.entries({
    "a filter that drops every entry": withLegend({ labels: { filter: () => false } }),
    "a filter that keeps every entry": withLegend({ labels: { filter: () => true } }),
    "generateLabels": withLegend({ labels: { generateLabels: () => [{ text: "Something else" }] } }),
    "font size 0": withLegend({ labels: { font: { size: 0 } } }),
    "font size 4, below the floor of 6": withLegend({ labels: { font: { size: 4 } } }),
    "font as a function": withLegend({ labels: { font: () => ({ size: 0 }) } }),
    "transparent text": withLegend({ labels: { color: "transparent" } }),
    "text with alpha 0": withLegend({ labels: { color: "rgba(0,0,0,0)" } }),
    "display as a function": withLegend({ display: () => false }),
    // Chart.js throws on this one: "Cannot read properties of null (reading 'colors')".
    "plugins null": radar(undefined, { plugins: null }),
  })) {
    assert.deepEqual(describe(config), INVALID, name);
  }
  // Text of the floor size, and a colour that draws, are described.
  assert.equal(describe(withLegend({ labels: { font: { size: 6 }, color: "#333" } })).supported, true);
});

test("R3 and R4: a series with no name is refused when a legend is drawn, and has no code name to point to when it is not", () => {
  // Measured: the legend shows "undefined", "null", or a swatch with no text.
  for (const label of [undefined, null, "", "   ", "​"]) {
    assert.deepEqual(describe(withSeries(0, { label })), INVALID, JSON.stringify(label));
  }
  // A number is drawn as its digits, and the words quote the same digits.
  assert.match(describe(withSeries(0, { label: 5 })).detailed, /"5", averaging/);
  const off = describe({ type: "radar", data: { labels: ["North", "East", "West"], datasets: [{ data: [1, 2, 3] }] }, options: { plugins: { legend: { display: false } } } });
  assert.match(off.detailed, /<li>Unlabelled series 1, averaging 2\./);
  assert.doesNotMatch(off.detailed, /named in the code/);
});

test("R5, R6 and R11: axis names moved or rewritten in any way CD-113r found are refused (ruling 6); names not drawn are described with a warning (CD-164-3, register 495)", () => {
  // Names the words would get wrong stay refused: Chart.js throws, a callback rewrites every name, or each name is drawn half a step from its axis.
  for (const [name, r] of Object.entries({
    "pointLabels null (Chart.js throws)": { pointLabels: null },
    "a null callback (Chart.js draws every name empty)": { pointLabels: { callback: null } },
    "centerPointLabels true": { pointLabels: { centerPointLabels: true } },
    "centerPointLabels 1": { pointLabels: { centerPointLabels: 1 } },
  })) {
    assert.deepEqual(describe(radar(r)), INVALID, name);
  }
  // Names the picture does not draw, or draws too small or too faint to see, are described, with the one axis-names warning.
  for (const [name, r] of Object.entries({
    "pointLabels false": { pointLabels: false },
    "pointLabels 0": { pointLabels: 0 },
    "pointLabels true": { pointLabels: true },
    "pointLabels display null": { pointLabels: { display: null } },
    "scale display null": { display: null },
    "scale display false": { display: false },
    "pointLabels display false": { pointLabels: { display: false } },
    "font size 0": { pointLabels: { font: { size: 0 } } },
    "font size 4, below the floor of 6": { pointLabels: { font: { size: 4 } } },
    "transparent": { pointLabels: { color: "rgba(0,0,0,0)" } },
    "#0000": { pointLabels: { color: "#0000" } },
    "hsla with alpha 0": { pointLabels: { color: "hsla(0, 0%, 0%, 0)" } },
  })) {
    const got = describe(radar(r));
    assert.equal(got.supported, true, `${name}: described`);
    assert.deepEqual(got.warnings.map((w) => w.kind), ["axis-names-not-seen"], `${name}: its warning`);
    assert.deepEqual(got.dataOnly, { short: describe(radar()).short, shortHTML: describe(radar()).shortHTML, detailed: describe(radar()).detailed }, `${name}: its data words are the plain chart's`);
  }
  // A font from a function cannot be read: described with no warning.
  assert.equal(describe(radar({ pointLabels: { font: () => ({ size: 0 }) } })).warnings, undefined, "font as a function");
  for (const r of [{ pointLabels: { centerPointLabels: false } }, { pointLabels: { color: "#333", font: { size: 6 } } }, { pointLabels: {} }]) {
    assert.equal(describe(radar(r)).supported, true, JSON.stringify(r));
  }
  // An index axis in options.datasets.radar makes Chart.js throw; options.indexAxis and a dataset's own datasets.radar.indexAxis change nothing.
  assert.deepEqual(describe(radar(undefined, { datasets: { radar: { indexAxis: "y" } } })), INVALID);
  assert.deepEqual(describe(withSeries(0, { datasets: { radar: { indexAxis: "y" } } })), describe(radar()));
});

test("R7: values Chart.js does not parse are refused, wherever parsing is turned off", () => {
  for (const [name, config] of Object.entries({
    "options.parsing": radar(undefined, { parsing: false }),
    "dataset parsing": withSeries(0, { parsing: false }),
    "options.datasets.radar.parsing": radar(undefined, { datasets: { radar: { parsing: false } } }),
    "the dataset's own datasets.radar.parsing": withSeries(0, { datasets: { radar: { parsing: false } } }),
  })) {
    assert.deepEqual(describe(config), INVALID, name);
  }
  // Measured: null and a parsing object leave plain numbers drawn.
  assert.equal(describe(withSeries(0, { parsing: null })).supported, true);
  assert.equal(describe(withSeries(0, { parsing: { key: "v" } })).supported, true);
});

test("R8: a series that draws no ink is described with a warning, wherever the setting sits; a series shown in any way is described with none", () => {
  const plain = describe(radar());
  for (const [name, config] of Object.entries({
    "no line, radius 0": withSeries(0, { showLine: false, pointRadius: 0 }),
    "no line, pointStyle false": withSeries(0, { showLine: false, pointStyle: false }),
    "border width 0, radius 0": withSeries(0, { borderWidth: 0, pointRadius: 0 }),
    "border width null, radius 0": withSeries(0, { borderWidth: null, pointRadius: 0 }),
    "lineBorderWidth 0, radius 0": withSeries(0, { lineBorderWidth: 0, pointRadius: 0 }),
    "transparent line, radius 0": withSeries(0, { borderColor: "transparent", pointRadius: 0 }),
    "no line, transparent points": withSeries(0, { showLine: false, pointBackgroundColor: "rgba(0,0,0,0)", pointBorderColor: "rgba(0,0,0,0)" }),
    "showLine 0, radius 0": withSeries(0, { showLine: 0, pointRadius: 0 }),
    "no line, radius 0 without the prefix": withSeries(0, { showLine: false, radius: 0 }),
    "no line, radius 0.5, below the floor of 1": withSeries(0, { showLine: false, pointRadius: 0.5 }),
    "the dataset's own datasets.radar": withSeries(0, { datasets: { radar: { showLine: false, pointRadius: 0 } } }),
    "options.elements": radar(undefined, { elements: { line: { borderWidth: 0 }, point: { radius: 0 } } }),
    "options.datasets.radar": radar(undefined, { datasets: { radar: { showLine: false, pointRadius: 0 } } }),
    "options itself": radar(undefined, { showLine: false, elements: { point: { radius: 0 } } }),
  })) {
    // CD-164-2 (register 494): described from its data, the same words as a radar that draws, with the warning that the picture does not show the series.
    const got = describe(config);
    assert.equal(got.supported, true, `${name}: described`);
    assert.ok(got.warnings.length > 0 && got.warnings.every((w) => w.kind === "series-not-seen"), `${name}: only series-not-seen warnings`);
    assert.deepEqual(got.dataOnly, { short: plain.short, shortHTML: plain.shortHTML, detailed: plain.detailed }, `${name}: its data words are a drawn radar's`);
  }
  // A radius from a function cannot be read, so nothing is known about the picture: described with no warning.
  assert.equal(describe(withSeries(0, { showLine: false, pointRadius: () => 3 })).warnings, undefined, "a scriptable radius with no line");
  for (const [name, config] of Object.entries({
    "no line, points shown": withSeries(0, { showLine: false }),
    "points off, line shown": withSeries(0, { pointStyle: false }),
    "no line, radius 1": withSeries(0, { showLine: false, pointRadius: 1 }),
  })) {
    assert.equal(describe(config).supported, true, name);
  }
  // CD-118, moved by the shared series test (chartjs-cartesian.js seriesIsDrawn): a line under the 1 pixel floor with no points is not seen
  // (owner ruling 1), so it is described with a warning; a radius from a function cannot be read, so it is described with none (register 494).
  // CD-166 (ruling 498-1; CD-165 T5): a line is absent only at a width of 0, so a thin one (0.5, 0.99) is drawn and gets no warning.
  assert.deepEqual(describe(withSeries(0, { borderWidth: 0, pointRadius: 0 })).warnings.map((w) => `${w.kind}:${w.series}`), ["series-not-seen:0"], "a line 0 wide, radius 0");
  for (const width of [0.01, 0.5, 0.99]) assert.equal(describe(withSeries(0, { borderWidth: width, pointRadius: 0 })).warnings, undefined, `a line ${width} wide, radius 0: drawn, thin`);
  assert.equal(describe(withSeries(0, { pointRadius: () => 3 })).warnings, undefined, "a scriptable radius beside a line");
});

test("a truthy hidden hides a series, as Chart.js reads it, and the series is said to be switched off", () => {
  // Measured: hidden 1 and "false" hide the series; 0 and null do not; datasets.radar.hidden is not read.
  for (const hidden of [1, "false", "yes"]) assert.deepEqual(describe(withSeries(1, { hidden })).warnings.map((w) => `${w.kind}:${w.series}`), ["series-switched-off:1"], String(hidden));
  for (const hidden of [0, null, false]) assert.equal(describe(withSeries(1, { hidden })).warnings, undefined, String(hidden));
  assert.equal(describe(withSeries(1, { datasets: { radar: { hidden: true } } })).supported, true);
});

test("R9: a scale hook is refused, because it can move an end the words state", () => {
  // Measured: afterDataLimits setting max 200 drew 0 to 200, and beforeUpdate setting options.max 200 drew 0 to 200, against a config max of 100.
  for (const hook of ["afterDataLimits", "beforeUpdate", "afterBuildTicks", "afterFit"]) {
    assert.deepEqual(describe(radar({ min: 0, max: 100, [hook]: () => {} })), INVALID, hook);
  }
  // A key with a hook's name that is not a function is not called by Chart.js.
  assert.equal(describe(radar({ afterFit: "no" })).supported, true);
});

test("R10: a span Chart.js cannot draw is refused", () => {
  const three = (data, r) => ({ type: "radar", data: { labels: ["P", "Q", "R"], datasets: [{ label: "S", data }] }, options: { scales: { r } } });
  for (const [name, config] of Object.entries({
    "ends of -1e308 and 1e308": three([1, 2, 3], { min: -1e308, max: 1e308 }),
    "values of 1e308 and -1e308": three([1e308, -1e308, 0], {}),
    "values from -8e307 to 8e307": three([-8e307, 8e307, 0], {}),
    "a value past 1e308": three([1.5e308, 1, 2], {}),
  })) {
    assert.deepEqual(describe(config), INVALID, name);
  }
  // Measured: drawn in place.
  assert.equal(describe(three([0, 1e308, 5e307], {})).supported, true);
  assert.equal(describe(three([1e300, 2e300, 3e300], {})).supported, true);
});

test("rulings 4 and 5: an unset scale is not spoken of, a suggested end is not set, and a value outside a set end is refused", () => {
  for (const r of [{ suggestedMin: -7 }, { suggestedMax: 150 }, { beginAtZero: true }, { suggestedMin: 0, suggestedMax: 100, beginAtZero: true }]) {
    assert.doesNotMatch(describe(radar(r)).detailed, /scale/i, JSON.stringify(r));
  }
  assert.deepEqual(describe(radar({ min: 60 })), INVALID);
  assert.deepEqual(describe(radar({ max: 95 })), INVALID);
  assert.deepEqual(describe(radar({ suggestedMax: 50 })).supported, true);
});

test("the radar's own settings are read once per describe, so the rules and the words see the same answer", () => {
  let reads = 0;
  const r = {};
  Object.defineProperty(r, "min", {
    enumerable: true,
    get() {
      reads += 1;
      return reads === 1 ? 0 : 1000;
    },
  });
  const result = describe(radar(r));
  assert.equal(reads, 1);
  assert.match(result.detailed, /<p>The scale has 0 at the centre\.<\/p>/);
});

test("a typed array of values is read as the numbers the author wrote", () => {
  // A Float32Array stores 0.1 as 0.10000000149011612; the words give the 0.1 the author wrote.
  const c = { type: "radar", data: { labels: ["P", "Q", "R"], datasets: [{ label: "S", data: new Float32Array([0.1, 0.2, 0.3]) }] } };
  const { detailed } = describe(c);
  assert.match(detailed, /<li>"P": 0\.1<\/li>/);
  assert.match(detailed, /<li>"R": 0\.3<\/li>/);
});
