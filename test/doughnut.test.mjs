// Doughnut charts, and pies with a cutout (CD-112d, round R1).
// The word for the chart is the picture's: a ring is "a doughnut chart", a whole disc "a pie chart", whatever the
// config's type says. A cutout the words cannot trust (pixels, 100% or more, or not a number) keeps the old refusal,
// `unsupported-type-doughnut`. What Chart.js 4.5.1 draws for each spelling was measured in a browser first; the
// readings are in the CD-112d measurement folder in the mp-73 repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const DOUGHNUT_REFUSED = { supported: false, reason: "unsupported-type-doughnut" };
const LABELS = ["Red", "Blue", "Yellow"];
const doughnut = (options, dataset = {}, type = "doughnut") => ({
  type,
  data: { labels: LABELS.slice(), datasets: [{ data: [50, 30, 20], ...dataset }] },
  ...(options === undefined ? {} : { options }),
});
const wordOf = (config) => {
  const result = lib.chartjs.describe(config);
  return result.supported ? /^A (\w+) chart/.exec(result.short)[1] : result.reason;
};

// The goldens: describe() and the builder's text and Markdown, built as describe() builds them.
function expectedFor(config) {
  const described = lib.chartjs.describe(structuredClone(config));
  if (!described.supported) return { describe: described };
  const model = lib.chartjs.toModel(structuredClone(config));
  const options = lib.chartjsProportion.pieOptionsFor(config);
  const segments = lib.chartjs.toPieSegmentsShape(model);
  const built = options === undefined ? lib.charts.buildPieModel(model.title ?? "", segments) : lib.charts.buildPieModel(model.title ?? "", segments, options);
  const text = lib.render.renderText(built);
  const markdown = lib.render.renderMarkdown(built);
  return { describe: described, text: { short: text.short, detailed: text.detailed }, markdown: { short: markdown.short, detailed: markdown.detailed } };
}

const goldens = JSON.parse(readFileSync(new URL("./goldens/doughnut.json", import.meta.url), "utf8"));
for (const entry of goldens) {
  test(`doughnut golden: ${entry.id}`, () => {
    assert.deepEqual(expectedFor(entry.config), entry.expected);
  });
}

test("a cutout that is not a number or a percentage, or that JSON cannot hold, keeps the doughnut refusal", () => {
  // Measured: NaN and "0px" drew nothing, Infinity drew only borders, an object threw in Chart.js; true, [] and a
  // function are not values the words read.
  for (const cutout of [NaN, Infinity, -Infinity, "0px", "1e2", "0x10", ".5x", {}, [], ["50%"], true, () => "50%", () => 0]) {
    assert.deepEqual(lib.chartjs.describe(doughnut({ cutout })), DOUGHNUT_REFUSED, String(cutout));
    assert.deepEqual(lib.chartjs.describe(doughnut({}, { cutout })), DOUGHNUT_REFUSED, "dataset " + String(cutout));
  }
});

test("a cutout in pixels above zero is refused, and zero or below in pixels is a whole pie", () => {
  for (const cutout of [0.5, 1, 5, 50, 1000, "5", "+50", "  50  ", ".5"]) {
    assert.deepEqual(lib.chartjs.describe(doughnut({ cutout })), DOUGHNUT_REFUSED, String(cutout));
  }
  for (const cutout of [0, -0, -10, "0", "-0", "00", "-10", "0.0"]) {
    assert.equal(wordOf(doughnut({ cutout })), "pie", String(cutout));
  }
});

test("a percentage from 5 to 95 is a doughnut; 0 or below a pie; above 0 and below 5, above 95 and below 100, and 100 or more refused", () => {
  // CD-114d (register 393, ruling 2): "0.1%", "1%", ".5%" and "99.9%" moved from the first list to the last.
  for (const cutout of ["50%", "50.5%", " 50%", "50 %", "+30%", "5%", "95%"]) {
    assert.equal(wordOf(doughnut({ cutout })), "doughnut", cutout);
    assert.equal(wordOf(doughnut({ cutout }, {}, "pie")), "doughnut", "pie " + cutout);
  }
  for (const cutout of ["0%", "-10%", "0.0%", "-0%"]) {
    assert.equal(wordOf(doughnut({ cutout })), "pie", cutout);
  }
  for (const cutout of ["0.1%", "1%", ".5%", "4.9%", "95.1%", "99.9%", "100%", "100.0%", "150%", "50% ", "abc%", "%"]) {
    assert.deepEqual(lib.chartjs.describe(doughnut({ cutout })), DOUGHNUT_REFUSED, cutout);
  }
});

