// Stacked charts that are described: a chart of one series (described as the same chart unstacked), bars of two or more series
// stacked on both axes, and lines or areas of two or more series stacked on the value axis. The last two also say that they are
// stacked, and give the highest and lowest total. Every other stacked chart is refused, with the reason it had before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const STACKED = { supported: false, reason: "stacked" };
const COLOURS = ["#005c84", "#c65300", "#1e823c", "#9650a0"];
const MONTHS = ["Jan", "Feb", "Mar"];

const series = (label, data, i, extra = {}) => ({ label, data, backgroundColor: COLOURS[i], borderColor: COLOURS[i], ...extra });
const both = { x: { stacked: true }, y: { stacked: true } };
const chart = (rows, { scales = both, type = "bar", labels = MONTHS, options = {} } = {}) => ({
  type,
  data: { labels: labels.slice(), datasets: rows.map(([label, data, extra], i) => series(label, data, i, extra)) },
  options: { ...(scales === null ? {} : { scales }), ...options },
});
const two = (options) => chart([["North", [10, 20, 30]], ["South", [5, 15, 25]]], options);

const described = (config) => {
  const got = describe(config);
  assert.equal(got.supported, true, got.reason);
  return got;
};
const items = (got) => [...got.detailed.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1].replace(/<\/?strong>/g, ""));
const totals = (got) => items(got).filter((line) => /total/i.test(line));
const stackSentence = (got) => (/The bars are stacked[^<]*?added together\./.exec(got.detailed) || [null])[0];

test("a chart of one series is described the same stacked or not, on either axis or both", () => {
  for (const type of ["bar", "line"]) {
    const plain = described(chart([["North", [10, 20, 30]]], { scales: null, type }));
    for (const scales of [both, { x: { stacked: true } }, { y: { stacked: true } }, { y: { stacked: "single" } }]) {
      assert.deepEqual(described(chart([["North", [10, 20, 30]]], { scales, type })), plain, `${type} ${JSON.stringify(scales)}`);
    }
  }
  // A gap and a negative value change nothing either: there is nothing to sit on.
  for (const data of [[10, null, 30], [10, -20, 30]]) {
    assert.deepEqual(described(chart([["North", data]])), described(chart([["North", data]], { scales: null })));
  }
});

test("stacked bars say they are stacked and give the highest and lowest total, and every other sentence is the unstacked chart's", () => {
  const got = described(two());
  const plain = described(two({ scales: null }));
  assert.equal(stackSentence(got), 'The bars are stacked, with "North" at the bottom and "South" on top. Each whole bar shows the series added together.');
  assert.deepEqual(totals(got), ['Highest total: 55 ("Mar").', 'Lowest total: 15 ("Jan").']);
  assert.equal(got.warnings, undefined);
  assert.equal(got.short, plain.short.replace(/^A bar chart/, "A stacked bar chart"));
  assert.notEqual(got.short, plain.short);
  const without = got.detailed
    .replace(` ${stackSentence(got)}`, "")
    .replace(/\n<li>(Highest|Lowest) total:.*?<\/li>/g, "")
    .replace("This stacked bar chart", "This bar chart");
  assert.equal(without, plain.detailed);
});

test("the two openings say stacked, for stacked bars of two or more series only", () => {
  for (const config of [two(), two({ scales: both, options: { indexAxis: "y" } })]) {
    const got = described(config);
    assert.match(got.short, /^A stacked bar chart for three months\./);
    assert.match(got.detailed, /This stacked bar chart /);
  }
  for (const type of ["bar", "line"]) {
    const one = described(chart([["North", [10, 20, 30]]], { type }));
    assert.ok(one.short.startsWith(`A ${type} chart`), one.short);
    assert.equal(/stacked/.test(one.detailed), false);
  }
});

