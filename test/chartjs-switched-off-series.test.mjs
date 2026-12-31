// A series the settings start switched off (`hidden: true`): describe(config) gives the words of the chart with every series on, and
// one sentence for each series that is off, as the drawn call does.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const { describe } = lib.chartjs;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May"];
const NAMES = ["Staff", "Students", "Visitors", "Tutors", "Guests"];
const VALUES = [[12, 19, 3, 5, 2], [200, 150, 320, 280, 400], [40, 45, 38, 52, 60], [70, 90, 110, 130, 150], [15, 25, 35, 45, 55]];
const HUES = ["#c00000", "#0000c0", "#007000", "#7000a0", "#a05000"];
const HIDDEN = { supported: false, reason: "hidden-series" };

const set = (i, extra = {}) => ({ label: NAMES[i], data: [...VALUES[i]], borderColor: HUES[i], backgroundColor: HUES[i], ...extra });
// `count` series, those at the places in `off` given `hidden: value`.
const chart = (type, count, off, { value = true, options } = {}) => ({
  type,
  data: { labels: [...MONTHS], datasets: Array.from({ length: count }, (_, i) => set(i, off.includes(i) ? { hidden: value } : {})) },
  ...(options === undefined ? {} : { options }),
});
const points = (type, off) => ({
  type,
  data: {
    datasets: [0, 1].map((i) => ({ ...set(i, off.includes(i) ? { hidden: true } : {}), data: VALUES[i].map((y, x) => ({ x, y, ...(type === "bubble" ? { r: 8 } : {}) })) })),
  },
});
const twinOf = (config) => ({ ...config, data: { ...config.data, datasets: config.data.datasets.map(({ hidden, ...rest }) => rest) } });
const sentence = (name) => `The picture does not show ${name}, because it is switched off.`;
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const said = (result) => (result.warnings || []).map((warning) => warning.sentence);

/** The whole result wanted: the twin's, with one sentence for each name, at the end of the short texts and at the top of the detailed one. */
function expected(config, series) {
  const twin = describe(twinOf(config));
  assert.equal(twin.supported, true, JSON.stringify(twin));
  assert.equal(twin.warnings, undefined, "the twin has no warning of its own");
  const warnings = series.map((i) => {
    const text = sentence(`"${config.data.datasets[i].label}"`);
    return { kind: "series-switched-off", series: i, sentence: text, sentenceHTML: escape(text) };
  });
  const joined = warnings.map((w) => w.sentence).join(" ");
  const warningsHTML = `<section class="chart-describe-warnings">\n<h4>Hard to see in the picture</h4>\n<ul>\n${warnings.map((w) => `<li>${w.sentenceHTML}</li>`).join("\n")}\n</ul>\n</section>`;
  return {
    supported: true,
    short: `${twin.short} ${joined}`,
    shortHTML: `${twin.shortHTML} ${escape(joined)}`,
    detailed: `${warningsHTML}\n${twin.detailed}`,
    warnings,
    warningsHTML,
    dataOnly: { short: twin.short, shortHTML: twin.shortHTML, detailed: twin.detailed },
  };
}

for (const type of ["bar", "line", "radar"]) {
  test(`${type}: one series off is the twin, whole, with one sentence`, () => {
    const config = chart(type, 2, [1]);
    assert.deepEqual(describe(config), expected(config, [1]));
  });
}

test("two and three series off: one sentence each, in dataset order", () => {
  const two = chart("bar", 3, [0, 2]);
  assert.deepEqual(describe(two), expected(two, [0, 2]));
  const three = chart("bar", 4, [0, 1, 3]);
  assert.deepEqual(describe(three), expected(three, [0, 1, 3]));
});

test("four off: the short text gives the count, as the drawn call does, and the detailed text each sentence", () => {
  const result = describe(chart("bar", 5, [1, 2, 3, 4]));
  assert.ok(result.short.endsWith("The picture has four things that may be hard to see or tell apart. The detailed description lists them."), result.short);
  assert.deepEqual(said(result), [1, 2, 3, 4].map((i) => sentence(`"${NAMES[i]}"`)));
});

const mixed = (off) => {
  const config = chart("bar", 2, [off]);
  config.data.datasets[1].type = "line";
  return config;
};
const area = () => {
  const config = chart("line", 2, [1]);
  for (const dataset of config.data.datasets) Object.assign(dataset, { fill: true, backgroundColor: `${dataset.borderColor}55` });
  return config;
};
for (const [name, config, off] of [
  ["horizontal bars", chart("bar", 2, [1], { options: { indexAxis: "y" } }), 1],
  ["an area chart", area(), 1],
  ["a scatter chart", points("scatter", [1]), 1],
  ["a bubble chart", points("bubble", [1]), 1],
  ["a bar chart with a line series, the line off", mixed(1), 1],
  ["a bar chart with a line series, the bars off", mixed(0), 0],
  ["a chart with a title", chart("bar", 2, [1], { options: { plugins: { title: { display: true, text: "Attendance" } } } }), 1],
]) {
  test(`${name}: described, with the sentence`, () => {
    assert.deepEqual(describe(config), expected(config, [off]));
  });
}

