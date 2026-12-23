// Pie and doughnut options, second round (CD-114d, answering CD-113d's findings D1 to D9 and owner rulings 1 to 3 of register 393).
// What the words may rely on is what Chart.js 4.5.1 draws, measured in a browser (the CD-114d measurement folder in the mp-73
// repository). An option whose value hides, cuts, moves or closes a segment is refused as `unsupported-pie-option`; the words
// themselves are unchanged. Every place Chart.js reads an option from is checked, not only the one that wins, and an accessor
// is refused because Chart.js may read it more often than the words do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const PIE_OPTION = { supported: false, reason: "unsupported-pie-option" };
const DOUGHNUT_REFUSED = { supported: false, reason: "unsupported-type-doughnut" };
const PARTIAL_CIRCLE = { supported: false, reason: "partial-circle" };
const LABELS = ["Red", "Blue", "Yellow"];

// A config with `value` set for `name` at `place`. Each place is how Chart.js 4.5.1 reaches an option (measured):
const PLACES = {
  own: (t, n, v) => ({ dataset: { [n]: v } }),
  nested: (t, n, v) => ({ dataset: { datasets: { [t]: { [n]: v } } } }),
  nestedElement: (t, n, v) => ({ dataset: { datasets: { [t]: { elements: { arc: { [n]: v } } } } } }),
  datasetElement: (t, n, v) => ({ dataset: { elements: { arc: { [n]: v } } } }),
  optionsDataset: (t, n, v) => ({ options: { datasets: { [t]: { [n]: v } } } }),
  optionsDatasetElement: (t, n, v) => ({ options: { datasets: { [t]: { elements: { arc: { [n]: v } } } } } }),
  options: (t, n, v) => ({ options: { [n]: v } }),
  optionsElement: (t, n, v) => ({ options: { elements: { arc: { [n]: v } } } }),
};
const CONTROLLER = ["own", "nested", "optionsDataset", "options"];
const EVERY = Object.keys(PLACES);
// Where Chart.js reads each option (the same table the library holds).
const READ_AT = {
  cutout: CONTROLLER,
  circumference: CONTROLLER,
  rotation: CONTROLLER,
  radius: CONTROLLER,
  clip: CONTROLLER,
  weight: ["own"],
  spacing: EVERY,
  offset: EVERY,
  borderWidth: EVERY,
  circular: EVERY,
  backgroundColor: ["own", "options", "optionsElement"],
};

function config(type, name, value, place, extra = {}) {
  const parts = place === undefined ? {} : PLACES[place](type, name, value);
  return {
    type,
    data: { labels: LABELS.slice(), datasets: [{ data: [50, 30, 20], ...parts.dataset, ...extra.dataset }] },
    options: { ...parts.options, ...extra.options },
  };
}
const verdict = (c) => {
  const result = lib.chartjs.describe(c);
  return result.supported ? { supported: true, word: /^A (\w+) chart/.exec(result.short)[1] } : result;
};

// ---- D1, D2: the two ends of the hole (owner ruling 2) -------------------------------------------------------------

test("a hole from 5% to 95% is a doughnut; above 0 and below 5, and above 95 and below 100, are refused and never called a pie", () => {
  for (const cutout of ["5%", "5.0%", "5.1%", "50%", "94.9%", "95%", " 95 %"]) {
    assert.deepEqual(verdict(config("doughnut", "cutout", cutout, "options")), { supported: true, word: "doughnut" }, cutout);
    assert.deepEqual(verdict(config("pie", "cutout", cutout, "options")), { supported: true, word: "doughnut" }, "pie " + cutout);
  }
  for (const cutout of ["0.0000001%", "0.1%", ".5%", "+0.5%", "1%", "4.99%", "95.01%", "96%", "98.5%", "99%", "99.9%", "99.99999%"]) {
    assert.deepEqual(verdict(config("doughnut", "cutout", cutout, "options")), DOUGHNUT_REFUSED, cutout);
    assert.deepEqual(verdict(config("pie", "cutout", cutout, "options")), DOUGHNUT_REFUSED, "pie " + cutout);
  }
  // 0 and "0%" stay a pie.
  for (const cutout of [0, "0", "0%", "-5%", "0.0%"]) assert.deepEqual(verdict(config("doughnut", "cutout", cutout, "options")), { supported: true, word: "pie" }, String(cutout));
});