test("stacked bars on a logarithmic value axis are refused as stacked", () => {
  const log = (options = {}) => ({ x: { stacked: true }, y: { stacked: true, type: "logarithmic" }, ...options });
  assert.deepEqual(describe(two({ scales: log() })), STACKED);
  assert.deepEqual(describe(chart([["A", [1, 2, 3]], ["B", [3, 2, 1]], ["C", [1, 1, 1]]], { scales: log() })), STACKED);
  const sideways = { x: { stacked: true, type: "logarithmic" }, y: { stacked: true } };
  assert.deepEqual(describe(two({ scales: sideways, options: { indexAxis: "y" } })), STACKED);
  // One series has nothing to sit on: it keeps the unstacked chart's answer.
  const one = [["North", [10, 20, 30]]];
  assert.deepEqual(describe(chart(one, { scales: log() })), describe(chart(one, { scales: { y: { type: "logarithmic" } } })));
});

test("stacked bars with a start or an end set on the category axis are refused as stacked", () => {
  const labels = ["2019", "2020", "2021"];
  // A category scale names its categories in text; a linear one on the category axis takes numbers.
  for (const [type, named] of [[undefined, MONTHS], ["category", MONTHS], ["linear", labels]]) {
    for (const window of [{ min: 1 }, { max: 1 }, { min: 2019, max: 2021 }, { min: 0 }, { max: 2020 }]) {
      const index = { stacked: true, ...(type ? { type } : {}), ...window };
      const upright = two({ labels: named, scales: { x: index, y: { stacked: true } } });
      const sideways = two({ labels: named, scales: { x: { stacked: true }, y: index }, options: { indexAxis: "y" } });
      // On a category scale of three names, `min: 0` and `max: 2020` (held to the last) leave every bar drawn.
      const showsAll = type !== "linear" && (window.min === 0 || (window.max === 2020 && window.min === undefined));
      const wanted = (options) => (showsAll ? describe(two(options)) : STACKED);
      assert.deepEqual(describe(upright), wanted({ labels: named }), `${type} ${JSON.stringify(window)}`);
      assert.deepEqual(describe(sideways), wanted({ labels: named, options: { indexAxis: "y" } }), `horizontal ${type} ${JSON.stringify(window)}`);
    }
  }
  // Chart.js takes a start or an end from options.scale where the axis sets none.
  for (const scale of [{ min: 1 }, { max: 1 }]) assert.deepEqual(describe(two({ options: { scale } })), STACKED, JSON.stringify(scale));
  // Left unset, or set to nothing, the axis has no start or end.
  assert.equal(describe(two({ labels, scales: { x: { stacked: true, type: "linear" }, y: { stacked: true } } })).supported, true);
  assert.equal(describe(two({ scales: { x: { stacked: true, min: null, max: undefined }, y: { stacked: true } } })).supported, true);
  const one = [["North", [10, 20, 30]]];
  const index = { type: "linear", max: 2020 };
  assert.deepEqual(describe(chart(one, { labels, scales: { x: { ...index, stacked: true }, y: { stacked: true } } })), describe(chart(one, { labels, scales: { x: index } })));
});

test("stacked bars whose value axis starts above 0 are refused as stacked", () => {
  const up = (value) => ({ x: { stacked: true }, y: { stacked: true, ...value } });
  const along = (value) => ({ x: { stacked: true, ...value }, y: { stacked: true } });
  const sideways = (value) => two({ scales: along(value), options: { indexAxis: "y" } });
  // A `min` above 0, and `beginAtZero` turned off in any way Chart.js reads as off.
  for (const value of [{ min: 5 }, { min: "5" }, { beginAtZero: false }, { beginAtZero: 0 }, { beginAtZero: null }, { beginAtZero: false, suggestedMin: 5 }]) {
    assert.deepEqual(describe(two({ scales: up(value) })), STACKED, JSON.stringify(value));
    assert.deepEqual(describe(sideways(value)), STACKED, `horizontal ${JSON.stringify(value)}`);
  }
  // These leave the start at 0 or below.
  for (const value of [{}, { min: 0 }, { min: -5 }, { max: 55 }, { suggestedMax: 10 }, { suggestedMin: 5 }, { beginAtZero: true }, { beginAtZero: false, min: 0 }, { beginAtZero: false, suggestedMin: 0 }]) {
    assert.equal(describe(two({ scales: up(value) })).supported, true, JSON.stringify(value));
    assert.equal(describe(sideways(value)).supported, true, `horizontal ${JSON.stringify(value)}`);
  }
  // One series has nothing to sit on: it keeps the unstacked chart's answer.
  const one = [["North", [10, 20, 30]]];
  for (const value of [{ min: 5 }, { beginAtZero: false }]) {
    assert.deepEqual(describe(chart(one, { scales: up(value) })), describe(chart(one, { scales: { y: value } })), JSON.stringify(value));
  }
});

