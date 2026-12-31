// The drawn-chart call (src/chartjs-drawn.js) in Node. Node has no canvas, so these tests prove only what a call can do without a drawn
// chart: it loads, refuses what is not a chart or not laid out, and keeps its one list of readings Chart.js does not publish. Its real tests
// draw charts in a browser: test/drawn/run-drawn.mjs (see its header), which `npm test` does not run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const drawn = require("../src/chartjs-drawn.js");

const NOT_A_CHART = { supported: false, reason: "not-a-chart" };
const NOT_DRAWN = { supported: false, reason: "not-drawn" };

test("describeChart loads in Node and refuses anything that is not a Chart.js chart, without throwing", () => {
  for (const input of [undefined, null, 0, "chart", [], {}, { config: null }, { config: { data: {} } }, () => {}]) {
    assert.deepEqual(drawn.describeChart(input), NOT_A_CHART, String(input));
    assert.deepEqual(lib.chartjs.describeChart(input), NOT_A_CHART, "through chartjs.js: " + String(input));
  }
});

test("a chart that is not laid out yet is refused as not drawn, whatever its config says", () => {
  const config = { type: "bar", data: { labels: ["A", "B"], datasets: [{ label: "S", data: [1, 2] }] } };
  const shell = (extra) => ({ config, getDatasetMeta: () => ({ data: [] }), isDatasetVisible: () => true, width: 300, height: 150, ...extra });
  // No chart area (a constructor that threw, or a chart never updated).
  assert.deepEqual(drawn.describeChart(shell({})), NOT_DRAWN);
  // Not attached to a page.
  assert.deepEqual(drawn.describeChart(shell({ attached: false, chartArea: { left: 0, right: 300, top: 0, bottom: 150 } })), NOT_DRAWN);
  // No size (a hidden container, a canvas of size 0).
  assert.deepEqual(drawn.describeChart(shell({ width: 0, height: 0, chartArea: { left: 0, right: 0, top: 0, bottom: 0 } })), NOT_DRAWN);
  // A dataset with values and no elements yet.
  assert.deepEqual(drawn.describeChart(shell({ chartArea: { left: 0, right: 300, top: 0, bottom: 150 } })), NOT_DRAWN);
  assert.match(drawn.explainChart(shell({})).notDrawn, /no chart area/);
});

test("the reasons, the proven release and the unpublished readings are frozen and named once", () => {
  assert.deepEqual(drawn.DRAWN_REASONS, { NOT_A_CHART: "not-a-chart", NOT_DRAWN: "not-drawn", DRAWN_DIFFERS: "drawn-differs", ALREADY_CHECKING: "already-checking" });
  assert.equal(Object.isFrozen(drawn.DRAWN_REASONS), true);
  assert.equal(drawn.PROVEN_CHART_JS, "4.5.1");
  // Re-check this list against a new Chart.js release's dist/types/index.d.ts before trusting the call on it.
  // CD-121 added the readings the changed-after-drawing check and the animation checks need (each named in the file's header). CD-123 added
  // the filler's decoded target and the layers drawn at the last update for its cover model; CD-126 took both out with that model (the pixel
  // check replaced it) and named the two readings CD-124a T11 found missing: a bar's own inflateAmount and the controller's options. CD-131
  // reads the filler's meta.$filler again, to draw a series' line and points alone without its fill (owner ruling 430.1).
  assert.deepEqual(drawn.UNPUBLISHED_READINGS, [
    "legend.legendHitBoxes",
    "chart.titleBlock",
    "scale._pointLabels",
    "element.$animations",
    "Animation._to",
    "Animation._start",
    "Animation._duration",
    "Animation._loop",
    "LineElement.segments[].style",
    "BarElement.inflateAmount",
    "DatasetController.options",
    "Scale.drawBackground",
    "Scale.drawBorder",
    "meta.$filler",
    "meta._clip",
  ]);
  assert.equal(Object.isFrozen(drawn.UNPUBLISHED_READINGS), true);
  // None of describe(config)'s reasons is reused under another meaning, and none of these is one of them.
  for (const reason of Object.values(drawn.DRAWN_REASONS)) assert.equal(Object.values(lib.chartjs.REASONS).includes(reason), false, reason);
});

test("the code reads no Chart.js field that is not published, except the ones the list names", () => {
  // Comments stripped (block and line), so a name mentioned in a comment does not count. All three files of the call: the pixel check reads
  // `element.$animations`, `scale._pointLabels` and `meta.$filler` too, and the title and legend checks (CD-131) `chart.titleBlock` and
  // `legend.legendHitBoxes`.
  const source = ["../src/chartjs-drawn.js", "../src/chartjs-drawn-pixels.js", "../src/chartjs-drawn-keys.js"]
    .map((file) => readFileSync(new URL(file, import.meta.url), "utf8"))
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
  // CD-149 (ruling 463.1) reads meta._clip and lists it, so it is no longer one of the names the code must not read.
  for (const name of ["_pointLabelItems", "_parsed", "animator", "helpers", "_sortedMetasets", "_metasets"]) {
    assert.equal(new RegExp(`\\b${name.replace("$", "\\$")}\\b`).test(source), false, `the code reads ${name}`);
  }
  for (const reading of drawn.UNPUBLISHED_READINGS) assert.equal(source.includes(reading.split(".").pop()), true, `${reading} is listed and read`);
  // Every member the code reads that starts with an underscore or a dollar is one the list names, and nothing else.
  const listed = new Set(drawn.UNPUBLISHED_READINGS.map((reading) => reading.split(".").pop()));
  const read = new Set((source.match(/\.\s*[_$][A-Za-z]\w*/g) || []).map((member) => member.replace(/^\.\s*/, "")));
  for (const member of read) assert.equal(listed.has(member), true, `${member} is read and not listed`);
});