test("a ring thinner than 5% of the chart's radius is refused: the radius and the hole are taken together", () => {
  const ring = (radius, cutout) => verdict(config("doughnut", "radius", radius, "options", { options: { cutout } }));
  assert.deepEqual(ring("100%", "95%"), { supported: true, word: "doughnut" }, "5% wide, the thinnest at full size");
  assert.deepEqual(ring("10%", "50%"), { supported: true, word: "doughnut" }, "5% wide, the thinnest at the smallest radius");
  assert.deepEqual(ring("50%", "95%"), DOUGHNUT_REFUSED, "2.5% wide");
  assert.deepEqual(ring("10%", "60%"), DOUGHNUT_REFUSED, "4% wide");
  assert.deepEqual(ring("20%", "80%"), DOUGHNUT_REFUSED, "4% wide");
  // A whole disc has no ring to measure.
  assert.deepEqual(verdict(config("pie", "radius", "10%", "options")), { supported: true, word: "pie" });
});

// ---- D3: the dataset's own datasets.<type> entry, and which place wins ---------------------------------------------

test("the cutout is read from the dataset's own datasets.<type> entry, and the first place that sets it wins (measured order)", () => {
  assert.equal(verdict(config("pie", "cutout", "50%", "nested")).word, "doughnut");
  assert.equal(verdict(config("doughnut", "cutout", 0, "nested")).word, "pie");
  const order = ["own", "nested", "optionsDataset", "options"];
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      // The earlier place says 60% (a ring), the later says 0 (a whole disc), and the reverse.
      const ringFirst = config("doughnut", "cutout", "60%", order[i], {});
      const later = PLACES[order[j]]("doughnut", "cutout", 0);
      assert.equal(verdict(merge(ringFirst, later)).word, "doughnut", `${order[i]} beats ${order[j]}`);
      const discFirst = config("doughnut", "cutout", 0, order[i], {});
      const laterRing = PLACES[order[j]]("doughnut", "cutout", "60%");
      assert.equal(verdict(merge(discFirst, laterRing)).word, "pie", `${order[i]} beats ${order[j]}, reversed`);
    }
  }
  // Not read by Chart.js: the other type's entry, and every elements.arc place (measured).
  assert.equal(verdict(config("doughnut", "cutout", 0, "nested", {})).word, "pie");
  assert.deepEqual(verdict({ type: "doughnut", data: { labels: LABELS, datasets: [{ data: [50, 30, 20], datasets: { pie: { cutout: 0 } } }] } }), { supported: true, word: "doughnut" });
  for (const place of ["nestedElement", "datasetElement", "optionsDatasetElement", "optionsElement"]) {
    assert.deepEqual(verdict(config("doughnut", "cutout", 0, place)), { supported: true, word: "doughnut" }, place);
    assert.deepEqual(verdict(config("pie", "cutout", "50%", place)), { supported: true, word: "pie" }, place);
  }
  // null stops the search and draws a whole disc.
  assert.equal(verdict(merge(config("doughnut", "cutout", null, "nested"), PLACES.options("doughnut", "cutout", "20%"))).word, "pie");
});

// Lay a second place's parts over a config (the options and the dataset are merged one level down, as the places need).
function merge(base, parts) {
  const out = structuredClone(base);
  const deep = (to, from) => {
    for (const [k, v] of Object.entries(from)) {
      if (v !== null && typeof v === "object" && !Array.isArray(v) && to[k] !== null && typeof to[k] === "object") deep(to[k], v);
      else to[k] = v;
    }
  };
  if (parts.options) deep(out.options, parts.options);
  if (parts.dataset) deep(out.data.datasets[0], parts.dataset);
  return out;
}