test("three and four series are named in the order they are piled", () => {
  const three = chart([["North", [10, 20, 30]], ["East", [1, 2, 3]], ["South", [5, 15, 25]]]);
  assert.equal(stackSentence(described(three)), 'The bars are stacked, with "North" at the bottom, then "East", and "South" on top. Each whole bar shows the series added together.');
  const four = chart([["A", [1, 1, 1]], ["B", [2, 2, 2]], ["C", [3, 3, 3]], ["D", [4, 4, 4]]]);
  assert.equal(stackSentence(described(four)), 'The bars are stacked, with "A" at the bottom, then "B", then "C", and "D" on top. Each whole bar shows the series added together.');
});

test("the order a dataset sets is the order it is piled in", () => {
  const ordered = chart([["North", [10, 20, 30], { order: 2 }], ["South", [5, 15, 25], { order: 1 }]]);
  assert.match(stackSentence(described(ordered)), /with "South" at the bottom and "North" on top\./);
});

test("horizontal bars and a reversed value axis name the ends the bars are drawn at", () => {
  const sideways = (x) => two({ scales: { x, y: { stacked: true } }, options: { indexAxis: "y" } });
  assert.match(stackSentence(described(sideways({ stacked: true }))), /with "North" on the left and "South" on the right\./);
  assert.match(stackSentence(described(sideways({ stacked: true, reverse: true }))), /with "North" on the right and "South" on the left\./);
  assert.match(stackSentence(described(two({ scales: { x: { stacked: true }, y: { stacked: true, reverse: true } } }))), /with "North" at the top and "South" at the bottom\./);
  // A reversed category axis changes the order of the categories, not of the pile.
  assert.match(stackSentence(described(two({ scales: { x: { stacked: true, reverse: true }, y: { stacked: true } } }))), /with "North" at the bottom/);
});

test("unnamed series are named by their place, and a name with markup is escaped once", () => {
  const unnamed = chart([["", [1, 2, 3]], ["", [3, 2, 1]]]);
  assert.match(stackSentence(described(unnamed)), /with the first bar series at the bottom and the second bar series on top\./);
  const marked = described(chart([["<b>North</b>", [1, 2, 3]], ["South", [3, 2, 1]]]));
  assert.ok(marked.detailed.includes('with "&lt;b&gt;North&lt;/b&gt;" at the bottom'));
});

test("totals: a tie names each place, equal totals are said once, one category has one total, decimals add as written", () => {
  const tie = described(chart([["A", [10, 20, 20]], ["B", [5, 15, 15]]]));
  assert.deepEqual(totals(tie), ['Highest total: 35 ("Feb" and "Mar").', 'Lowest total: 15 ("Jan").']);
  assert.deepEqual(totals(described(chart([["A", [1, 2, 3]], ["B", [3, 2, 1]]]))), ["All three totals are 4."]);
  assert.deepEqual(totals(described(chart([["A", [1, 2]], ["B", [2, 1]]], { labels: ["Jan", "Feb"] }))), ["Both totals are 3."]);
  assert.deepEqual(totals(described(chart([["A", [1]], ["B", [2]]], { labels: ["Jan"] }))), ['The chart has a single total, 3, at "Jan".']);
  assert.deepEqual(totals(described(chart([["A", [0.1, 0.2, 1]], ["B", [0.2, 0.05, 2]]]))), ['Highest total: 3 ("Mar").', 'Lowest total: 0.25 ("Feb").']);
  assert.deepEqual(totals(described(chart([["A", [0.1, 1, 1]], ["B", [0.2, 1, 1]]]))), ['Highest total: 2 ("Feb" and "Mar").', 'Lowest total: 0.3 ("Jan").']);
});