test("describe(config) is the same function it was: describeChart sits beside it and changes nothing it returns", () => {
  const config = { type: "bar", data: { labels: ["Mon", "Tue", "Wed"], datasets: [{ label: "Sales", data: [3, 5, 4] }] } };
  assert.equal(lib.chartjs.describe(config).short, 'A bar chart showing "Sales" for three days. Values range from 3 to 5 with an average of 4.');
  assert.equal(typeof lib.chartjs.describeChart, "function");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// CD-141: describe and warn. Node has no canvas, so these prove the parts a call can run without a drawn chart: which kind each check
// gives its difference (read off the built source, beside the sentence it words), the sentence each kind becomes, and the shape of a
// verdict with warnings. The whole call on drawn charts is proven in a browser (test/drawn/run-drawn.mjs).
// ---------------------------------------------------------------------------------------------------------------------------------

const CD141_BAR = { type: "bar", data: { labels: ["Mon", "Tue"], datasets: [{ label: "Sales 2023", data: [1, 2], backgroundColor: "#ff0000" }, { label: 'Sales <2024> & "new"', data: [2, 3], backgroundColor: "#0000ff" }] } };
const CD141_CLAIMS = { family: "cartesian", seriesNames: ["Sales 2023", 'Sales <2024> & "new"'], categoryNames: ["Mon", "Tue"] };
const CD141_PIE = { family: "proportion", segmentNames: ["Red", "Blue", "Green"] };
const CD141_RADAR = { family: "radial", seriesNames: ["Big", null], axisNames: ["Speed", "Power"] };
const CD141_SCATTER = { family: "scatter", seriesNames: ["A"] };
// CD-142: claims that carry the titles the words name (a vertical bar chart, a horizontal one, a scatter chart).
const CD142_BAR_CLAIMS = { family: "cartesian", title: "Pets by day", domainTitle: "Day of the week", valueTitle: "Number of pets", model: { orientation: "vertical" } };
const CD142_HORIZONTAL_CLAIMS = { ...CD142_BAR_CLAIMS, model: { orientation: "horizontal" } };
const CD142_SCATTER_CLAIMS = { family: "scatter", title: "Pets by day", shape: { xAxis: { title: "Age in years" }, yAxis: { title: "Weight in kilograms" } } };

// One difference a check can give, as the check words it, and the kind the check must give it (null: a refusal). Each sentence is read
// against the call sites in the built source: the most specific site that words it must carry this kind.
const CD141_SENTENCES = [
  ["series 1 is hidden", "series-switched-off"],
  ["segment 2 is hidden", "item-switched-off"],
  ["item 0 is hidden", "item-switched-off"],
  ["series 0 cannot be seen: leaving it out moves 0 pixels, under the 4 that show as 3.7 shown square pixels", "series-not-seen"],
  ["series 1 cannot be seen: leaving it out moves 12 pixels of its line and points, under 10% of the 900 it moves drawn alone", "series-only-parts"],
  ["series 1 cannot be seen: no one of its marks keeps 25% of the pixels it moves drawn alone, and nothing of it shows past a hairline", "series-not-seen"],
  ["series 0 draws nothing a reader can see", "series-not-seen"],
  ["series 0 has a clip edge that is not a number", "series-not-seen"],
  ["series 0 has a clip edge too large for a canvas", "series-not-seen"],
  ["series 0 has a clip too large for a canvas", "series-not-seen"],
  ["series 0 cannot be seen: a mark of it shows at 1 of its 7 values, under half", "series-only-parts"],
  ["series 0 cannot be seen: a mark of it shows at 1 of its 7 points, under half", "series-few-points"],
  ["series 0 cannot be seen as a line: a mark of it shows at 1 of its 7 values, under half, but its filled area shows", "series-fill-only"],
  ["series 0 cannot be seen as a line apart from series 1: every pixel of it that shows lies within 1 shown pixel of the edge of series 1's line and points, but its filled area shows", "series-fill-only"],
  ["series 0 cannot be seen: 1 of its 7 bars show, under half", "series-only-parts"],
  ["series 0 cannot be seen as a line: leaving it out moves 3 pixels of its line and points, under 10% of the 900 it moves drawn alone, but the whole series keeps 700 of the 800 it moves drawn alone", "series-fill-only"],
  ["series 0 draws the same pixels as series 1, so a reader sees one", "series-same-place"],
  ["series 0 cannot be seen apart from series 1: every pixel of it that shows lies within 1 shown pixel of the edge of series 1's line and points", "series-thin-edge"],
  ["series 0 cannot be seen apart from series 1: drawn in its colour, 2 of its 7 values lie at least the width of series 1's line and one shown pixel from it, under half", "series-one-band"],
  ["series 0 cannot be seen apart from series 1: drawn in its colour, every pixel of it that shows lies within the width of series 1's line", "series-one-band"],
  ["series 0 has a bar a reader cannot see", "marks-not-seen"],
  ["series 0 has a point a reader cannot see", "marks-not-seen"],
  ["series 0 item 1, which the page keeps active, cannot be seen", "marks-not-seen"],
  ["series 0 is said to be joined, and no line is seen", "line-not-seen"],
  ["series 0 has a line wide enough to cover the plot", "oversized"],
  ["series 0 point 3 lies outside the plot", "marks-outside"],
  ["series 0 bar 3 lies outside the plot", "marks-outside"],
  ["the bars of categories 0 and 1 overlap", "bars-overlap"],
  ["segment 1 of series 0 cannot be seen: leaving it out moves 0 pixels, under the 4 that show as 3.7 shown square pixels", "segment-not-seen"],
  ["segment 1 of series 0 cannot be seen: leaving it out moves 3 pixels, under 10% of the 90 it moves drawn alone", "segment-not-seen"],
  ["segment 1 is under 1 px along its rim", "segment-not-seen"],
  ["segment 1 is drawn on 1.10 square px, under 3.7", "segment-not-seen"],
  ["segment 1 has a fill a reader cannot see", "segment-not-seen"],
  ["segment 1 has a spacing that is not a number", "segment-not-seen"],
  ["segment 0 is drawn with straight edges (circular is false)", "segments-straight"],
  ["segment 0 has a hole under 2 px", "hole-not-seen"],
  ["segment 0 has a hole its border closes", "hole-not-seen"],
  ["segment 0 has a coloured ring under 2 px", "ring-thin"],
  ["the plot is under 10 px", "chart-too-small"],
  ["segment 0 has a radius under 10 px", "chart-too-small"],
  ["the radar is under 10 px in radius", "chart-too-small"],
  // CD-166 (ruling 498-1): the sixteen fixed-limit `oversized` checks of the drawn call (a line's width, a point's radius, the title's, subtitle's, legend's
  // and layout's sizes, each scale's text, tick count, grid line, border and title, and a pie's offset) are gone; the pixel checks find what a size covers.
  ["the axis names are not drawn", "axis-names-not-seen"],
  ["the axis names cannot be seen", "axis-names-not-seen"],
  ["the axis names are drawn in their backdrop's colour", "axis-names-not-seen"],
  ["the name of axis 1 is off the canvas", "axis-name-not-seen"],
  ["the name of axis 1 cannot be seen: 30% of its rows show, under half its height", "axis-name-not-seen"],
  ["the name of axis 1 cannot be seen: it has no place on the canvas", "axis-name-not-seen"],
  ["the names of axes 0 and 1 are drawn over each other", "axis-names-overlap"],
  ["the words say a legend names the series, and none is seen", "legend-not-seen"],
  ["the words say a legend names the series, and its entries cannot be told apart", "legend-keys-alike"],
  ["the x-axis title is drawn, and under half of it can be seen", "title-part-seen"],
  ["the title the words name is drawn where it cannot be read", "title-not-seen"],
  ["the x-axis title the words name is drawn where it cannot be read", "title-not-seen"],
  ["the chart title the words name is drawn, and under half of it can be seen", "title-not-seen"],
  ["the y title the words name is drawn, and under half of it can be seen", "title-not-seen"],
  ["the canvas holds paint Chart.js did not draw (the page painted on it, or Chart.js's first frame differs from its later ones)", "page-paint"],
  ["the canvas is tainted by a cross-origin image, so its pixels cannot be read", "picture-not-checked"],
  ["the canvas cannot be read, so what it shows cannot be checked", "picture-not-checked"],
  ["the canvas cannot be read (InvalidStateError)", "picture-not-checked"],
  ["the chart could not be drawn again to check what can be seen (TypeError)", "picture-not-checked"],
  // The differences that stay refusals: the picture shows something else than the words, or the call cannot tell.
  ["series 0 item 1 has no position", null],
  ["series 0 draws 2 of 3 items", null],
  ["series 0 point 1 is parsed as another value", null],
  ["series 0 item 1 is parsed as 5, not 6", null],
  ["Chart.js drew series 0, 1, and the config holds 0", null],
  ["series 0 is drawn as a bar, and the config says line", null],
  ["a legend entry stands for no series the words name", null],
  ['the legend reads "A" for series 0, and the words name "B"', null],
  ["the axis has 3 categories, and the words name 4", null],
  ['category 0 is drawn as "A", and the words name "B"', null],
  ["the x scale is drawn as linear, and the config says logarithmic", null],
  ["the x scale is drawn reversed, and the config says otherwise", null],
  ["the x-axis is drawn reversed, and the words say otherwise", null],
  ["the x-axis is drawn as logarithmic, and the words say otherwise", null],
  ["the radar scale is drawn reversed, and the words say otherwise", null],
  ["series 0 stopped part way through an animation", null],
  ["series 0 is in a looping animation", null],
  ["series 0 bar 1 is painted 12.00 px from where its value is", null],
  ["series 1 bar 0 is not drawn on the bar it is said to be stacked on", null],
  ["series 0 item 1 is drawn 12.00 px from where its value is", null],
  ["series 1 is said to fill an area, and none is drawn", null],
  ["series 0 draws a line the words do not mention", null],
  ["series 0 has a filled area the words do not describe", "line-filled"],
  ["series 1 is named so like 0 that a reader cannot tell them apart", null],
  ["series 0 draws one value at two places", null],
  ["the y-axis starts at 3, not 0", null],
  ["the y-axis ends at 30, not 20", null],
  ["segment 0 is drawn as a ring, and the words name a pie", null],
  ["segment 0 ends with another hole", null],
  ["segment 0 ends with another sweep", null],
  ["segment 0 has a list for a fill", null],
  ["segment 0 has a fill that cannot be read", null],
  ["the radar has no scale", null],
  ["the first axis is at 12.00 degrees, not at the top", null],
  ["axis 2 is 9.00 degrees from its place", null],
  ["the scale starts at 3, not 0", null],
  ["the scale ends at 30, not 20", null],
  ["a ring is labelled 4 for the value 5", null],
  ["the axis names drawn are not the names the words use", null],
  ["the axis names are drawn between the axes", null],
  ["the name of axis 0 is drawn at another size than the chart now gives", null],
  ["the words say there is no legend, and one is drawn", null],
  ["the title drawn is not the title the words name", null],
  ["the x-axis title drawn is not in the words", null],
  ["the y-axis title drawn is not the title the words name", null],
  ["the chart is still animating (call describeChart once the animation has finished, or with animation off)", null],
];

// Every difference(...) call in a built source file, read as text: its sentence as patterns (one per string or template in it, `${...}`
// holes as wildcards), its kind (null when the call gives none), and the expressions its fields take from the sentence's holes.
function cd141SitesIn(file) {
  const text = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
  const skipString = (i) => {
    const quote = text[i];
    let j = i + 1;
    while (text[j] !== quote) {
      if (j >= text.length) throw new Error(`${file}: a string opened at ${i} (${text.slice(i, i + 40)}) never ends`);
      j += text[j] === "\\" ? 2 : 1;
    }
    return j + 1;
  };
  const skipHole = (i) => {
    // i is just after "${": the index just after the matching "}".
    let depth = 1;
    let j = i;
    while (depth > 0) {
      if (j >= text.length) throw new Error(`${file}: a hole opened at ${i} never ends`);
      const ch = text[j];
      if (ch === '"' || ch === "'") j = skipString(j);
      else if (ch === "`") j = skipTemplate(j);
      else {
        if (ch === "{") depth += 1;
        if (ch === "}") depth -= 1;
        j += 1;
      }
    }
    return j;
  };
  const skipTemplate = (i) => {
    let j = i + 1;
    while (text[j] !== "`") {
      if (j >= text.length) throw new Error(`${file}: a template opened at ${i} never ends`);
      if (text[j] === "\\") j += 2;
      else if (text[j] === "$" && text[j + 1] === "{") j = skipHole(j + 2);
      else j += 1;
    }
    return j + 1;
  };
  const skipComment = (i) => {
    if (text.startsWith("//", i)) return text.indexOf("\n", i) === -1 ? text.length : text.indexOf("\n", i);
    if (text.startsWith("/*", i)) return text.indexOf("*/", i) + 2;
    return i;
  };
  // The constants of the form NAME_WORDS = "...", which a difference may name instead of a literal.
  const words = new Map([...text.matchAll(/const ([A-Z_]+_WORDS) = "((?:[^"\\]|\\.)*)"/g)].map((m) => [m[1], m[2]]));
  const sites = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' || ch === "'") i = skipString(i);
    else if (ch === "`") i = skipTemplate(i);
    else if (ch === "/" && (text[i + 1] === "/" || text[i + 1] === "*")) i = skipComment(i);
    else if (text.startsWith("difference(", i) && !/[\w.]/.test(text[i - 1] || " ") && !text.slice(Math.max(0, i - 9), i).startsWith("function ")) {
      // Split the call's arguments at top-level commas.
      const args = [];
      let depth = 0;
      let start = i + "difference(".length;
      let j = start;
      for (; ; ) {
        if (j >= text.length) throw new Error(`${file}: a difference( call at ${i} never closes`);
        const c = text[j];
        if (c === '"' || c === "'") j = skipString(j);
        else if (c === "`") j = skipTemplate(j);
        else if (c === "(" || c === "{" || c === "[") (depth += 1, (j += 1));
        else if (c === ")" && depth === 0) break;
        else if (c === ")" || c === "}" || c === "]") (depth -= 1, (j += 1));
        else if (c === "," && depth === 0) (args.push(text.slice(start, j).trim()), (start = j + 1), (j += 1));
        else j += 1;
      }
      args.push(text.slice(start, j).trim());
      const patterns = [];
      const holes = [];
      const collect = (literal) => {
        // A template: the text between its backticks, with each ${...} hole a wildcard and its expression kept.
        const body = literal.slice(1, -1);
        let source = "^";
        let k = 0;
        let fixed = 0;
        while (k < body.length) {
          if (body[k] === "$" && body[k + 1] === "{") {
            let depthHole = 1;
            let m = k + 2;
            while (depthHole > 0) (body[m] === "{" ? (depthHole += 1) : body[m] === "}" && (depthHole -= 1), (m += 1));
            const hole = body.slice(k + 2, m - 1).trim();
            holes.push(hole);
            // The two helpers of chartjs-drawn-pixels.js that word the rest of a sentence: what they say is read as what they say.
            if (hole.startsWith("describeCount(")) {
              source += "leaving it out moves \\d+ pixels, under the \\d+ that show as [\\d.]+ shown square pixels";
              fixed += 60;
            } else if (hole.startsWith("describeShare(")) {
              source += "moves \\d+ pixels.*?, under \\d+% of the \\d+ it moves drawn alone";
              fixed += 40;
            } else source += ".+?";
            k = m;
          } else {
            source += body[k].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            fixed += 1;
            k += 1;
          }
        }
        patterns.push({ regex: new RegExp(`${source}$`), fixed });
      };
      // The first argument is one string, one template, or an expression naming literals and *_WORDS constants (a ternary).
      const first = args[0];
      for (let k = 0; k < first.length; ) {
        if (first[k] === "`") {
          const end = (() => {
            let m = k + 1;
            while (first[m] !== "`") {
              if (m >= first.length) throw new Error(`${file}: a template in ${first.slice(0, 60)} never ends`);
              if (first[m] === "\\") m += 2;
              else if (first[m] === "$" && first[m + 1] === "{") m = skipHoleIn(first, m + 2);
              else m += 1;
            }
            return m + 1;
          })();
          collect(first.slice(k, end));
          k = end;
        } else if (first[k] === '"' || first[k] === "'") {
          let m = k + 1;
          while (first[m] !== first[k]) m += first[m] === "\\" ? 2 : 1;
          const literal = first.slice(k + 1, m);
          patterns.push({ regex: new RegExp(`^${literal.replace(/\\(.)/g, "$1").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), fixed: literal.length });
          k = m + 1;
        } else {
          const name = /^[A-Z_]+_WORDS/.exec(first.slice(k));
          if (name && words.has(name[0])) {
            const literal = words.get(name[0]);
            patterns.push({ regex: new RegExp(`^${literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), fixed: literal.length });
            k += name[0].length;
          } else k += 1;
        }
      }
      const kind = args.length > 1 && /^"[a-z-]+"$/.test(args[1]) ? args[1].slice(1, -1) : null;
      // The fields: `name: expression` pairs of the third argument, where the expression is a plain path (index, a.item, meta.index).
      const fields = args.length > 2 ? [...args[2].matchAll(/(\w+):\s*([\w.]+(?:\([\w.]*\))?|\w+\[\d\])\s*(?=[,}])/g)].map((m) => [m[1], m[2]]) : [];
      sites.push({ file, kind, patterns, holes, fields, text: first });
      j += 1;
      i = j;
    } else i += 1;
  }
  return sites;
}
// The index just after the "}" that closes a ${ hole whose body starts at i, within one string (for a template read on its own).
function skipHoleIn(string, i) {
  let depth = 1;
  let j = i;
  while (depth > 0) {
    if (string[j] === "{") depth += 1;
    else if (string[j] === "}") depth -= 1;
    j += 1;
  }
  return j;
}