// ---- D7, D8: a part circle, in every place, and null ---------------------------------------------------------------

test("a half circle is refused as partial-circle in every place Chart.js reads it, for pies and doughnuts alike (owner ruling 3)", () => {
  for (const type of ["pie", "doughnut"]) {
    for (const place of CONTROLLER) {
      for (const value of [180, 90, 270, 720, 0, "360", -360, null]) {
        assert.deepEqual(verdict(config(type, "circumference", value, place)), PARTIAL_CIRCLE, `${type} ${place} ${String(value)}`);
      }
      assert.deepEqual(verdict(config(type, "circumference", 360, place)), { supported: true, word: type }, `${type} ${place} 360`);
    }
    // Places Chart.js does not read for circumference: described as the whole circle it is (measured).
    for (const place of ["nestedElement", "datasetElement", "optionsDatasetElement", "optionsElement"]) {
      assert.equal(verdict(config(type, "circumference", 180, place)).supported, true, `${type} ${place}`);
    }
  }
});

test("the first place that sets circumference decides, and null decides too", () => {
  const over = (first, second, value, over) => verdict(merge(config("doughnut", "circumference", value, first), PLACES[second]("doughnut", "circumference", over)));
  assert.deepEqual(over("own", "options", 360, 180), { supported: true, word: "doughnut" }, "dataset 360 beats options 180");
  assert.deepEqual(over("own", "options", 180, 360), PARTIAL_CIRCLE, "dataset 180 beats options 360");
  assert.deepEqual(over("nested", "optionsDataset", 360, 180), { supported: true, word: "doughnut" });
  assert.deepEqual(over("own", "nested", 360, 180), { supported: true, word: "doughnut" }, "the dataset beats its own datasets entry");
  assert.deepEqual(over("own", "options", null, 180), PARTIAL_CIRCLE, "dataset null over options 180 draws no arc");
  assert.deepEqual(over("optionsDataset", "options", 360, 180), { supported: true, word: "doughnut" });
  assert.deepEqual(over("options", "optionsDataset", 360, 180), PARTIAL_CIRCLE, "options.datasets beats options");
});

// ---- D5, D6, D9: options that hide, cut, move or close segments ----------------------------------------------------