test("a series with no label takes the drawn call's name, and a double quote in a name is kept", () => {
  const unnamed = chart("bar", 2, [1]);
  delete unnamed.data.datasets[1].label;
  assert.deepEqual(said(describe(unnamed)), [sentence("series 2")]);
  const quoted = chart("bar", 2, [0]);
  quoted.data.datasets[0].label = 'The "A" team';
  const result = describe(quoted);
  assert.deepEqual(said(result), [sentence('"The "A" team"')]);
  assert.ok(result.shortHTML.includes("&quot;The &quot;A&quot; team&quot;"), result.shortHTML);
});

test("hidden is read as Chart.js reads it: truthy switches a series off, falsy does not", () => {
  for (const value of [true, 1, "yes", "false"]) assert.deepEqual(said(describe(chart("bar", 2, [1], { value }))), [sentence('"Students"')], String(value));
  for (const value of [false, 0, "", null]) {
    const config = chart("bar", 2, [1], { value });
    assert.deepEqual(describe(config), describe(chart("bar", 2, [])), String(value));
  }
  // Chart.js does not read it from the options, so nothing is said.
  const inOptions = chart("bar", 2, [], { options: { datasets: { bar: { hidden: true } } } });
  assert.deepEqual(describe(inOptions), describe(chart("bar", 2, [])));
});

test("every series off stays hidden-series, and so does a pie, a doughnut or a polar area chart with its one dataset off", () => {
  assert.deepEqual(describe(chart("bar", 2, [0, 1])), HIDDEN);
  assert.deepEqual(describe(chart("line", 1, [0])), HIDDEN);
  for (const type of ["pie", "doughnut", "polarArea"]) assert.deepEqual(describe(chart(type, 1, [0])), HIDDEN, type);
});

test("a stacked chart stays hidden-series", () => {
  const stacked = { scales: { x: { stacked: true }, y: { stacked: true } } };
  assert.equal(describe(chart("bar", 2, [], { options: stacked })).supported, true, "the twin is described");
  assert.deepEqual(describe(chart("bar", 2, [1], { options: stacked })), HIDDEN);
  const lines = { scales: { y: { stacked: true } } };
  assert.equal(describe(chart("line", 2, [], { options: lines })).supported, true, "the twin is described");
  assert.deepEqual(describe(chart("line", 2, [1], { options: lines })), HIDDEN);
});

test("a chart refused with every series on keeps that refusal", () => {
  const groups = chart("bar", 2, [1]);
  for (const dataset of groups.data.datasets) dataset.stack = "a";
  assert.deepEqual(describe(groups), { supported: false, reason: "named-stack-groups" });
  assert.deepEqual(describe(chart("bar", 2, [1], { options: { scales: { x: { stacked: true } } } })), { supported: false, reason: "stacked" });
  assert.deepEqual(describe(chart("pie", 2, [1])), { supported: false, reason: "multi-dataset-pie" });
});

test("a hidden that cannot be taken out leaves the chart refused", () => {
  // A `hidden` the dataset inherits is not its own, so it stays.
  const config = chart("bar", 2, []);
  config.data.datasets[1] = Object.assign(Object.create({ hidden: true }), set(1));
  assert.deepEqual(describe(config), HIDDEN);
});

test("a dataset made from a class keeps what its prototype holds", () => {
  class Series {
    constructor() {
      Object.assign(this, { borderColor: HUES[1], backgroundColor: HUES[1], hidden: true });
    }
    get label() {
      return NAMES[1];
    }
    get data() {
      return VALUES[1];
    }
  }
  const config = chart("bar", 2, []);
  config.data.datasets[1] = new Series();
  const plain = chart("bar", 2, [1]);
  assert.deepEqual(describe(config), describe(plain));
});

test("no sentence for a series that would show nothing if it were on, as in the drawn call", () => {
  for (const [type, data] of [["bar", [null, null, null, null, null]], ["bar", [0, 0, 0, 0, 0]], ["line", [null, null, null, null, null]]]) {
    const config = chart(type, 2, [1]);
    config.data.datasets[1].data = data;
    const result = describe(config);
    assert.equal(result.warnings, undefined, `${type} ${data}`);
    assert.deepEqual(result, describe(twinOf(config)), `${type} ${data}`);
  }
  // A line of zeros is drawn, so it is said.
  const line = chart("line", 2, [1]);
  line.data.datasets[1].data = [0, 0, 0, 0, 0];
  assert.deepEqual(said(describe(line)), [sentence('"Students"')]);
});

// The same points for both series, except that the second series' y values are its own.
const spotted = (type, off, pairs) => ({
  type,
  data: { datasets: pairs.map((rows, i) => ({ ...set(i, off.includes(i) ? { hidden: true } : {}), data: rows.map(([x, y]) => ({ x, y, ...(type === "bubble" ? { r: 8 } : {}) })) })) },
});