test("CD-141: each check gives its difference the kind that makes it a warning or a refusal, read beside its sentence in the built source", () => {
  const sites = [...cd141SitesIn("chartjs-drawn.js"), ...cd141SitesIn("chartjs-drawn-pixels.js")];
  const reached = new Set();
  const kinds = new Set();
  for (const [sentence, kind] of CD141_SENTENCES) {
    // The most specific site that words this sentence (the one with the most fixed characters) is the check that gives it.
    // (Two checks that word one sentence alike, as the radar's legend is worded in compare() and in explainChart(), are both it.)
    let best = [];
    for (const site of sites) {
      for (const pattern of site.patterns) {
        if (!pattern.regex.test(sentence)) continue;
        if (best.length === 0 || pattern.fixed > best[0].fixed) best = [{ site, fixed: pattern.fixed }];
        else if (pattern.fixed === best[0].fixed && !best.some((entry) => entry.site === site)) best.push({ site, fixed: pattern.fixed });
      }
    }
    assert.notEqual(best.length, 0, `no check words: ${sentence}`);
    for (const entry of best) {
      assert.equal(entry.site.kind, kind, `the check that words "${sentence}" gives ${entry.site.kind}`);
      reached.add(entry.site);
    }
    if (kind !== null) kinds.add(kind);
  }
  assert.equal(kinds.size, 29, "29 warning kinds a check gives (CD-163 step 2: segments-one-colour has no check left; CD-166: oversized had none; CD-166-2 gives it one, for a wide line; CD-166-4: a scatter's filled area gives line-filled)");
  // Every check that gives a kind is the one some sentence above reaches, so none is left unread; a refusal site may be a generic one.
  for (const site of sites) if (site.kind !== null) assert.equal(reached.has(site), true, `no sentence reaches the check ${site.text.slice(0, 90)}`);
  // A field a check takes from its own variables (index, a.item, meta.index) is one the sentence itself names, so it cannot name another.
  let fieldsChecked = 0;
  for (const site of sites) {
    for (const [name, expression] of site.fields) {
      if (!/^[\w.]+(?:\([\w.]*\))?$/.test(expression)) continue;
      assert.equal(site.holes.includes(expression), true, `the ${name} of ${site.text.slice(0, 80)} is ${expression}, which its sentence does not name`);
      fieldsChecked += 1;
    }
  }
  assert.ok(fieldsChecked >= 30, `${fieldsChecked} fields read`);
  // CD-149 added three: the fill sentence at the thin edge and at the tip rule, and the tip rule's word for a series of points.
  assert.equal(sites.length, 105, "the number of places that give a difference (pin: update it with the check you add; 117 before CD-166 took the sixteen oversized checks out; 101 before CD-166-2 split the share check in two and added the wide-line check; 103 before the stacked-column check; 104 before the stacked-area check)");
});