const SAFE_AND_UNSAFE = {
  rotation: { type: "doughnut", safe: [0, 90, -90, 360, 720, 1e6, -1e6], unsafe: ["abc", "90", NaN, Infinity, null, true, 1e9, [90]] },
  radius: { type: "pie", safe: ["10%", "50%", "99.5%", "100%", "12.5%"], unsafe: [0, "0%", "1%", "9.9%", "101%", "150%", 60, 149, "abc", null, -10, "-10%", true, false, "", "50 %", "+50%", "50% ", () => "50%"] },
  // CD-164-2 (register 494, ruling 494-2): `unsafe` values are still refused, because the words cannot trust them. `shown` values only change what the
  // picture shows (nothing drawn, a gap or border past the limit, straight edges, a cut): they are described, with the warning named.
  weight: { type: "doughnut", safe: [1, 2, 0.001, 1e9], unsafe: [NaN, Infinity, true, false, [1]], shown: { warning: "series-not-seen:0", values: [0, -1, null, "abc", "2", ""] } },
  // CD-166 (ruling 498-1; CD-165 T11): a spacing, offset or border width past its limit, and a negative clip, are described with NO warning (`warning: null`): CD-165
  // looked at each and it was a plain pie. A weight that draws nothing, a straight-edged circle and a clip too large for a canvas still warn: those surely hide.
  spacing: { type: "doughnut", safe: [0, 1, 10, 20, [0, 10, 20]], unsafe: [-10, "10", null, true, "abc", NaN, []], shown: { warning: null, values: [20.5, 21, 50, 200, [0, 21]] } },
  offset: { type: "doughnut", safe: [0, 5, 20, [0, 20, 0], [10]], unsafe: [-10, "20", null, "abc", NaN, []], shown: { warning: null, values: [20.5, 21, 100, 200, [0, 200, 0], [200, 0, 0]] } },
  borderWidth: { type: "doughnut", safe: [0, 1, 2, 4, [1, 4, 2]], unsafe: [-2, "8", "abc", null, NaN, []], shown: { warning: null, values: [4.5, 5, 8, 16, 80, [2, 40, 2]] } },
  circular: { type: "doughnut", safe: [true], unsafe: [null, 0, 1, "false", "true"], shown: { warning: "segments-straight:", values: [false] } },
  clip: { type: "doughnut", safe: [0, 10, false, null, -1, -4, { left: 0, top: 5, right: 0, bottom: 0 }, {}], unsafe: ["abc", true, { left: "5" }, { diagonal: 1 }, []], shown: { warning: "marks-outside:0", values: [-5, -100, { left: -100 }] } },
  backgroundColor: {
    type: "doughnut",
    // CD-118: "none" and "abc" moved from safe to unsafe when the fill was moved onto the shared colour reader, which cannot read
    // them; owner ruling 1 refuses a colour the library cannot read.
    safe: ["#ff0000", "#f00", "red", "rgb(255,0,0)", "rgba(255,0,0,0.5)", "rgba(255, 99, 132, 0.2)", "rgb(255 0 0 / 50%)", "#ff000080", "hsl(0 100% 50% / 0.5)", ["#f00", "#00f", "#ff0"], null],
    // Since CD-164 (register 492) none of these is refused: a fill the picture does not show is described with a warning, and one the reader
    // cannot read with none. They are listed in FILLS_NOT_SHOWN below and pinned by the test that follows the loop.
    unsafe: [],
  },
};

// The fills that were refused as unsafe before CD-164 (register 492), now described.
const FILLS_NOT_SHOWN = [
  "none", "abc",
  "transparent", " transparent ", "TRANSPARENT", "rgba(255,0,0,0)", "rgba(255, 0, 0, 0.0)", "rgba(255,0,0,0.01)", "rgba(255,0,0,0.04)", "RGBA(255,0,0,0)", "#ff000000", "#f000", "#ff000001",
  "rgb(255 0 0 / 0)", "rgb(255 0 0 / 0%)", "rgb(255 0 0 / 4%)", "rgb(255 0 0 / none)", "hsl(0 100% 50% / 0)", "hsla(0,100%,50%,0)", "color(srgb 1 0 0 / 0)", "oklch(0.6 0.2 30 / 0)",
  ["#f00", "transparent", "#ff0"], ["#f00", "#00f", "rgba(0,0,0,0)"], () => "#f00",
];

for (const [name, { type, safe, unsafe, shown }] of Object.entries(SAFE_AND_UNSAFE)) {
  test(`${name}: refused as unsupported-pie-option at every place Chart.js reads it, described at the values the words can trust, and with a warning where it only changes what is shown`, () => {
    const plain = lib.chartjs.describe(config(type));
    for (const place of READ_AT[name]) {
      for (const value of unsafe) assert.deepEqual(verdict(config(type, name, value, place)), PIE_OPTION, `${place} ${String(value)}`);
      for (const value of safe) assert.equal(verdict(config(type, name, value, place)).supported, true, `${place} ${JSON.stringify(value)}`);
      for (const value of (shown && shown.values) || []) {
        const got = lib.chartjs.describe(config(type, name, value, place));
        assert.equal(got.supported, true, `${place} ${JSON.stringify(value)}: described`);
        assert.deepEqual((got.warnings || []).map((w) => `${w.kind}:${w.series ?? ""}`), shown.warning === null ? [] : [shown.warning], `${place} ${JSON.stringify(value)}: its warning`);
        const words = got.dataOnly || got;
        assert.deepEqual({ short: words.short, shortHTML: words.shortHTML, detailed: words.detailed }, { short: plain.short, shortHTML: plain.shortHTML, detailed: plain.detailed }, `${place} ${JSON.stringify(value)}: its data words`);
      }
    }
  });
}