test("the cutout is found where Chart.js finds it: the dataset, then options.datasets for the chart's type, then options", () => {
  assert.equal(wordOf(doughnut({ cutout: 0, datasets: { doughnut: { cutout: "30%" } } })), "doughnut");
  assert.equal(wordOf(doughnut({ cutout: "30%", datasets: { doughnut: { cutout: 0 } } })), "pie");
  assert.equal(wordOf(doughnut({ datasets: { doughnut: { cutout: "30%" } } }, { cutout: 0 })), "pie");
  // undefined passes on; null stops and draws a whole pie (measured).
  assert.equal(wordOf(doughnut({ cutout: "30%" }, { cutout: undefined })), "doughnut");
  assert.equal(wordOf(doughnut({ cutout: "30%", datasets: { doughnut: { cutout: undefined } } })), "doughnut");
  assert.equal(wordOf(doughnut({ cutout: "30%" }, { cutout: null })), "pie");
  assert.equal(wordOf(doughnut({ datasets: { doughnut: { cutout: null } } })), "pie");
  // Chart.js reads neither the other type's entry nor elements.arc (measured).
  assert.equal(wordOf(doughnut({ datasets: { pie: { cutout: 0 } } })), "doughnut");
  assert.equal(wordOf(doughnut({ elements: { arc: { cutout: 0 } } })), "doughnut");
  assert.equal(wordOf(doughnut({ datasets: { doughnut: { cutout: "50%" } } }, {}, "pie")), "pie");
  assert.equal(wordOf(doughnut({ elements: { arc: { cutout: "50%" } } }, {}, "pie")), "pie");
  // A list or text where options.datasets belongs holds no cutout.
  assert.equal(wordOf(doughnut({ datasets: "pie" }, {}, "pie")), "pie");
  assert.equal(wordOf(doughnut({ datasets: null })), "doughnut");
});

test("the word is the only difference between a doughnut and the same data as a pie", () => {
  // CD-118: [0, 0, 0] left this list when the port put the shared round's ruling 6 in front of it. An all-zero pie and doughnut are
  // both refused now, alike, which is checked below.
  for (const zero of ["pie", "doughnut"]) {
    assert.deepEqual(lib.chartjs.describe({ type: zero, data: { labels: LABELS.slice(), datasets: [{ data: [0, 0, 0] }] } }), { supported: false, reason: "invalid-config" }, zero);
  }
  for (const data of [[50, 30, 20], [7], [40, 40, 20], [50, -30, 20], [1e300, 2e300]]) {
    const labels = LABELS.slice(0, data.length);
    const asPie = lib.chartjs.describe({ type: "pie", data: { labels, datasets: [{ data }] } });
    const asDoughnut = lib.chartjs.describe({ type: "doughnut", data: { labels, datasets: [{ data }] } });
    assert.equal(asPie.supported, true);
    for (const tier of ["short", "shortHTML", "detailed"]) {
      assert.equal(asDoughnut[tier], asPie[tier].replace("A pie chart", "A doughnut chart").replace("This pie chart", "This doughnut chart"), tier + " " + data);
      assert.notEqual(asDoughnut[tier], asPie[tier], tier + " differs " + data);
    }
  }
});

test("buildPieModel without a chart word is what it always was, and takes only the words it knows", () => {
  const segments = () => [{ name: "A", value: 3 }, { name: "B", value: 1 }];
  const plain = lib.charts.buildPieModel("T", segments());
  assert.deepEqual(lib.charts.buildPieModel("T", segments(), undefined), plain);
  assert.deepEqual(lib.charts.buildPieModel("T", segments(), {}), plain);
  assert.deepEqual(lib.charts.buildPieModel("T", segments(), { chartWord: "pie" }), plain);
  assert.deepEqual(lib.pie.buildPieModel("T", segments()), plain);
  assert.equal(lib.model.flatten(lib.charts.buildPieModel("T", segments(), { chartWord: "doughnut" }).short).startsWith('A doughnut chart titled "T"'), true);
  for (const chartWord of ["polar area", "Doughnut", "", null, 1, "<b>pie</b>"]) {
    assert.throws(() => lib.charts.buildPieModel("T", segments(), { chartWord }), TypeError, String(chartWord));
  }
  assert.deepEqual(Object.values(lib.pie.CHART_WORDS), ["pie", "doughnut"]);
  assert.equal(Object.isFrozen(lib.pie.CHART_WORDS), true);
});

test("composePie passes the word through, and with two arguments is unchanged", () => {
  const segments = () => [{ name: "A", value: 3 }, { name: "B", value: 1 }];
  const plain = lib.chartjs.composePie("T", segments());
  assert.deepEqual(lib.chartjs.composePie("T", segments(), undefined), plain);
  assert.match(lib.chartjs.composePie("T", segments(), { chartWord: "doughnut" }).short, /^A doughnut chart titled "T"/);
  assert.equal(lib.chartjsProportion.pieOptionsFor(doughnut()).chartWord, "doughnut");
  assert.equal(lib.chartjsProportion.pieOptionsFor(doughnut(undefined, {}, "pie")), undefined);
});

test("classify accepts a doughnut and still refuses the doughnuts it cannot describe", () => {
  const verdict = (config) => lib.chartjs.classify(lib.chartjs.toModel(config), config);
  assert.deepEqual(verdict(doughnut()), { supported: true });
  assert.deepEqual(verdict(doughnut({ cutout: 40 })), DOUGHNUT_REFUSED);
  assert.deepEqual(verdict(doughnut({ circumference: 180 })), { supported: false, reason: "partial-circle" });
  assert.deepEqual(verdict(doughnut({}, { type: "pie" })), { supported: false, reason: "unsupported-series-type" });
  assert.equal(verdict(doughnut({}, { type: "doughnut" })).supported, true);
  // The reason stays a public name.
  assert.equal(lib.chartjs.REASONS.UNSUPPORTED_TYPE_DOUGHNUT, "unsupported-type-doughnut");
});