// The warning each kind becomes: its fields, the claims it is worded with, and the sentence.
const CD141_WORDINGS = [
  ["series-switched-off", { series: 1 }, CD141_CLAIMS, 'The picture does not show "Sales <2024> & "new"", because it is switched off.'],
  ["item-switched-off", { item: 2 }, CD141_PIE, 'The picture does not show the "Green" segment, because it is switched off.'],
  ["item-switched-off", { item: 0 }, CD141_CLAIMS, 'The picture does not show "Mon", because it is switched off.'],
  ["series-not-seen", { series: 0 }, CD141_CLAIMS, 'The picture does not show "Sales 2023".'],
  ["series-not-seen", { series: 1 }, CD141_RADAR, "The picture does not show series 2."],
  // CD-163: a null sentence is a kind the call no longer tells (register 492): it gives no warning.
  ["series-only-parts", { series: 0 }, CD141_CLAIMS, null],
  ["series-fill-only", { series: 0 }, CD141_CLAIMS, null],
  ["series-same-place", { series: 0, other: 1 }, CD141_RADAR, 'The picture hides "Big" behind series 2: it draws both in the same place.'],
  ["series-thin-edge", { series: 0, other: 1 }, CD141_RADAR, null],
  ["series-one-band", { series: 0, other: 1 }, CD141_RADAR, null],
  ["marks-not-seen", { series: 0, mark: "bar" }, CD141_CLAIMS, 'The picture does not show some bars of "Sales 2023".'],
  ["marks-not-seen", { series: 0, mark: "point" }, CD141_CLAIMS, 'The picture does not show some points of "Sales 2023".'],
  ["marks-not-seen", { series: 0, item: 1, mark: "active" }, CD141_CLAIMS, 'The picture does not show the highlighted part of "Sales 2023".'],
  ["marks-not-seen", { series: 0, item: 1, mark: "active" }, CD141_PIE, 'The picture does not show the "Blue" segment while it is highlighted.'],
  ["line-not-seen", { series: 0 }, CD141_CLAIMS, 'The picture does not show the line that joins the points of "Sales 2023".'],
  ["marks-outside", { series: 0 }, CD141_CLAIMS, 'The picture cuts off part of "Sales 2023" at the edge of the plot.'],
  ["bars-overlap", { item: 0, other: 1 }, CD141_CLAIMS, 'The picture draws the bars for "Mon" and "Tue" over each other.'],
  ["segment-not-seen", { item: 1 }, CD141_PIE, 'The picture does not show the "Blue" segment.'],
  ["segments-one-colour", { item: 0, other: 1 }, CD141_PIE, null],
  ["segments-straight", {}, CD141_PIE, "The picture draws the segments with straight edges, so their sizes are hard to judge."],
  ["hole-not-seen", {}, CD141_PIE, "The picture does not show the hole in the middle of the doughnut."],
  ["ring-thin", {}, CD141_PIE, "The picture draws the ring too thin to show its colours."],
  ["chart-too-small", {}, CD141_PIE, "The picture is too small to read."],
  ["oversized", { series: 0, thing: "the line of" }, CD141_CLAIMS, 'The picture gives so much room to the line of "Sales 2023" that it may cover part of the chart.'],
  ["oversized", { thing: "the title" }, CD141_CLAIMS, "The picture gives so much room to the title that it may cover part of the chart."],
  ["oversized", { thing: "the labels on the x-axis" }, CD141_CLAIMS, "The picture gives so much room to the labels on the x-axis that it may cover part of the chart."],
  ["oversized", { thing: "the line of the radar's scale" }, CD141_RADAR, "The picture gives so much room to the line of the radar's scale that it may cover part of the chart."],
  ["oversized", { thing: "the gaps round the segments" }, CD141_PIE, "The picture gives so much room to the gaps round the segments that it may cover part of the chart."],
  ["axis-names-not-seen", {}, CD141_RADAR, "The picture does not show the names of the axes."],
  ["axis-name-not-seen", { item: 1 }, CD141_RADAR, 'The picture does not show the axis name "Power".'],
  ["axis-names-overlap", { item: 0, other: 1 }, CD141_RADAR, 'The picture draws the axis names "Speed" and "Power" over each other.'],
  ["legend-not-seen", {}, CD141_RADAR, "The picture does not show the legend."],
  ["legend-keys-alike", {}, CD141_RADAR, "The picture's legend gives the series keys that look the same, so it does not show which is which."],
  ["title-part-seen", { axis: "x" }, CD141_SCATTER, "The picture shows less than half of the x-axis title."],
  ["title-not-seen", { title: "chart" }, CD142_BAR_CLAIMS, 'The picture does not show the title "Pets by day" clearly.'],
  ["title-not-seen", { title: "x" }, CD142_BAR_CLAIMS, 'The picture does not show the x-axis title "Day of the week" clearly.'],
  ["title-not-seen", { title: "y" }, CD142_BAR_CLAIMS, 'The picture does not show the y-axis title "Number of pets" clearly.'],
  ["title-not-seen", { title: "x" }, CD142_HORIZONTAL_CLAIMS, 'The picture does not show the x-axis title "Number of pets" clearly.'],
  ["title-not-seen", { title: "y" }, CD142_SCATTER_CLAIMS, 'The picture does not show the y-axis title "Weight in kilograms" clearly.'],
  ["page-paint", {}, CD141_CLAIMS, "Something other than the chart is painted on the picture, so it may hide part of the chart."],
  ["picture-not-checked", {}, CD141_CLAIMS, "The picture could not be checked, so it may hide part of the chart."],
];

test("CD-141: each kind of warning gives one sentence that names the thing by its own name", () => {
  assert.equal(typeof drawn.difference, "function", "the build has no difference()");
  const words = lib.chartjs.describe(CD141_BAR);
  for (const [kind, fields, claims, sentence] of CD141_WORDINGS) {
    const verdict = drawn.withWarnings(words, [drawn.difference("the check's own words", kind, fields)], claims);
    if (sentence === null) {
      // A removed kind is told no more, and the verdict is the one a chart with no warning gets, word for word.
      assert.deepEqual(verdict.warnings, [], kind);
      assert.deepEqual(verdict, { supported: true, ...words, warnings: [], warningsHTML: "" }, kind);
      continue;
    }
    const warning = verdict.warnings[0];
    assert.equal(warning.sentence, sentence, kind);
    assert.deepEqual(Object.keys(warning), ["kind", ...Object.keys(fields), "sentence", "sentenceHTML"], kind);
  }
  assert.equal(new Set(CD141_WORDINGS.map((row) => row[0])).size, 28);
});

test("CD-141: a difference is a sentence alone (a refusal) or a sentence with its kind and what it names (a warning)", () => {
  assert.deepEqual(drawn.difference("series 0 draws a line the words do not mention"), { sentence: "series 0 draws a line the words do not mention" });
  assert.deepEqual(Object.keys(drawn.difference("series 1 is hidden", "series-switched-off", { series: 1 })), ["sentence", "kind", "series"]);
});

test("CD-141: a chart described with warnings keeps the data words whole, adds the warning text to short and detailed, and lists each warning once", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  assert.equal(words.supported, true);
  const one = drawn.withWarnings(words, [drawn.difference("series 1 draws the same pixels as series 0, so a reader sees one", "series-same-place", { series: 1, other: 0 })], CD141_CLAIMS);
  const sentence = 'The picture hides "Sales <2024> & "new"" behind "Sales 2023": it draws both in the same place.';
  assert.deepEqual(Object.keys(one), ["supported", "short", "shortHTML", "detailed", "warnings", "warningsHTML", "dataOnly"]);
  assert.equal(one.supported, true);
  assert.deepEqual(one.dataOnly, { short: words.short, shortHTML: words.shortHTML, detailed: words.detailed });
  assert.equal(one.short, `${words.short} ${sentence}`);
  assert.deepEqual(one.warnings, [{ kind: "series-same-place", series: 1, other: 0, sentence, sentenceHTML: "The picture hides &quot;Sales &lt;2024&gt; &amp; &quot;new&quot;&quot; behind &quot;Sales 2023&quot;: it draws both in the same place." }]);
  assert.equal(one.shortHTML, `${words.shortHTML} ${one.warnings[0].sentenceHTML}`);
  assert.equal(one.warningsHTML, `<section class="chart-describe-warnings">\n<h4>Hard to see in the picture</h4>\n<ul>\n<li>${one.warnings[0].sentenceHTML}</li>\n</ul>\n</section>`);
  assert.equal(one.detailed, `${one.warningsHTML}\n${words.detailed}`);
  // An author's name never reaches the HTML unescaped.
  assert.equal(/<2024>/.test(one.shortHTML) || /<2024>/.test(one.warningsHTML), false);
  // Two checks that speak of one series give one sentence (the first); two series give two, and short counts them.
  const two = drawn.withWarnings(
    words,
    [
      drawn.difference("series 0 has a bar a reader cannot see", "marks-not-seen", { series: 0, mark: "bar" }),
      drawn.difference("series 0 cannot be seen: 0 of its 7 bars show, under half", "series-not-seen", { series: 0 }),
      drawn.difference("series 1 cannot be seen: 0 of its 7 bars show, under half", "series-not-seen", { series: 1 }),
    ],
    CD141_CLAIMS
  );
  assert.deepEqual(two.warnings.map((w) => w.kind), ["marks-not-seen", "series-not-seen"]);
  assert.equal(two.short, `${words.short} ${two.warnings[0].sentence} ${two.warnings[1].sentence}`);
  // describe(config) is as it was: no warnings key.
  assert.deepEqual(Object.keys(words), ["supported", "short", "shortHTML", "detailed"]);
});

// CD-163 (register 492): six kinds are dropped from the finished list, after the covered filter and the one-subject check have shaped it.
test("CD-163: a removed kind is dropped from the list, the kept warnings keep their order, and a list left empty is the verdict a chart with no warning gets", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  const one = (kind, fields) => drawn.difference("x", kind, fields);
  const mixed = drawn.withWarnings(words, [one("series-only-parts", { series: 0 }), one("series-not-seen", { series: 1 }), one("series-thin-edge", { series: 2, other: 0 }), one("legend-not-seen", {})], { ...CD141_CLAIMS, seriesNames: ["A", "B", "C"] });
  assert.deepEqual(mixed.warnings.map((w) => w.kind), ["series-not-seen", "legend-not-seen"]);
  assert.equal(mixed.short, `${words.short} ${mixed.warnings.map((w) => w.sentence).join(" ")}`);
  assert.equal(mixed.detailed, `${mixed.warningsHTML}\n${words.detailed}`);
  const none = drawn.withWarnings(words, [one("series-only-parts", { series: 0 }), one("series-few-points", { series: 1 }), one("series-fill-only", { series: 2 }), one("series-one-band", { series: 0, other: 1 })], CD141_CLAIMS);
  assert.deepEqual(none, { supported: true, ...words, warnings: [], warningsHTML: "" });
  assert.equal(none.short, words.short, "no stray space after the data words");
});