test("values past the last label are left out of the totals", () => {
  const longer = chart([["A", [1, 2, 3, 100]], ["B", [1, 1, 1]]]);
  assert.deepEqual(totals(described(longer)), ['Highest total: 4 ("Mar").', 'Lowest total: 2 ("Jan").']);
});

test("a stacked bar is not read as drawn from zero, so bars sharing a place get no warning", () => {
  const shared = two({ options: { datasets: { bar: { grouped: false } } } });
  assert.equal(described(shared).warnings, undefined);
});

test("stacked bars wide enough to reach the next category are told as drawn over each other", () => {
  // Side by side, two such bars would stay inside their category; piled, each takes the whole width and passes it.
  const wide = chart([["North", [10, 20, 30], { barPercentage: 1.5 }], ["South", [5, 15, 25], { barPercentage: 1.5 }]]);
  assert.deepEqual((described(wide).warnings || []).map((w) => w.kind), ["bars-overlap"]);
  assert.equal(described({ ...wide, options: {} }).warnings, undefined);
});

test("every other stacked chart of several series is refused as stacked", () => {
  const rows = [["North", [10, 20, 30]], ["South", [5, 15, 25]]];
  const refused = {
    "bar and line": chart([rows[0], ["South", [5, 15, 25], { type: "line" }]]),
    "a stack name": chart(rows.map(([l, d]) => [l, d, { stack: "one" }])),
    "a negative value": chart([rows[0], ["South", [5, -15, 25]]]),
    "a gap": chart([rows[0], ["South", [5, null, 25]]]),
    "a short list": chart([rows[0], ["South", [5, 15]]]),
    "the value axis only": chart(rows, { scales: { y: { stacked: true } } }),
    "the category axis only": chart(rows, { scales: { x: { stacked: true } } }),
    "two value axes": chart([rows[0], ["South", [5, 15, 25], { yAxisID: "y1" }]], { scales: { ...both, y1: { stacked: true } } }),
  };
  for (const [name, config] of Object.entries(refused)) assert.deepEqual(describe(config), STACKED, name);
});

test("a stacked chart refused for another reason is still refused as stacked, as it was", () => {
  // The whole bar of "Mar" is 55, so an axis ending at 40 cuts it, though no value of either series passes 40.
  const cut = two({ scales: { x: { stacked: true }, y: { stacked: true, max: 40 } } });
  assert.deepEqual(describe(cut), STACKED);
  assert.equal(describe(two({ scales: { x: { stacked: true }, y: { stacked: true, max: 55 } } })).supported, true);
  assert.deepEqual(describe(chart([["North", [1, 2, 3], { minBarLength: 100 }], ["South", [3, 2, 1]]])), STACKED);
  assert.deepEqual(describe(chart([["North", [1, 2, 3]], ["north", [3, 2, 1]]])), STACKED);
  assert.deepEqual(describe(chart([["North", [1, 2, 3], { stack: "one" }]])), STACKED);
  // The same charts unstacked keep their own reasons.
  assert.deepEqual(describe(chart([["North", [1, 2, 3]], ["north", [3, 2, 1]]], { scales: null })), { supported: false, reason: "invalid-config" });
});

test("a chart that is not stacked says nothing of stacking or totals", () => {
  const plain = described(two({ scales: null }));
  assert.equal(stackSentence(plain), null);
  assert.deepEqual(totals(plain), []);
  assert.equal("stackedBars" in lib.chartjs.toModel(two({ scales: null })), false);
  assert.equal("stackedLines" in lib.chartjs.toModel(chart([["North", [10, 20, 30]], ["South", [5, 15, 25]]], { scales: null, type: "line" })), false);
});

// Stacked lines and stacked areas.

const NORTH_SOUTH = [["North", [10, 20, 30]], ["South", [5, 15, 25]]];
const lines = (rows = NORTH_SOUTH, options = {}) => chart(rows, { type: "line", ...options });
const areas = (fills = [true, true], options = {}) => lines(NORTH_SOUTH.map(([l, d], i) => [l, d, { fill: fills[i] }]), options);
const linesSentence = (got) => (/The (lines|areas) are stacked[^<]*?series up to it\./.exec(got.detailed) || [null])[0];