test("a fill the picture does not show is described with a warning, and a fill the reader cannot read with none (register 492)", () => {
  const { readColourAlpha, markIsBelowFloor } = lib.chartjsRead;
  // One colour for every segment now carries a same-colour warning (CD-164-2, register 494), so the plain chart's data words are read from `dataOnly`.
  const plainChart = lib.chartjs.describe(config("doughnut", "backgroundColor", "#f00", "own"));
  const plain = plainChart.dataOnly || plainChart;
  const kindsOf = (got) => (got.warnings || []).map((w) => `${w.kind}:${w.item ?? ""}`);
  for (const place of READ_AT.backgroundColor) {
    for (const value of FILLS_NOT_SHOWN) {
      const got = lib.chartjs.describe(config("doughnut", "backgroundColor", value, place));
      assert.equal(got.supported, true, `${place} ${String(value)}: described`);
      const list = Array.isArray(value) ? value : [value];
      const alphas = list.map((fill) => (typeof fill === "string" ? readColourAlpha(fill) : null));
      const dataWords = got.dataOnly || got;
      assert.deepEqual({ short: dataWords.short, detailed: dataWords.detailed }, { short: plain.short, detailed: plain.detailed }, `${place} ${String(value)}: the data words`);
      if (alphas.some((alpha) => alpha === null)) assert.deepEqual(kindsOf(got), [], `${place} ${String(value)}: a colour the reader cannot read has no warning`);
      else if (list.length === 1) assert.deepEqual(kindsOf(got), ["ring-fills-not-seen:"], `${place} ${String(value)}: the ring is outlines`);
      else assert.deepEqual(kindsOf(got), alphas.map((alpha, item) => (markIsBelowFloor(alpha) ? `segment-not-seen:${item}` : null)).filter(Boolean), `${place} ${String(value)}: the segments not seen`);
    }
  }
  assert.equal(lib.chartjs.describe(config("doughnut", "backgroundColor", "transparent", "own")).warnings[0].sentence, "The picture draws the doughnut's segments as outlines only.");
});

test("an option at a place Chart.js does not read for it is not refused (measured), and an unsafe value anywhere it IS read still is", () => {
  // weight is read from the dataset only: options.weight and options.datasets.<type>.weight draw the normal picture.
  for (const place of ["optionsDataset", "options", "optionsElement", "nested"]) assert.equal(verdict(config("doughnut", "weight", 0, place)).supported, true, place);
  // clip is not read from an elements.arc place.
  for (const place of ["nestedElement", "datasetElement", "optionsDatasetElement", "optionsElement"]) assert.equal(verdict(config("doughnut", "clip", -100, place)).supported, true, place);
  // backgroundColor is read from the dataset, options and options.elements.arc only.
  for (const place of ["nested", "nestedElement", "datasetElement", "optionsDataset", "optionsDatasetElement"]) assert.equal(verdict(config("doughnut", "backgroundColor", "transparent", place)).supported, true, place);
  // Not the winner, still refused where the words cannot trust the value: a safe value at one place does not excuse an unsafe one at another.
  assert.deepEqual(verdict(merge(config("doughnut", "spacing", 5, "own"), PLACES.options("doughnut", "spacing", -10))), PIE_OPTION);
  // A value that only changes the picture, at a place that does not win, changes nothing: described, with no warning (CD-164-2, register 494). Where it wins, it warns.
  const plain = lib.chartjs.describe(config("doughnut"));
  assert.deepEqual(lib.chartjs.describe(merge(config("doughnut", "spacing", 5, "own"), PLACES.options("doughnut", "spacing", 200))), plain, "an oversized spacing that does not win");
  // CD-166 (ruling 498-1): and one that wins is described with no warning either (it was told as oversized). A weight of 0 that wins still warns.
  const wins = lib.chartjs.describe(merge(config("doughnut", "spacing", 200, "own"), PLACES.options("doughnut", "spacing", 5)));
  assert.equal(wins.warnings, undefined, "an oversized spacing that wins: no warning");
  const weightWins = lib.chartjs.describe(merge(config("doughnut", "weight", 0, "own"), PLACES.options("doughnut", "weight", 1)));
  assert.deepEqual((weightWins.warnings || []).map((w) => w.kind), ["series-not-seen"], "a weight of 0 that wins still says the doughnut is not shown");
});