test("CD-141: a refusal with no picture involved is unchanged", () => {
  assert.deepEqual(drawn.describeChart(null), { supported: false, reason: "not-a-chart" });
  const config = { type: "bar", data: { labels: ["A", "B"], datasets: [{ label: "S", data: [1, 2] }] } };
  assert.deepEqual(drawn.describeChart({ config, getDatasetMeta: () => ({ data: [] }), isDatasetVisible: () => true, width: 300, height: 150 }), { supported: false, reason: "not-drawn" });
});

// A legend key is read as its border alone only when the border is at least as wide as the box, or a round key's diameter.
const CD141_KEYS = require("../src/chartjs-drawn-keys.js");

test("a legend key is its border alone only where the border is at least as wide as the box", () => {
  const item = (width) => ({ fillStyle: "rgb(255, 0, 0)", strokeStyle: "rgb(0, 0, 255)", lineWidth: width });
  const box = { width: 12, height: 12 };
  const alone = { fill: null, border: "rgb(0, 0, 255)" };
  const both = { fill: "rgb(255, 0, 0)", border: "rgb(0, 0, 255)" };
  // A plain 12 by 12 box stroked 11.8 wide leaves a thin stripe of fill, which is still part of the key.
  assert.deepEqual(CD141_KEYS.legendKeyOf({}, item(11.8), false, box), both);
  assert.deepEqual(CD141_KEYS.legendKeyOf({}, item(12), false, box), alone);
  // A round key is drawn at radius height * sqrt(2) / 2 (8.485 for a box 12 high), so its diameter is 16.97.
  const circle = (width) => CD141_KEYS.legendKeyOf({}, { ...item(width), pointStyle: "circle" }, true, box);
  assert.deepEqual(circle(16.9), both);
  assert.deepEqual(circle(17), alone);
});

// CD-141b (owner ruling 451.2): a pie or doughnut segment the page switched off is told as that and nothing else. Node has no canvas, so the
// helper is tested on fake charts, and the two places that use it are read off the built source (comment lines left out): the arcs check skips
// the segment before it reads its arc, and the pixel check skips it before it leaves it out. The drawn runner proves the whole call on a pie.
test("CD-141b: itemSwitchedOff is true only where the chart says the item is off", () => {
  assert.equal(typeof drawn.itemSwitchedOff, "function", "the build has no itemSwitchedOff()");
  const chart = (off) => ({ getDataVisibility: (item) => !off.includes(item) });
  assert.equal(drawn.itemSwitchedOff(chart([1]), 1), true);
  assert.equal(drawn.itemSwitchedOff(chart([1]), 0), false);
  assert.equal(drawn.itemSwitchedOff(chart([1, 3]), 3), true);
  assert.equal(drawn.itemSwitchedOff(chart([]), 2), false);
  // A chart with no getDataVisibility (a fake, or a Chart.js without it) switches nothing off.
  assert.equal(drawn.itemSwitchedOff({}, 0), false);
});

// A legend label function is read past only where its entries are drawn as Chart.js's own are: a fake chart whose "own" function is given.
const legendChart = (own, items, { display = true, fn = () => [], type = "bar" } = {}) => ({
  config: { type, options: { plugins: { legend: { labels: { generateLabels: fn } } } } },
  constructor: { overrides: {}, defaults: { plugins: { legend: { labels: { generateLabels: own } } } } },
  legend: { options: { display }, legendItems: items },
});
const entry = (datasetIndex, more = {}) => ({ text: `S${datasetIndex}`, datasetIndex, fillStyle: "#005c84", strokeStyle: "#005c84", lineWidth: 1, fontColor: "#666", lineDash: [], hidden: false, ...more });
const twoEntries = () => [entry(0), entry(1, { fillStyle: "#c83c28" })];

test("legendEntriesAsChartsOwn is true where the entries differ from Chart.js's own in their text and order alone", () => {
  const entries = drawn.legendEntriesAsChartsOwn;
  assert.equal(typeof entries, "function", "the build has no legendEntriesAsChartsOwn()");
  assert.equal(entries(legendChart(twoEntries, twoEntries())), true);
  assert.equal(entries(legendChart(twoEntries, twoEntries().reverse())), true);
  assert.equal(entries(legendChart(twoEntries, twoEntries().map((e) => ({ ...e, text: "Renamed" })))), true, "the text is checkLegendEntries' to compare");
  assert.equal(entries(legendChart(twoEntries, [entry(0)])), true, "a missing entry is checkLegendEntries' to tell");
  assert.equal(entries(legendChart(twoEntries, [])), true);
});

test("legendEntriesAsChartsOwn is false where an entry is drawn any other way", () => {
  const entries = drawn.legendEntriesAsChartsOwn;
  const changed = (change) => legendChart(twoEntries, twoEntries().map((e, i) => (i === 0 ? change(e) : e)));
  assert.equal(entries(changed(({ fontColor, ...rest }) => rest)), false, "no text colour");
  assert.equal(entries(changed((e) => ({ ...e, fontColor: "#eee" }))), false, "another text colour");
  assert.equal(entries(changed((e) => ({ ...e, fillStyle: "#c83c28" }))), false, "another key colour");
  assert.equal(entries(changed((e) => ({ ...e, hidden: true }))), false, "struck through");
  assert.equal(entries(changed((e) => ({ ...e, pointStyle: "cross" }))), false, "a field Chart.js's own does not set");
  assert.equal(entries(changed((e) => ({ ...e, lineDash: [4, 4] }))), false, "dashes");
  assert.equal(entries(legendChart(() => { throw new Error("no"); }, twoEntries())), false, "Chart.js's own cannot be read");
});

test("legendEntriesAsChartsOwn is false where a series is listed twice and no named series is left out", () => {
  const entries = drawn.legendEntriesAsChartsOwn;
  assert.equal(entries(legendChart(twoEntries, [...twoEntries(), entry(0)])), false);
  assert.equal(entries(legendChart(twoEntries, [entry(0), entry(0)])), true, "the series left out is checkLegendEntries' to tell");
  const unnamed = () => [entry(0, { text: undefined }), entry(1, { fillStyle: "#c83c28" })];
  assert.equal(entries(legendChart(unnamed, [entry(1, { fillStyle: "#c83c28" }), entry(1, { fillStyle: "#c83c28" })])), false, "nothing tells an unnamed series left out");
});

test("legendEntriesAsChartsOwn pairs a pie's entries by their segment, and leaves an entry for nothing listed to the legend check", () => {
  const entries = drawn.legendEntriesAsChartsOwn;
  const segments = () => [{ text: "A", index: 0, fontColor: "#666" }, { text: "B", index: 1, fontColor: "#666" }];
  assert.equal(entries(legendChart(segments, segments().reverse(), { type: "pie" })), true);
  assert.equal(entries(legendChart(segments, [{ text: "A", index: 0 }], { type: "pie" })), false, "no text colour");
  assert.equal(entries(legendChart(segments, [{ text: "Fruit", datasetIndex: 0 }], { type: "pie" })), true, "a dataset's entry on a pie is refused by the legend check");
});

test("legendEntriesAsChartsOwn asks nothing of a chart with no legend label function, or with its legend off", () => {
  const entries = drawn.legendEntriesAsChartsOwn;
  const unread = () => { throw new Error("Chart.js's own was read"); };
  assert.equal(entries(legendChart(unread, [], { display: false })), true);
  assert.equal(entries(legendChart(unread, [], { fn: null })), true);
});

test("CD-141b: the arcs check and the pixel check skip a switched-off segment before they read its arc", () => {
  const code = (file) =>
    readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8")
      .split("\n")
      .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
      .join("\n");
  const drawnText = code("chartjs-drawn.js");
  const arcs = drawnText.slice(drawnText.indexOf("function checkArcs("));
  const skip = arcs.indexOf("if (itemSwitchedOff(chart, item)) return;");
  const firstRead = arcs.indexOf("endOf(element, ARC_PROPS)");
  assert.ok(skip > 0 && firstRead > 0 && skip < firstRead, "checkArcs must skip a switched-off segment before it reads the segment's arc");
  // The one difference the segment still gives is its own: checkElementsPlaced names it, with its kind.
  assert.ok(/if \(family === "proportion" && itemSwitchedOff\(chart, item\)\) found\.push\(difference\(`\$\{family === "proportion" \? "segment" : "item"\} \$\{item\} is hidden`, "item-switched-off", \{ item \}\)\);/.test(drawnText));
  const pixelText = code("chartjs-drawn-pixels.js");
  const loop = pixelText.indexOf("for (let item = 0; item < arcs.length; item += 1) {");
  const leaveOut = pixelText.indexOf("meta.data = arcs.filter((_, k) => k !== item);");
  const pixelSkip = pixelText.indexOf("if (itemSwitchedOff(chart, item)) continue;");
  assert.ok(loop > 0 && pixelSkip > loop && pixelSkip < leaveOut, "the pixel check must skip a switched-off segment before it leaves the segment out");
});

