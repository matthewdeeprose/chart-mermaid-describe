// A bubble chart is described as the scatter chart of its points is, with "bubble" for "scatter" and "bubbles" for "points", and
// each bubble's size told: its `_rRaw` where every point has one, its `r` where none has.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const AXES = { x: { title: { display: true, text: "Spend" } }, y: { title: { display: true, text: "Sales" } } };
const POINTS = [
  { x: 10, y: 120 },
  { x: 15, y: 140 },
  { x: 20, y: 190 },
  { x: 25, y: 210 },
];
const sized = (sizes, extra) => POINTS.map((p, i) => ({ ...p, r: sizes[i], ...(extra ? extra[i] : {}) }));
const SIZES = [4, 6, 9, 7];
const chart = (data, { type = "bubble", scales = AXES, options = {}, ds = {} } = {}) => ({
  type,
  data: { datasets: [{ label: "Staff", data, backgroundColor: "rgba(200,0,0,0.4)", borderColor: "#c00", ...ds }] },
  options: { plugins: { title: { display: true, text: "Chart Title" } }, scales, ...options },
});
const two = (first = sized(SIZES), second = [{ x: 12, y: 130, r: 5 }, { x: 22, y: 200, r: 12 }]) => {
  const config = chart(first);
  config.data.datasets.push({ label: "Sites", data: second, backgroundColor: "rgba(0,0,200,0.4)", borderColor: "#00c" });
  return config;
};
const described = (config) => {
  const got = describe(config);
  assert.equal(got.supported, true, got.reason);
  return got;
};
const REFUSED = { supported: false, reason: "unsupported-type-bubble" };

const MEANING = "<p>The size of each bubble shows a third value, which the chart does not name. A bigger bubble means a bigger value.</p>";
const item = (text) => `<li>${text}</li>`;

/** The bubble words with everything a bubble adds taken out, and "bubble" put back to "point" and "scatter". */
function asScatter(html) {
  return html
    .replace(new RegExp(`${MEANING}\\n?`), "")
    .replace(/<li>(?:The largest bubble|The smallest bubble|Every bubble has the same size|The bubble has size|[A-Z][a-z]+ bubbles share)[^\n]*<\/li>\n?/, "")
    .replace(/<th scope="col">Bubble size<\/th>/, "")
    .replace(/(<tr><th scope="row">\d+<\/th>(?:<td>[^<]*<\/td>)*?)<td>[^<]*<\/td>(<\/tr>)/g, "$1$2")
    .replace(/, sizes from [^.]+(?:\.\d+)?\./g, ".")
    .replace(/A bubble chart/g, "A scatter chart")
    .replace(/bubble/g, "point");
}

test("bubble: the ruled chart says the ruled sentences", () => {
  const got = described(chart(sized(SIZES)));
  assert.equal(got.short, 'A bubble chart titled "Chart Title" plotting "Sales" against "Spend", with four bubbles.');
  assert.ok(got.detailed.includes('A bubble chart titled "Chart Title" with four bubbles. Each bubble is placed by two numbers'), got.detailed);
  assert.ok(got.detailed.includes(MEANING), got.detailed);
  assert.ok(got.detailed.includes(item('The largest bubble is at "Spend" 20, "Sales" 190, with size 9. The smallest is at "Spend" 10, "Sales" 120, with size 4.')), got.detailed);
  assert.match(got.detailed, /<th scope="col">Sales<\/th><th scope="col">Bubble size<\/th>/);
  assert.match(got.detailed, /<th scope="row">3<\/th><td>20<\/td><td>190<\/td><td>9<\/td>/);
});

test("bubble: apart from what it adds, the words are the scatter's", () => {
  const scatter = described(chart(POINTS, { type: "scatter" }));
  const bubble = described(chart(sized(SIZES)));
  assert.equal(asScatter(bubble.detailed), scatter.detailed);
  assert.equal(bubble.short.replace("A bubble", "A scatter").replace("bubbles", "points"), scatter.short);
});

test("bubble: the size is _rRaw where every point has one", () => {
  const raw = [4, 6, 9, 7].map((_rRaw) => ({ _rRaw }));
  const got = described(chart(sized([6, 27.5, 40, 32.3], raw)));
  assert.deepEqual(got, described(chart(sized(SIZES))));
});

test("bubble: two series name the series of each extreme and give each series its sizes", () => {
  const got = described(two());
  assert.ok(got.detailed.includes('The largest bubble is in "Sites", at "Spend" 22, "Sales" 200, with size 12.'), got.detailed);
  assert.ok(got.detailed.includes('The smallest is in "Staff", at "Spend" 10'), got.detailed);
  assert.ok(got.detailed.includes('"Staff": four bubbles, x from 10 to 25, y from 120 to 210, sizes from 4 to 9.'), got.detailed);
  assert.ok(got.detailed.includes('with six bubbles in two series'), got.detailed);
});