test("layout.padding is described with an oversized warning when it leaves no room, refused when it cannot be read, and described when small, as a number or by edge", () => {
  // CD-118: padding is now read as every type reads it (chartjs-read.js readPadding), and its limit is the shared LIMITS.PADDING. CD-164-3 (register 495):
  // a padding over the limit is described with an oversized warning (the pie's own rule, a negative padding, stays); one the shared reader cannot read is
  // `invalid-config`. Chart.js reads null as 0 and ignores a side it does not know (measured, CD-117s), so both are described. A
  // negative padding is the doughnut draft's own refusal and stays.
  const limit = lib.chartjsRead.LIMITS.PADDING;
  const INVALID = { supported: false, reason: "invalid-config" };
  const padded = (padding) => verdict(config("doughnut", "layout", { padding }, "options"));
  for (const padding of [0, 10, 20, limit, { top: 10, left: 20 }, { x: 5, y: 5 }, {}, null, { diagonal: 1 }]) assert.equal(padded(padding).supported, true, JSON.stringify(padding));
  for (const padding of [limit + 0.5, limit + 1, 100, 200, 1000, { top: 200 }, { left: 100, right: 100 }, { top: 150, bottom: 150 }]) {
    const got = lib.chartjs.describe(config("doughnut", "layout", { padding }, "options"));
    assert.equal(got.supported, true, String(JSON.stringify(padding)));
    // CD-166 (ruling 498-1; CD-165 T11: a pie with 26 pixels round it is a plain pie): described, with no warning (CD-164-3 told it as oversized).
    assert.equal(got.warnings, undefined, String(JSON.stringify(padding)));
  }
  for (const padding of ["10", true, { top: "10" }, [10], () => 10]) {
    assert.deepEqual(padded(padding), INVALID, String(JSON.stringify(padding)));
  }
  assert.deepEqual(padded(-10), PIE_OPTION, "-10");
  assert.equal(lib.chartjs.describe({ type: "doughnut", data: { labels: LABELS, datasets: [{ data: [50, 30, 20] }] }, options: { layout: {} } }).supported, true);
  // CD-118: Chart.js 4.5.1 throws on `layout: null` (measured, CD-117s), and the shared check refuses it for every type.
  assert.deepEqual(lib.chartjs.describe({ type: "doughnut", data: { labels: LABELS, datasets: [{ data: [50, 30, 20] }] }, options: { layout: null } }), INVALID);
});

test("a segment with a transparent colour is described with a warning naming that segment, and an entry past the data names none (register 492)", () => {
  const warned = (colours) => (lib.chartjs.describe(config("doughnut", "backgroundColor", colours, "own")).warnings || []).map((w) => `${w.kind}:${w.item}`);
  for (const index of [0, 1, 2]) {
    const colours = ["#f00", "#00f", "#ff0"];
    colours[index] = "transparent";
    assert.deepEqual(warned(colours), [`segment-not-seen:${index}`], "segment " + index);
  }
  // A transparent entry past the data is never drawn, so it is no segment the picture lacks: described, with no warning (it used to be refused as wider than the picture).
  assert.deepEqual(lib.chartjs.describe(config("doughnut", "backgroundColor", ["#f00", "#00f", "#ff0", "transparent"], "own")), lib.chartjs.describe(config("doughnut", "backgroundColor", ["#f00", "#00f", "#ff0"], "own")));
});