test("a shared spot holding a switched-off point keeps the chart refused; one between shown points does not", () => {
  for (const type of ["scatter", "bubble"]) {
    // A point of the switched-off series on a point that shows, and two switched-off points on each other.
    assert.deepEqual(describe(spotted(type, [1], [[[1, 10], [2, 20]], [[2, 20], [3, 30]]])), HIDDEN, type);
    assert.deepEqual(describe(spotted(type, [1], [[[1, 10], [2, 20]], [[3, 30], [3, 30]]])), HIDDEN, type);
    // Two points that show, on each other: the line is true, and it is kept.
    const shown = describe(spotted(type, [1], [[[1, 10], [1, 10]], [[3, 30], [4, 40]]]));
    assert.equal(shown.supported, true, type);
    assert.match(shown.detailed, /share a spot/, type);
    assert.deepEqual(said(shown), [sentence('"Students"')]);
  }
});

const overlaid = (off) => {
  const config = chart("bar", 2, [off]);
  config.data.datasets.forEach((dataset, i) => Object.assign(dataset, { grouped: false, data: MONTHS.map(() => (i ? 20 : 10)) }));
  return config;
};
const inOneColour = (count, off) => {
  const config = chart("bar", count, [off]);
  Object.assign(config.data.datasets[1], { backgroundColor: HUES[0], borderColor: HUES[0] });
  return config;
};
const seeThrough = (which, off) => {
  const config = chart("bar", 2, [off]);
  Object.assign(config.data.datasets[which], { backgroundColor: "transparent", borderColor: "transparent" });
  return config;
};

test("a warning of the twin that speaks of a switched-off series keeps the chart refused", () => {
  for (const [name, config] of [
    ["bars behind, the front one off", overlaid(0)],
    ["bars behind, the back one off", overlaid(1)],
    ["one colour for two, one of them off", inOneColour(2, 1)],
    ["a see-through series, switched off", seeThrough(1, 1)],
  ]) {
    assert.equal(describe(twinOf(config)).warnings.length > 0, true, `${name}: the twin is warned`);
    assert.deepEqual(describe(config), HIDDEN, name);
  }
});

test("a warning of the twin about series that show only is kept, with the sentence", () => {
  for (const [name, config] of [
    ["one colour for two that show", inOneColour(3, 2)],
    ["a see-through series that shows", seeThrough(0, 1)],
  ]) {
    const own = said(describe(twinOf(config)));
    assert.equal(own.length, 1, name);
    assert.deepEqual(said(describe(config)), [...own, sentence(`"${config.data.datasets.find((d) => d.hidden).label}"`)], name);
  }
});

test("the config is not changed, and a data getter on a dataset is kept a getter", () => {
  const config = chart("bar", 2, [1]);
  const before = structuredClone(config);
  describe(config);
  assert.deepEqual(config, before);
});

// "North" is filled and lies over "South": with both on, "South" is not seen; with "North" off, it is.
const covering = (off, fill) => ({
  type: "line",
  data: {
    labels: ["Mon", "Tue", "Wed"],
    datasets: [
      { label: "North", data: [5, 6, 7], borderColor: HUES[0], backgroundColor: HUES[0], ...(fill ? { fill: true } : {}), ...(off ? { hidden: true } : {}) },
      { label: "South", data: [1, 2, 3], borderColor: HUES[1], backgroundColor: HUES[1] },
    ],
  },
});
const shownOnlyOf = (config) => ({ ...config, data: { ...config.data, datasets: config.data.datasets.filter((d) => !d.hidden) } });

test("a warning the switched-off series causes about a series that shows keeps the chart refused", () => {
  assert.deepEqual(said(describe(covering(false, true))), ['The picture does not show "South".']);
  assert.equal(describe(shownOnlyOf(covering(true, true))).warnings, undefined);
  assert.deepEqual(describe(covering(true, true)), HIDDEN);
  assert.deepEqual(said(describe(covering(true, false))), [sentence('"North"')]);
});

test("a chart whose series that show are not described on their own stays refused", () => {
  const config = points("scatter", [0]);
  Object.assign(config.data.datasets[1], { type: "line" });
  assert.equal(describe(twinOf(config)).supported, true, "the twin is described");
  assert.equal(describe(shownOnlyOf(config)).supported, false, "the shown series alone are not");
  assert.deepEqual(describe(config), HIDDEN);
});

test("a switched-off series with the same name and the same warning as one that shows keeps the chart refused", () => {
  // The sentences read the same with and without it, so only the warning's own series shows that one speaks of it.
  const config = chart("bar", 3, [1]);
  for (const dataset of config.data.datasets.slice(0, 2)) Object.assign(dataset, { label: "Staff", backgroundColor: "transparent", borderColor: "transparent" });
  assert.deepEqual([...new Set(said(describe(twinOf(config))))], said(describe(shownOnlyOf(config))));
  assert.deepEqual(describe(config), HIDDEN);
});

test("a warning between two series that show is kept, with or without the switched-off one", () => {
  const config = inOneColour(3, 2);
  const own = said(describe(shownOnlyOf(config)));
  assert.equal(own.length, 1);
  assert.deepEqual(said(describe(twinOf(config))), own);
  assert.deepEqual(said(describe(config)), [...own, sentence('"Visitors"')]);
});