// CD-142 (owner ruling 451.3): a title the picture hides stays in the words, with a title-not-seen warning.
test("CD-142: a hidden title is one warning for that title; two titles are two warnings, one title twice is one, and the text is escaped", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  const claims = { ...CD142_BAR_CLAIMS, title: 'Pets <by> "day" & night' };
  const one = drawn.withWarnings(words, [drawn.difference("a", "title-not-seen", { title: "chart" }), drawn.difference("b", "title-not-seen", { title: "chart" })], claims);
  assert.equal(one.warnings.length, 1);
  assert.equal(one.warnings[0].sentence, 'The picture does not show the title "Pets <by> "day" & night" clearly.');
  assert.equal(one.warnings[0].sentenceHTML, "The picture does not show the title &quot;Pets &lt;by&gt; &quot;day&quot; &amp; night&quot; clearly.");
  const two = drawn.withWarnings(words, [drawn.difference("a", "title-not-seen", { title: "x" }), drawn.difference("b", "title-not-seen", { title: "y" })], claims);
  assert.deepEqual(two.warnings.map((w) => w.title), ["x", "y"]);
  assert.equal(two.short, `${words.short} ${two.warnings[0].sentence} ${two.warnings[1].sentence}`);
});

test("CD-142: the title checks no longer set an override, and each of the three places gives title-not-seen", () => {
  const code = readFileSync(new URL("../src/chartjs-drawn.js", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n");
  assert.equal(/overrides\.title = true|overrides\[key\] = true/.test(code), false, "an override is still set for a hidden title");
  // The places that GIVE the kind are difference(...) calls (the sentence's case and the subject's test only name it).
  assert.equal((code.match(/difference\([^\n]*"title-not-seen"/g) || []).length, 3, "three places give title-not-seen (the chart title, an axis title, the picture step)");
  assert.equal(drawn.titleIdOf({ model: { orientation: "horizontal" } }, "domainTitle"), "y");
  assert.equal(drawn.titleIdOf({ model: { orientation: "horizontal" } }, "valueTitle"), "x");
  assert.equal(drawn.titleIdOf({ model: { orientation: "vertical" } }, "domainTitle"), "x");
  assert.equal(drawn.titleIdOf({}, "title"), "chart");
});

// CD-144 (owner ruling 456.2): the short description gives each warning's sentence for two or three warnings, and a count from four.
test("CD-144: short gives each sentence in the list's order for one to three warnings, and a plain count from four, in words to nine and digits from 10", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  const many = (n) => drawn.withWarnings(words, Array.from({ length: n }, (_, i) => drawn.difference(`series ${i} cannot be seen`, "series-not-seen", { series: i })), CD141_CLAIMS);
  const one = many(1);
  assert.equal(one.short, `${words.short} ${one.warnings[0].sentence}`);
  for (const n of [2, 3]) {
    const some = many(n);
    assert.equal(some.warnings.length, n);
    assert.equal(some.short, `${words.short} ${some.warnings.map((w) => w.sentence).join(" ")}`, `${n} warnings`);
    assert.equal(some.shortHTML, `${words.shortHTML} ${some.warnings.map((w) => w.sentenceHTML).join(" ")}`, `${n} warnings, HTML`);
  }
  const counts = { 4: "four", 5: "five", 9: "nine", 10: "10", 12: "12" };
  for (const [n, word] of Object.entries(counts)) {
    const some = many(Number(n));
    assert.equal(some.warnings.length, Number(n));
    // CD-164-2 (register 494, ruling 494-4): the count says how many things may be hard to see or tell apart, not "parts that are not shown".
    const said = `The picture has ${word} things that may be hard to see or tell apart. The detailed description lists them.`;
    assert.equal(some.short, `${words.short} ${said}`, `${n} warnings`);
    assert.equal(some.shortHTML, `${words.shortHTML} ${said}`);
    // The detailed description still lists every one (the warnings section of it).
    assert.equal((some.warningsHTML.match(/<li>/g) || []).length, Number(n));
    assert.equal(some.detailed.startsWith(some.warningsHTML), true);
  }
});

// CD-144 (owner ruling 456.1): a series that fails the share with some of it showing is "only small parts of", not "does not show".
test("CD-144 / CD-166-3: a series is series-not-seen only when no mark keeps a quarter of itself and nothing of it shows past a hairline", () => {
  const code = readFileSync(new URL("../src/chartjs-drawn-pixels.js", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n");
  // CD-149 (ruling 463.2): a filled series whose whole series moves a pixel beyond its line and points shows a band of its area, which is also "only small parts".
  // CD-150: only where the series draws an area at all (`areaAlone > 0`): a fill drawn clear has no band.
  // CD-166 (ruling 498-1, register 498): a speck of the series (kept pixels above 0) no longer turns "does not show" into "only parts": under a tenth shows, so the
  // picture does not show it (CD-165 T1: ten blue points under red ones drew ten red dots). The band of an area stays "only parts".
  assert.equal((code.match(/const MARK_SHOWN_SHARE = 0\.25;/g) || []).length, 1, "a mark shows with a quarter of itself");
  assert.equal((code.match(/seen\[mark\] >= MARK_SHOWN_SHARE \* count/g) || []).length, 1, "each mark is held to the share");
  assert.equal((code.match(/if \(!marksShow\(\) && nothingClear\(\)\) \{/g) || []).length, 1, "a series over the share with no mark showing, and nothing past a hairline, is not seen");
  assert.equal((code.match(/else if \(nothingClear\(\)\) note\(notSeen\(\)\);/g) || []).length, 1, "a series under the share is not seen only where nothing lies past a hairline");
  assert.equal((code.match(/const nothingClear = \(\) => clearShown\(\) \+ clearShown\(areaShowing\(\)\) < floor;/g) || []).length, 1, "the filled area's pixels count too");
  assert.equal(/note\(kept > 0/.test(code), false, "a series with a speck of it showing is no longer turned into series-only-parts");
  // CD-163: the kind is removed (register 492), so the call gives no warning for it; the check still makes it, and a series with none showing keeps its sentence.
  const words = lib.chartjs.describe(CD141_BAR);
  assert.deepEqual(drawn.withWarnings(words, [drawn.difference("x", "series-only-parts", { series: 1 })], CD141_CLAIMS).warnings, []);
  assert.equal(drawn.withWarnings(words, [drawn.difference("x", "series-not-seen", { series: 5 })], CD141_CLAIMS).warnings[0].sentence, "The picture does not show series 6.");
});

// CD-144 (J2): a switched-off item is noted for a pie or doughnut only; Chart.js ignores the switch on a line or scatter chart.
test("CD-144: a switched-off item is noted only on the proportion family", () => {
  const code = readFileSync(new URL("../src/chartjs-drawn.js", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n");
  assert.equal((code.match(/if \(family === "proportion" && itemSwitchedOff\(chart, item\)\) found\.push/g) || []).length, 1);
  assert.equal(/if \(itemSwitchedOff\(chart, item\)\) found\.push/.test(code), false, "an ungated note of a switched-off item is left");
});

// CD-144 (J3): one drawn value draws no line segment, so the line's width adds nothing to the reach of that value.
test("CD-144: a series with fewer than two drawn values does not add its line's width to the reach of its value", () => {
  const code = readFileSync(new URL("../src/chartjs-drawn-pixels.js", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n");
  assert.equal((code.match(/const segmentWidth = placesOf\(meta\)\.length >= 2 \? width : 0;/g) || []).length, 1);
  // CD-157-2: the reach is made once, by `reachesOf`, which the tip rule and the strength rule both read.
  assert.equal((code.match(/return mine\.places\.map\(\(place\) => \(Math\.max\(place\.drawn, DEFAULT_POINT_RADIUS\) \+ segmentWidth\) \* ratio\);/g) || []).length, 1);
  assert.equal((code.match(/const reaches = reachesOf\(meta, mine, ratio\);/g) || []).length, 1);
});

// CD-144 (J4): a scatter chart's two axis titles are two things, each with its own sentence.
test("CD-144: two scatter axis titles painted over give one warning each, in the order the checks found them, and one axis twice gives one", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  const both = drawn.withWarnings(words, [drawn.difference("a", "title-part-seen", { axis: "x" }), drawn.difference("b", "title-part-seen", { axis: "y" })], CD141_SCATTER);
  assert.deepEqual(both.warnings.map((w) => [w.kind, w.axis]), [["title-part-seen", "x"], ["title-part-seen", "y"]]);
  assert.deepEqual(both.warnings.map((w) => w.sentence), ["The picture shows less than half of the x-axis title.", "The picture shows less than half of the y-axis title."]);
  const twice = drawn.withWarnings(words, [drawn.difference("a", "title-part-seen", { axis: "y" }), drawn.difference("b", "title-part-seen", { axis: "y" })], CD141_SCATTER);
  assert.equal(twice.warnings.length, 1);
  const three = drawn.withWarnings(words, [drawn.difference("t", "title-not-seen", { title: "chart" }), drawn.difference("a", "title-part-seen", { axis: "x" }), drawn.difference("b", "title-part-seen", { axis: "y" })], { ...CD142_SCATTER_CLAIMS });
  assert.equal(three.warnings.length, 3);
  assert.equal(three.short, `${words.short} ${three.warnings.map((w) => w.sentence).join(" ")}`);
});

// CD-144 (J6): a pie's or doughnut's one dataset has no series name in the words, so the sentence names the chart.
test("CD-144: a pie's one switched-off dataset is named the pie, and a doughnut's the doughnut", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  const off = (claims) => drawn.withWarnings(words, [drawn.difference("series 0 is hidden", "series-switched-off", { series: 0 })], claims).warnings[0].sentence;
  assert.equal(off(CD141_PIE), "The picture does not show the pie, because it is switched off.");
  assert.equal(off({ ...CD141_PIE, ring: true }), "The picture does not show the doughnut, because it is switched off.");
  // A bar chart still names its series, or numbers it.
  assert.equal(off(CD141_CLAIMS), 'The picture does not show "Sales 2023", because it is switched off.');
  assert.equal(off({ family: "cartesian" }), "The picture does not show series 1, because it is switched off.");
});

// CD-144 (owner ruling 456.3): a series the config starts switched off is described by the drawn call, and by describe(config).
test("CD-144: the drawn call reads the chart's config without any dataset's own hidden, and describe(config) alone says the series is switched off", () => {
  const dataset = (label, extra) => ({ label, data: [1, 2], ...extra });
  const config = { type: "line", data: { labels: ["A", "B"], datasets: [dataset("Sales", {}), dataset("Costs", { hidden: true }), dataset("Tax", { hidden: false })] } };
  assert.deepEqual(lib.chartjs.describe(config).warnings.map((w) => w.sentence), ['The picture does not show "Costs", because it is switched off.']);
  const read = drawn.configOf({ config });
  const words = lib.chartjs.describe(read);
  assert.equal(words.supported, true, JSON.stringify(words));
  assert.equal(read.data.datasets.some((d) => Object.prototype.hasOwnProperty.call(d, "hidden")), false, "a dataset the call reads still has its own hidden");
  // Nothing in the chart's own config is changed: the datasets keep their hidden, and the config is the same object.
  assert.equal(config.data.datasets[1].hidden, true);
  assert.equal(config.data.datasets[2].hidden, false);
  assert.equal(Object.prototype.hasOwnProperty.call(config.data.datasets[0], "hidden"), false);
  // A dataset with no hidden is passed as it is, and so is the data when no dataset has one.
  assert.equal(read.data.datasets[0], config.data.datasets[0]);
  const plain = { type: "line", data: { labels: ["A"], datasets: [dataset("Sales", {})] } };
  assert.equal(drawn.configOf({ config: plain }).data, plain.data);
  // A getter is kept a getter, and is not read by the copy.
  let reads = 0;
  const withGetter = { type: "line", data: { labels: ["A", "B"], datasets: [Object.defineProperty({ label: "Sales", hidden: true }, "data", { enumerable: true, get() { reads += 1; return [1, 2]; } })] } };
  const copy = drawn.configOf({ config: withGetter }).data.datasets[0];
  assert.equal(reads, 0, "the copy read the data getter");
  assert.equal(typeof Object.getOwnPropertyDescriptor(copy, "data").get, "function");
});

// CD-146 helpers: the code of a source file with its comment lines taken out, so a pin cannot match somebody's documentation.
const cd146Code = (file) =>
  readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n");
const cd146Sentences = (words, differences, claims) => drawn.withWarnings(words, differences, claims);

// CD-146 (ruling 459.1): a filled series whose line and points fail the share while its whole series keeps it is series-fill-only, and says so.
test("CD-146: series-fill-only is a kind of its own, said once at its site, with the sentence ruling 459.1 words", () => {
  const code = cd146Code("chartjs-drawn-pixels.js");
  // CD-149 (ruling 463.2): three sites give it, one for each rule that would otherwise speak of the line (the share, the thin edge, the tip rule),
  // all asked of the one `fillShows`.
  assert.equal((code.match(/"series-fill-only"/g) || []).length, 3, "three sites give series-fill-only");
  assert.equal((code.match(/if \(fillShows\)/g) || []).length, 3, "each asks fillShows");
  // CD-150: the AREA is held to the share by itself (what the series moves beyond its line and points, on the chart and alone), and only where it draws one.
  assert.equal((code.match(/const fillShows = filled && own > 0 && areaAlone > 0 && areaShown >= SEEN_SHARE_ALONE \* areaAlone && /g) || []).length, 1, "the area is held to the share, for a filled series with a line of its own and an area drawn");
  assert.equal((code.match(/const \[areaAlone, areaShown\] = \[wholeAlone - own, count - kept\];/g) || []).length, 1, "the area is what the series moves beyond its line and points");
  const words = lib.chartjs.describe(CD141_BAR);
  // CD-163: the kind is removed (register 492), so the call gives no warning for it, named or numbered.
  assert.deepEqual(cd146Sentences(words, [drawn.difference("x", "series-fill-only", { series: 1 })], CD141_CLAIMS).warnings, []);
  assert.deepEqual(cd146Sentences(words, [drawn.difference("x", "series-fill-only", { series: 4 })], { family: "cartesian" }).warnings, []);
});

// CD-146 (K2): a value the plot's edge cuts is held to the mark the series makes there, not to its reach.
test("CD-146: a speck is no longer than the series' own mark at a value the plot's edge cuts", () => {
  const code = cd146Code("chartjs-drawn-pixels.js");
  assert.equal((code.match(/function ownGroupSides\(mask, rect, places, reaches, ratio\) \{/g) || []).length, 1);
  assert.equal((code.match(/const ownSides = ownGroupSides\(mine\.mask, drawArea, mine\.places, reaches, ratio\);/g) || []).length, 1);
  assert.equal((code.match(/const markIsPoint = !mine\.line \|\| placesOf\(meta\)\.length < 2;/g) || []).length, 1, "the cap is for a series whose own mark at a value is its point");
  // CD-149 (L1): at every value where the series' own mark is its point, not only a value the edge cuts.
  assert.equal((code.match(/Math\.min\(reach, ownDash - OWN_DASH_SLACK_PIXELS, markIsPoint && ownSides\[i\] > 0 \? ownSides\[i\] - OWN_DASH_SLACK_PIXELS : Infinity\)/g) || []).length, 1, "the cap applies at every value with a mark of its own, less the one pixel the dash cap allows (CD-147)");
  assert.equal((code.match(/markedFlags\(marks, drawArea, mine\.places, reaches, ratio, specks, \{ mask: uncutMarks, at: beside \}\)/g) || []).length, 1, "the tip rule reads the capped specks");
});

// CD-146 (ruling 459.2): scatter joins the tip rule; the other uses of LINE_TYPES are as they were.
test("CD-146: a scatter series is held to the half rule, and LINE_TYPES keeps its other uses", () => {
  const code = cd146Code("chartjs-drawn-pixels.js");
  assert.equal((code.match(/const MARKED_TYPES = Object\.freeze\(\["line", "radar", "scatter"\]\);/g) || []).length, 1);
  assert.equal((code.match(/if \(!MARKED_TYPES\.includes\(mine\.type\) \|\| mine\.places\.length === 0\) continue;/g) || []).length, 1, "the tip rule's type test reads MARKED_TYPES");
  assert.equal((code.match(/\bLINE_TYPES\b/g) || []).length, 3, "LINE_TYPES: its definition and the two tests of the one-colour band, as before");
  assert.equal((code.match(/LINE_TYPES\.includes\(mine\.type\) && LINE_TYPES\.includes\(earlier\.type\)/g) || []).length, 1);
});

// CD-146 (K3): a warning about the whole covers the same warning told part by part.
test("CD-146: one thing, one sentence: the names of the axes cover each name, a thin ring covers its segments, a segment not shown covers a one-colour pair that names it", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  const kind = (k, fields) => drawn.difference("x", k, fields);
  const radar = { family: "radial", seriesNames: ["Big", "Small"], axisNames: ["A", "B", "C", "D", "E"] };
  // (a) a series off and the names of the axes, then each of the five names: the five go, and short counts two warnings, not seven.
  const names = cd146Sentences(words, [kind("series-switched-off", { series: 1 }), kind("axis-names-not-seen", {}), ...[0, 1, 2, 3, 4].map((item) => kind("axis-name-not-seen", { item }))], radar);
  assert.deepEqual(names.warnings.map((w) => w.kind), ["series-switched-off", "axis-names-not-seen"]);
  assert.equal(names.short, `${words.short} ${names.warnings.map((w) => w.sentence).join(" ")}`);
  assert.equal(names.short.includes("things that may be hard to see"), false, "two warnings are told one by one");
  // The names alone, with no whole-names warning, are told one by one.
  assert.deepEqual(cd146Sentences(words, [0, 1].map((item) => kind("axis-name-not-seen", { item })), radar).warnings.map((w) => w.kind), ["axis-name-not-seen", "axis-name-not-seen"]);
  // (b) a ring too thin to show its colours, and its three segments: one warning.
  const pie = { family: "proportion", ring: true, segmentNames: ["Red", "Blue", "Green"] };
  const ring = cd146Sentences(words, [kind("ring-thin", {}), ...[0, 1, 2].map((item) => kind("segment-not-seen", { item }))], pie);
  assert.deepEqual(ring.warnings.map((w) => w.kind), ["ring-thin"]);
  // Segments not shown with no thin ring are told one by one.
  assert.deepEqual(cd146Sentences(words, [0, 1].map((item) => kind("segment-not-seen", { item })), pie).warnings.map((w) => w.kind), ["segment-not-seen", "segment-not-seen"]);
  // (c) a segment not shown, and a one-colour pair that names it, either as `item` or as `other`: the pair goes.
  const sliver = cd146Sentences(words, [kind("segment-not-seen", { item: 2 }), kind("segments-one-colour", { item: 2, other: 0 })], pie);
  assert.deepEqual(sliver.warnings.map((w) => w.kind), ["segment-not-seen"]);
  const sliverOther = cd146Sentences(words, [kind("segment-not-seen", { item: 0 }), kind("segments-one-colour", { item: 2, other: 0 })], pie);
  assert.deepEqual(sliverOther.warnings.map((w) => w.kind), ["segment-not-seen"]);
  // A pair that names no segment that is not shown is not told either (CD-163: segments-one-colour is a removed kind): only the segment is.
  const kept = cd146Sentences(words, [kind("segment-not-seen", { item: 1 }), kind("segments-one-colour", { item: 2, other: 0 })], pie);
  assert.deepEqual(kept.warnings.map((w) => w.kind), ["segment-not-seen"]);
  // The count in short is the warnings kept: a radar with a series off, the names and five names, and two more checks, is four warnings kept, not nine.
  const four = cd146Sentences(words, [kind("series-switched-off", { series: 1 }), kind("axis-names-not-seen", {}), ...[0, 1, 2, 3, 4].map((item) => kind("axis-name-not-seen", { item })), kind("legend-not-seen", {}), kind("page-paint", {})], radar);
  assert.equal(four.warnings.length, 4);
  assert.equal(four.short, `${words.short} The picture has four things that may be hard to see or tell apart. The detailed description lists them.`);
});

// CD-146 (ruling 459.3): the sentence for two series in one colour close together.
test("CD-146: series-one-band says the two are hard to tell apart", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  // CD-163: the kind is removed (register 492), so the call tells nothing of it.
  assert.deepEqual(cd146Sentences(words, [drawn.difference("x", "series-one-band", { series: 0, other: 1 })], CD141_CLAIMS).warnings, []);
  assert.equal(cd146Code("chartjs-drawn.js").includes("so they are hard to tell apart"), false, "its sentence is gone");
  assert.equal(cd146Code("chartjs-drawn.js").includes("look like one line"), false, "the old sentence is gone");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// CD-149: the words and the sources behind rulings 463.2 and 463.3 and the review's L4 (the pixel behaviour is in chartjs-drawn-pixels.test.mjs).
// ---------------------------------------------------------------------------------------------------------------------------------

test("CD-149 (463.3): series-few-points says fewer than half of the points of the series show, by its own name or its number", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  // CD-163: the kind is removed (register 492), so the call tells nothing of it, by name or by number.
  assert.deepEqual(cd146Sentences(words, [drawn.difference("x", "series-few-points", { series: 1 })], CD141_CLAIMS).warnings, []);
  assert.deepEqual(cd146Sentences(words, [drawn.difference("x", "series-few-points", { series: 4 })], { family: "cartesian" }).warnings, []);
  assert.equal(cd146Code("chartjs-drawn.js").includes("fewer than half of the points of"), false, "its sentence is gone");
  // A removed kind still claims its subject, so a kept warning about the same series that comes after it is not told either (as before the cut).
  assert.deepEqual(cd146Sentences(words, [drawn.difference("x", "series-few-points", { series: 1 }), drawn.difference("x", "series-not-seen", { series: 1 })], CD141_CLAIMS).warnings, []);
  assert.deepEqual(cd146Sentences(words, [drawn.difference("x", "series-not-seen", { series: 1 }), drawn.difference("x", "series-few-points", { series: 1 })], CD141_CLAIMS).warnings.map((w) => w.kind), ["series-not-seen"]);
});

test("CD-149 (L6): series-fill-only says the points where the series draws no line, and the line where it does or where nothing says", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  // CD-163: the kind is removed (register 492), so none of its three readings gives a warning.
  const said = (fields) => cd146Sentences(words, [drawn.difference("x", "series-fill-only", { series: 0, ...fields })], CD141_CLAIMS).warnings;
  assert.deepEqual(said({ drawsLine: true }), []);
  assert.deepEqual(said({}), []);
  assert.deepEqual(said({ drawsLine: false }), []);
});

test("CD-153 (M1, ruling 469): series-fill-only says the picture hides the line or points only where none of them shows, and the part that shows where some does", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  // CD-163: the kind is removed (register 492), so no reading of it (none shown, some shown, a line or points, either rule) gives a warning.
  const said = (fields) => cd146Sentences(words, [drawn.difference("x", "series-fill-only", { series: 0, ...fields })], CD141_CLAIMS).warnings;
  for (const fields of [{ drawsLine: true, someShown: false }, { drawsLine: false, someShown: false }, { drawsLine: true, someShown: true }, { drawsLine: true, someShown: true, rule: "half" }, { drawsLine: false, someShown: true, rule: "half" }, { drawsLine: false, someShown: true }]) {
    assert.deepEqual(said(fields), [], JSON.stringify(fields));
  }
  assert.equal(cd146Code("chartjs-drawn.js").includes("but its filled area shows"), false, "its sentences are gone");
});

// CD-163 step 2: the pie and doughnut pair search (two neighbouring segments in one colour) made only segments-one-colour, which the call no longer
// tells, so it and the helpers only it used are gone from the drawn file. Three tests that pinned its source (CD-149 L4, CD-155-2 N5 and N3) went with it.
test("CD-163: the pair search for segments in one colour, and the helpers only it used, are gone from the drawn file", () => {
  const code = cd146Code("chartjs-drawn.js");
  for (const name of ["edgeBetween", "borderPartsFromFill", "colourAtStrength", "borderStrength", "largestPixelShare", "drawnOptionsOf", "spacingGap", "offsetGap", "rimStep", "gapBetween", "PARTING_GAP_PIXELS", "RIM_STEP_PARTING_PIXELS", "OFFSET_ARC_DIVISOR", "SAME_CIRCLE", "THIN_BORDER_STRENGTH", "FULL_BORDER_PIXELS"]) {
    assert.equal(new RegExp(`\\b${name}\\b`).test(code), false, `${name} is gone`);
  }
  assert.equal(/difference\(`segments \$\{/.test(code), false, "no check words two segments in one colour");
  assert.equal(code.split("\n").length < 2000, true, "the drawn file is under 2,000 lines");
});

test("CD-149 (L2): the code reads each series' clip beside its list entry, and the pixel check names no other way to widen what it reads", () => {
  assert.equal(drawn.UNPUBLISHED_READINGS.includes("meta._clip"), true);
  const code = cd146Code("chartjs-drawn-pixels.js");
  assert.equal((code.match(/const clip = meta\._clip;/g) || []).length, 1, "one place reads a series' clip");
  assert.equal((code.match(/const drawArea = clampRect\(/g) || []).length, 1, "one rectangle every series is read over");
});

// CD-164 (register 492): the warnings builder is one copy, in chartjs.js, and describe(config) and describeChart both use it.
test("CD-164: describe(config) and the drawn call build a warned verdict with one copy of the builder", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  const diffs = [drawn.difference("x", "series-not-seen", { series: 1 }), drawn.difference("x", "bars-behind", { series: 0, other: 1 })];
  assert.deepEqual(lib.chartjs.withWarnings(words, diffs, CD141_CLAIMS), drawn.withWarnings(words, diffs, CD141_CLAIMS), "the same verdict from either door");
  assert.equal(cd146Code("chartjs-drawn.js").includes("function warningSentence"), false, "the drawn file holds no second copy of the sentences");
  assert.equal(cd146Code("chartjs-drawn.js").includes("COUNT_WORDS"), false, "nor of the count words");
  const front = cd146Code("chartjs.js");
  assert.equal(/REMOVED_WARNING_KINDS = Object\.freeze\(\[/.test(front), true, "the removed kinds are a frozen array, which Object.freeze really freezes (a frozen Set can still be added to)");
  assert.equal(front.includes("REMOVED_WARNING_KINDS.includes("), true, "and it is read with includes");
});

test("CD-164: one thing gets one sentence whether describe(config) or the picture found it first, and a ring's outlines cover its segments", () => {
  const words = lib.chartjs.describe(CD141_BAR);
  const told = drawn.withWarnings(words, [drawn.difference("config", "series-not-seen", { series: 1 }), drawn.difference("picture", "series-not-seen", { series: 1 })], CD141_CLAIMS);
  assert.deepEqual(told.warnings.map((w) => `${w.kind}:${w.series}`), ["series-not-seen:1"], "a series told by both is told once");
  const pie = lib.chartjs.describe({ type: "pie", data: { labels: ["Red", "Blue", "Green"], datasets: [{ data: [1, 2, 3] }] } });
  const ring = lib.chartjs.withWarnings(pie, [{ kind: "ring-fills-not-seen" }, { kind: "segment-not-seen", item: 0 }, { kind: "segment-not-seen", item: 1 }], { ...CD141_PIE, ring: true });
  assert.deepEqual(ring.warnings.map((w) => w.kind), ["ring-fills-not-seen"], "the ring's outlines are said once and not segment by segment");
  assert.equal(ring.warnings[0].sentence, "The picture draws the doughnut's segments as outlines only.");
  const behind = lib.chartjs.withWarnings(words, [{ kind: "bars-behind", series: 1, other: 0 }], CD141_CLAIMS);
  assert.equal(behind.warnings[0].sentence, 'The picture draws the bars of "Sales <2024> & "new"" behind the bars of "Sales 2023".');
  assert.equal(behind.warningsHTML.includes("&lt;2024&gt;"), true, "an author's name is escaped in the HTML");
});