test("the library's own examples' options are not refused: a border of 1 or 2, an opaque fill, a position and a title", () => {
  const described = lib.chartjs.describe({
    type: "doughnut",
    data: { labels: ["Red", "Blue", "Yellow"], datasets: [{ label: "Votes", data: [12, 19, 3], backgroundColor: ["rgb(255, 99, 132)", "rgb(54, 162, 235)", "rgb(255, 205, 86)"], borderWidth: 1, hoverOffset: 4 }] },
    options: { responsive: true, plugins: { legend: { position: "top" }, title: { display: true, text: "Votes" } } },
  });
  assert.equal(described.supported, true);
  assert.match(described.short, /^A doughnut chart titled "Votes"/);
});

// ---- D4: an accessor is never run, and the config is read once -----------------------------------------------------

function withAccessor(type, name, place, counter) {
  const c = config(type, name, "PLACEHOLDER", place);
  const holders = {
    own: () => c.data.datasets[0],
    nested: () => c.data.datasets[0].datasets[type],
    nestedElement: () => c.data.datasets[0].datasets[type].elements.arc,
    datasetElement: () => c.data.datasets[0].elements.arc,
    optionsDataset: () => c.options.datasets[type],
    optionsDatasetElement: () => c.options.datasets[type].elements.arc,
    options: () => c.options,
    optionsElement: () => c.options.elements.arc,
  };
  const holder = holders[place]();
  delete holder[name];
  Object.defineProperty(holder, name, { enumerable: true, configurable: true, get: () => (counter.reads++, "50%") });
  return c;
}

test("a getter on an option is refused and never run, at every place it is read (a cutout that answers differently each time was UNCLEAR)", () => {
  const reasons = { cutout: DOUGHNUT_REFUSED, circumference: PARTIAL_CIRCLE };
  for (const [name, places] of Object.entries(READ_AT)) {
    for (const place of places) {
      const counter = { reads: 0 };
      const result = verdict(withAccessor("doughnut", name, place, counter));
      assert.deepEqual(result, reasons[name] || PIE_OPTION, `${name} at ${place}`);
      assert.equal(counter.reads, 0, `${name} at ${place}: the getter ran`);
    }
  }
  // The getter D4 reported, answering "50%" then 0.
  let n = 0;
  const c = config("doughnut", undefined, undefined, undefined);
  Object.defineProperty(c.options, "cutout", { enumerable: true, get: () => (n++ % 2 === 0 ? "50%" : 0) });
  assert.deepEqual(verdict(c), DOUGHNUT_REFUSED);
  assert.equal(n, 0);
});

test("an accessor on a path to an option (options, options.datasets, elements.arc) marks every option below it unreadable", () => {
  const viaOptions = config("doughnut");
  Object.defineProperty(viaOptions, "options", { enumerable: true, get: () => ({ cutout: "50%" }) });
  assert.equal(verdict(viaOptions).supported, false);
  const viaDatasets = config("doughnut", "cutout", "50%", "options");
  Object.defineProperty(viaDatasets.options, "datasets", { enumerable: true, get: () => ({ doughnut: {} }) });
  assert.equal(verdict(viaDatasets).supported, false);
  const viaElements = config("doughnut", "spacing", 1, "optionsElement");
  Object.defineProperty(viaElements.options, "elements", { enumerable: true, get: () => ({ arc: {} }) });
  assert.equal(verdict(viaElements).supported, false);
  // A getter on something that is not an option the rules read changes nothing.
  const harmless = config("doughnut");
  Object.defineProperty(harmless.options, "responsive", { enumerable: true, get: () => true });
  assert.equal(verdict(harmless).supported, true);
});