test("stacked lines and areas say they are stacked and give the totals, and every other sentence is the unstacked chart's", () => {
  for (const [config, kind, sentence] of [
    [lines(), "line", 'The lines are stacked, with "North" at the bottom and "South" on top. Each line shows the total of the series up to it.'],
    [areas(), "area", 'The areas are stacked, with "North" at the bottom and "South" on top. The top edge of each area shows the total of the series up to it.'],
  ]) {
    const got = described(config);
    const plain = described({ ...config, options: {} });
    assert.equal(linesSentence(got), sentence);
    assert.deepEqual(totals(got), ['Highest total: 55 ("Mar").', 'Lowest total: 15 ("Jan").']);
    assert.equal(got.warnings, undefined);
    assert.match(got.short, new RegExp(`^A stacked ${kind} chart over three months\\.`));
    const without = got.detailed
      .replace(` ${sentence}`, "")
      .replace(/\n<li>(Highest|Lowest) total:.*?<\/li>/g, "")
      .replace(`This stacked ${kind} chart`, "This line chart");
    // The unstacked areas warn that the picture does not show "South", which lies under "North" there and on top of it here.
    assert.equal(without, plain.detailed.replace(/<section class="chart-describe-warnings">[\s\S]*?<\/section>\n/, ""));
  }
});

test("three series of lines are named from the bottom up, in the order Chart.js piles them", () => {
  const rows = [...NORTH_SOUTH, ["East", [1, 2, 3]]];
  assert.match(described(lines(rows)).detailed, /The lines are stacked, with "North" at the bottom, then "South", and "East" on top\./);
  const ordered = lines(rows);
  ordered.data.datasets[0].order = 2;
  ordered.data.datasets[1].order = 1;
  assert.match(described(ordered).detailed, /with "East" at the bottom, then "South", and "North" on top\./);
});

test("a tie for the highest total names each place", () => {
  const got = described(lines([["North", [10, 20, 20]], ["South", [5, 15, 15]]]));
  assert.deepEqual(totals(got), ['Highest total: 35 ("Feb" and "Mar").', 'Lowest total: 15 ("Jan").']);
});

test("a reversed value axis names the ends the lines are drawn at", () => {
  const got = described(lines(NORTH_SOUTH, { scales: { y: { stacked: true, reverse: true } } }));
  assert.match(got.detailed, /with "North" at the top and "South" at the bottom\. Each line shows/);
});

test("stacked lines need only the value axis stacked, and are described on a value axis that starts above 0", () => {
  const expected = described(lines());
  assert.deepEqual(described(lines(NORTH_SOUTH, { scales: { y: { stacked: true } } })), expected);
  assert.deepEqual(described(lines(NORTH_SOUTH, { scales: { x: { stacked: false }, y: { stacked: true } } })), expected);
  for (const y of [{ stacked: true, beginAtZero: false }, { stacked: true, min: 8 }]) {
    assert.equal(described(lines(NORTH_SOUTH, { scales: { y } })).short, expected.short);
    assert.equal(described(areas([true, true], { scales: { y } })).short, described(areas()).short);
  }
});

test("an end set on the value axis is read at the running totals, not at each series' own values", () => {
  // South's own lowest value is 5, under the axis's start of 8, and its line is drawn at 15.
  assert.equal(described(lines(NORTH_SOUTH, { scales: { y: { stacked: true, min: 8 } } })).supported, true);
  assert.deepEqual(describe(lines(NORTH_SOUTH, { scales: { y: { stacked: true, min: 12 } } })), STACKED);
  // No value of either series passes 40, and the top line ends at 55.
  assert.deepEqual(describe(lines(NORTH_SOUTH, { scales: { y: { stacked: true, max: 40 } } })), STACKED);
  assert.equal(described(lines(NORTH_SOUTH, { scales: { y: { stacked: true, max: 55 } } })).supported, true);
});