test("bubble: shared and equal sizes, one bubble, and untitled axes", () => {
  const has = (config, words) => assert.ok(described(config).detailed.includes(words), words);
  has(chart(sized([4, 9, 9, 7])), '<li>Two bubbles share the largest size, 9. The smallest is at "Spend" 10, "Sales" 120, with size 4.</li>');
  has(chart(sized([4, 4, 9, 7])), "with size 9. Two bubbles share the smallest size, 4.</li>");
  has(chart(sized([8, 8, 8, 8])), "<li>Every bubble has the same size, 8.</li>");
  has(chart([{ x: 10, y: 120, r: 4 }]), "<li>The bubble has size 4.</li>");
  has(chart(sized(SIZES), { scales: {} }), "<li>The largest bubble is at x 20, y 190, with size 9. The smallest is at x 10, y 120, with size 4.</li>");
});

test("bubble: a size that cannot be told leaves the chart refused", () => {
  const cases = {
    "no r": POINTS,
    "one r missing": sized([4, undefined, 9, 7]),
    "r of 0": sized([4, 0, 9, 7]),
    "r negative": sized([4, -6, 9, 7]),
    "r a string": sized(["4", "6", "9", "7"]),
    "r a function": sized([4, () => 6, 9, 7]),
    "r not finite": sized([4, Infinity, 9, 7]),
    "data as arrays": [[10, 120, 4], [15, 140, 6]],
    "_rRaw on some points only": sized(SIZES, [{ _rRaw: 4 }, {}, { _rRaw: 9 }, { _rRaw: 7 }]),
    "_rRaw of 0": sized(SIZES, [{ _rRaw: 0 }, { _rRaw: 6 }, { _rRaw: 9 }, { _rRaw: 7 }]),
    "a larger _rRaw drawn smaller": sized([40, 6], [{ _rRaw: 4 }, { _rRaw: 9 }]).slice(0, 2),
    "equal _rRaw drawn unequal": sized([5, 6], [{ _rRaw: 4 }, { _rRaw: 4 }]).slice(0, 2),
  };
  for (const [name, data] of Object.entries(cases)) assert.deepEqual(describe(chart(data)), REFUSED, name);
  assert.deepEqual(describe(chart(sized(SIZES), { ds: { type: "scatter" } })), REFUSED, "a scatter series");
});

test("bubble: what a scatter chart is refused for keeps its own reason", () => {
  const scales = { x: AXES.x, y: { ...AXES.y, min: 150 } };
  assert.deepEqual(describe(chart(sized(SIZES), { scales })), { supported: false, reason: "invalid-config" });
  assert.deepEqual(describe(chart(sized(SIZES), { ds: { hidden: true } })), { supported: false, reason: "hidden-series" });
});

test("bubble: no radius setting and no showLine changes a word", () => {
  const plain = described(chart(sized(SIZES)));
  const variants = [
    chart(sized(SIZES), { ds: { radius: 0, pointRadius: 0 } }),
    chart(sized(SIZES), { options: { elements: { point: { radius: 0 } } } }),
    chart(sized(SIZES), { options: { datasets: { bubble: { pointRadius: 0 } } } }),
    chart(sized(SIZES), { options: { showLine: true } }),
    chart(sized(SIZES), { ds: { showLine: true } }),
  ];
  for (const config of variants) assert.deepEqual(described(config), plain);
});

test("bubble: a warning speaks of bubbles", () => {
  const got = described(chart(sized([4, 0.5, 9, 7])));
  assert.ok(got.warnings.some((w) => w.sentence === 'The picture does not show some bubbles of "Staff".'), JSON.stringify(got.warnings));
});

test("bubble: rows that are not bubbles are counted as such, and shared spots and one x value are said of bubbles", () => {
  const gapped = described(chart([...sized(SIZES), { x: 30, y: null, r: 3 }]));
  assert.ok(gapped.detailed.includes("One more row has no y value, so it is not a bubble."), gapped.detailed);
  assert.match(gapped.detailed, /<th scope="row">5<\/th><td>30<\/td><td>no value<\/td><td>3<\/td>/);
  const stacked = described(chart([{ x: 1, y: 1, r: 3 }, { x: 1, y: 1, r: 5 }]));
  assert.ok(stacked.detailed.includes("Some bubbles share a spot"), stacked.detailed);
  assert.ok(stacked.detailed.includes("Both bubbles have the x value 1"), stacked.detailed);
});

test("bubble: axes titled alike are called x and y in the largest and smallest line", () => {
  const same = { title: { display: true, text: "Value" } };
  const got = described(chart(sized(SIZES), { scales: { x: same, y: same } }));
  assert.ok(got.detailed.includes("The largest bubble is at x 20, y 190, with size 9. The smallest is at x 10, y 120, with size 4."), got.detailed);
});

test("bubble: an axis titled like the size column is told apart from it", () => {
  const got = described(chart(sized(SIZES), { scales: { x: AXES.x, y: { title: { display: true, text: "Bubble size" } } } }));
  const headers = [...got.detailed.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((m) => m[1]);
  assert.equal(headers.length, 4, headers.join(" | "));
  assert.equal(new Set(headers).size, 4, headers.join(" | "));
});