test("each option is looked up once per place in one describe(): the snapshot is used for the refusal and for the word", () => {
  const lookups = {};
  const c = config("doughnut", "cutout", "30%", "options");
  c.options = new Proxy(c.options, {
    getOwnPropertyDescriptor(target, key) {
      lookups[key] = (lookups[key] || 0) + 1;
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  assert.deepEqual(verdict(c), { supported: true, word: "doughnut" });
  for (const name of ["cutout", "circumference", "rotation", "radius", "clip", "spacing", "offset", "borderWidth", "circular", "backgroundColor"]) {
    assert.equal(lookups[name], 1, name + " looked up " + lookups[name] + " times");
  }
  assert.equal(lookups.layout, 1);
});

test("readDrawing gives a frozen snapshot, pieOptionsFor takes it, and classify without it reads the config itself", () => {
  const c = config("doughnut", "cutout", "30%", "options");
  const drawn = lib.chartjsProportion.readDrawing(c);
  assert.equal(Object.isFrozen(drawn), true);
  assert.deepEqual(lib.chartjsProportion.pieOptionsFor(c, drawn), { chartWord: "doughnut" });
  // The word comes from the snapshot, not from the config handed in beside it.
  const asPie = lib.chartjsProportion.readDrawing(config("doughnut", "cutout", 0, "options"));
  assert.equal(lib.chartjsProportion.pieOptionsFor(c, asPie), undefined);
  const model = lib.chartjs.toModel(c);
  assert.deepEqual(lib.chartjsProportion.classify(model, c, lib.chartjs.REASONS), null);
  assert.deepEqual(lib.chartjsProportion.classify(model, c, lib.chartjs.REASONS, drawn), null);
  assert.deepEqual(lib.chartjs.classify(model, c), { supported: true });
});

// ---- Order of reasons, and what stays the same ---------------------------------------------------------------------

test("the order of reasons is the old order, with the option check last", () => {
  const two = config("doughnut", "spacing", 200, "options");
  two.data.datasets.push({ data: [1, 1, 1] });
  assert.deepEqual(verdict(two), { supported: false, reason: "multi-dataset-pie" });
  assert.deepEqual(verdict(config("doughnut", "spacing", 200, "options", { options: { cutout: 50 } })), DOUGHNUT_REFUSED, "a pixel cutout is met before an option");
  assert.deepEqual(verdict(config("doughnut", "spacing", 200, "options", { options: { circumference: 180 } })), PARTIAL_CIRCLE, "a half circle is met before an option");
  assert.deepEqual(verdict(config("doughnut", "spacing", 200, "options", { dataset: { type: "pie" } })), { supported: false, reason: "unsupported-series-type" });
  assert.equal(lib.chartjs.REASONS.UNSUPPORTED_PIE_OPTION, "unsupported-pie-option");
  assert.equal(Object.isFrozen(lib.chartjs.REASONS), true);
});

test("a chart with none of these options is described exactly as before, and the words do not change for an option that is accepted", () => {
  const plain = lib.chartjs.describe(config("doughnut"));
  for (const [name, value] of [["rotation", 90], ["radius", "80%"], ["weight", 2], ["spacing", 10], ["offset", 10], ["borderWidth", 2], ["circular", true], ["clip", 0], ["backgroundColor", ["#f00", "#00f", "#ff0"]]]) {
    const withOption = lib.chartjs.describe(config("doughnut", name, value, "options"));
    for (const tier of ["short", "shortHTML", "detailed"]) assert.equal(withOption[tier], plain[tier], `${name} ${tier}`);
  }
  assert.equal(lib.chartjs.describe(config("doughnut", "layout", { padding: 20 }, "options")).short, plain.short);
});