test("every fill that runs down to the axis or to the series below is read as an area", () => {
  const expected = described(areas());
  for (const fills of [["origin", "origin"], ["start", "start"], ["stack", "stack"], [true, "-1"], ["origin", "-1"], ["stack", true]]) {
    assert.deepEqual(described(areas(fills)), expected, JSON.stringify(fills));
  }
});

test("the other stacked line charts are refused as stacked", () => {
  const three = [...NORTH_SOUTH, ["East", [1, 2, 3]]];
  const reordered = lines(three.map(([l, d], i) => [l, d, { fill: i === 0 ? true : "-1", order: 3 - i }]));
  const refused = {
    "one series filled of two": areas([true, false]),
    "-1 on the first series": areas(["-1", "-1"]),
    "-1 where the dataset before is not the series below": reordered,
    "a fill to the end": areas(["end", "end"]),
    "a fill to another dataset": areas([true, 0]),
    "a fill to a relative number": areas([true, -1]),
    "a fill to a value": areas([{ value: 0 }, { value: 0 }]),
    "a fill of a shape": areas(["shape", "shape"]),
    "a fill object": areas([{ target: "origin" }, { target: "origin" }]),
    "an area nobody can see": lines(NORTH_SOUTH.map(([l, d]) => [l, d, { fill: true, backgroundColor: "rgba(0,0,0,0)" }])),
    "areas with the filler switched off": areas([true, true], { options: { plugins: { filler: false } } }),
    "areas drawn at another time": areas([true, true], { options: { plugins: { filler: { drawTime: "beforeDraw" } } } }),
    "areas on a reversed value axis": areas([true, true], { scales: { y: { stacked: true, reverse: true } } }),
    "horizontal lines": lines(NORTH_SOUTH, { scales: both, options: { indexAxis: "y" } }),
    "an end on a linear category axis": lines(NORTH_SOUTH, { labels: ["2019", "2020", "2021"], scales: { x: { type: "linear", max: 2020 }, y: { stacked: true } } }),
    "no line": lines([NORTH_SOUTH[0], ["South", [5, 15, 25], { showLine: false }]]),
    "a stepped line": lines([NORTH_SOUTH[0], ["South", [5, 15, 25], { stepped: true }]]),
    "a line that spans gaps": lines([NORTH_SOUTH[0], ["South", [5, 15, 25], { spanGaps: true }]]),
    "a logarithmic value axis": lines(NORTH_SOUTH, { scales: { y: { stacked: true, type: "logarithmic" } } }),
    "a start on the category axis": lines(NORTH_SOUTH, { scales: { x: { min: 1 }, y: { stacked: true } } }),
    "a negative value": lines([NORTH_SOUTH[0], ["South", [5, -15, 25]]]),
    "a gap": lines([NORTH_SOUTH[0], ["South", [5, null, 25]]]),
    "a stack name": lines(NORTH_SOUTH.map(([l, d]) => [l, d, { stack: "one" }])),
    "two value axes": lines([NORTH_SOUTH[0], ["South", [5, 15, 25], { yAxisID: "y1" }]], { scales: { y: { stacked: true }, y1: { stacked: true } } }),
    "the category axis only": lines(NORTH_SOUTH, { scales: { x: { stacked: true } } }),
  };
  for (const [name, config] of Object.entries(refused)) assert.deepEqual(describe(config), STACKED, name);
});

test("what lies under a stacked area is read where the series is drawn", () => {
  // South is under North's fill when unstacked, and on top of it when stacked.
  assert.equal(described(areas()).warnings, undefined);
  assert.deepEqual(described(areas([true, true], { scales: null })).warnings.map((w) => w.kind), ["series-not-seen"]);
  // A series of zeros lies on the line below, under its solid fill.
  const flat = described(lines([["North", [10, 20, 30], { fill: true }], ["South", [0, 0, 0], { fill: true }]]));
  assert.deepEqual(flat.warnings.map((w) => [w.kind, w.series]), [["series-not-seen", 1]]);
});

test("a chart of one series of stacked lines or areas is described as the unstacked chart", () => {
  for (const extra of [{}, { fill: true }]) {
    const one = [["North", [10, 20, 30], extra]];
    assert.deepEqual(described(lines(one)), described(lines(one, { scales: null })));
  }
});
