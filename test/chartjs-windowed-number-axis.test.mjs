// A line or area chart with a window on a number category scale says which categories the picture shows, in one paragraph
// after the opening one, and is otherwise described as before. It says nothing where the picture may show a left-out category:
// a padded scale, a name close outside the window, an axis wider than the names, or a missing value.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const YEARS = ["2019", "2020", "2021", "2022", "2023"];
const paragraphFor = (shown, noun = "year", all = '"2019" to "2023"') =>
  `<p>The picture shows only ${shown}. The figures here cover every ${noun}, from ${all}.</p>`;

function chart(x, { labels = YEARS, type = "line", ds = {}, options = {}, horizontal = false, more = [] } = {}) {
  const series = (label, data, extra) => ({ label, data, backgroundColor: "#005c84", borderColor: "#005c84", ...extra });
  return {
    type,
    data: { labels: labels.slice(), datasets: [series("S", labels.map((_, i) => (i + 1) * 10), ds), ...more] },
    options: { ...(horizontal ? { indexAxis: "y" } : {}), ...options, scales: { ...options.scales, [horizontal ? "y" : "x"]: { type: "linear", ...x } } },
  };
}

const described = (config) => {
  const got = describe(config);
  assert.equal(got.supported, true, got.reason);
  return got;
};
const unescaped = (html) => html.replace(/&quot;/g, '"');

/** The chart gains exactly `paragraph`, before the axis paragraph, and differs from the chart with no window in nothing else. */
function gains(config, paragraph, how = {}) {
  const got = described(config);
  const twin = described(chart({}, how));
  const detailed = unescaped(got.detailed);
  assert.equal(detailed.split(paragraph).length, 2, detailed);
  assert.match(detailed, /(data series\.|y-axis runs across it\.)<\/p>\s*<p>The picture shows only/);
  assert.equal(detailed.replace(new RegExp(`${paragraph.replace(/\./g, "\\.")}\\n?`), ""), unescaped(twin.detailed));
  assert.equal(got.short, twin.short);
}

const silent = (config, how = {}) => assert.deepEqual(describe(config), describe(chart({}, how)));

test("a window that hides categories says which are shown", () => {
  gains(chart({ min: 2021 }), paragraphFor('"2021" to "2023"'));
  gains(chart({ max: 2021 }), paragraphFor('"2019" to "2021"'));
  gains(chart({ min: 2020, max: 2022 }), paragraphFor('"2020" to "2022"'));
  gains(chart({ min: "2021" }), paragraphFor('"2021" to "2023"'));
});

test("one category shown is named once", () => {
  gains(chart({ min: 2022.5 }), paragraphFor('"2023"'));
});

test("an end set on the only category shown says nothing", () => {
  silent(chart({ min: 2023 }));
  silent(chart({ max: 2019 }));
  silent(chart({ min: 2023, max: 2030 }));
});

test("falling names are given in the order the words take them", () => {
  const labels = YEARS.slice().reverse();
  gains(chart({ min: 2021 }, { labels }), paragraphFor('"2023" to "2021"', "year", '"2023" to "2019"'), { labels });
});

test("names that are not years are categories", () => {
  const labels = ["1", "2", "3", "4", "5"];
  gains(chart({ min: 3 }, { labels }), paragraphFor('"3" to "5"', "category", '"1" to "5"'), { labels });
});

test("a horizontal chart, an area chart and a chart with two series say it once", () => {
  gains(chart({ min: 2021 }, { horizontal: true }), paragraphFor('"2021" to "2023"'), { horizontal: true });
  gains(chart({ min: 2021 }, { ds: { fill: true } }), paragraphFor('"2021" to "2023"'), { ds: { fill: true } });
  const more = [{ label: "T", data: [5, 4, 3, 2, 1], borderColor: "#c65300", backgroundColor: "#c65300" }];
  const got = unescaped(described(chart({ min: 2021 }, { more })).detailed);
  assert.equal(got.split("The picture shows only").length, 2);
});

test("nothing is said of a window that hides nothing, hides everything or hides a middle run", () => {
  silent(chart({}));
  silent(chart({ min: 2019 }));
  silent(chart({ min: 2030 }));
  const labels = ["2023", "2019", "2021", "2020", "2022"];
  silent(chart({ min: 2021 }, { labels }), { labels });
});

test("only a min or max that reads as a number on the scale itself counts", () => {
  silent(chart({ suggestedMin: 2021 }));
  silent(chart({ min: "abc" }));
  silent(chart({ min: "abc", max: 2021 }));
  silent(chart({ min: 2023, max: 2021 }));
  silent(chart({ min: 2021, max: 2021 }));
});

test("a padded scale says nothing: bars, and offset", () => {
  silent(chart({ min: 2021 }, { type: "bar" }), { type: "bar" });
  silent(chart({ min: 2021, offset: false }, { type: "bar" }), { type: "bar" });
  silent(chart({ min: 2021 }, { ds: { type: "bar" } }), { ds: { type: "bar" } });
  silent(chart({ min: 2021, offset: true }));
  silent(chart({ min: 2021 }, { options: { scale: { offset: true } } }), { options: { scale: { offset: true } } });
});

test("other ways the picture may differ from the window say nothing", () => {
  const second = { ds: { xAxisID: "x2" } };
  silent(chart({ min: 2021 }, second), second);
  const shared = { options: { scale: { max: 2022 } } };
  silent(chart({ min: 2021 }, shared), shared);
  const log = { ds: { data: [10, 20, 0, 40, 50] }, options: { scales: { y: { type: "logarithmic" } } } };
  assert.equal(JSON.stringify(describe(chart({ min: 2021 }, log))).includes("The picture shows only"), false);
});

test("a left-out name within one twentieth of the window's width says nothing", () => {
  silent(chart({ min: 2021.001 }));
  silent(chart({ min: 2021.02 }));
  gains(chart({ min: 2021.2 }), paragraphFor('"2022" to "2023"'));
});

test("a missing value says nothing", () => {
  for (const data of [[10, null, 30, 40, 50], [10, 20], [10, 20, 30, 40, 50, 60]]) {
    const got = describe(chart({ min: 2021 }, { ds: { data } }));
    assert.equal(JSON.stringify(got).includes("The picture shows only"), false, String(data));
  }
});

test("an unset end that something can widen says nothing", () => {
  for (const extra of [{ suggestedMax: 3000 }, { grace: 1000 }, { beginAtZero: true }, { ticks: { stepSize: 1000 } }]) {
    silent(chart({ min: 2021, ...extra }));
  }
  silent(chart({ min: 2020, max: 2022, grace: 1000 }));
  gains(chart({ min: 2020, max: 2022, suggestedMax: 3000 }), paragraphFor('"2020" to "2022"'));
});

test("a point large enough to show past the edge says nothing", () => {
  // A point's reach is its radius and its border of 1.
  const small = { pointRadius: 11 };
  gains(chart({ min: 2021 }, { ds: small }), paragraphFor('"2021" to "2023"'), { ds: small });
  const big = { pointRadius: 12 };
  silent(chart({ min: 2021 }, { ds: big }), { ds: big });
});
