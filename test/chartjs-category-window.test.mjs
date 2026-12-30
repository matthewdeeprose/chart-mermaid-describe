// A bar or line chart whose category axis shows only some of its names is described from its data, and says which names the
// picture shows, in the paragraph a number window already has. It stays refused where that sentence might not be true.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const NAMES = ["Jan", "Feb", "Mar", "Apr", "May"];
const INVALID = { supported: false, reason: "invalid-config" };
const series = (label, data, extra) => ({ label, data, backgroundColor: "#005c84", borderColor: "#005c84", ...extra });
const second = (extra) => ({ label: "T", data: [45, 35, 28, 26, 30], backgroundColor: "#8a1c1c", borderColor: "#8a1c1c", ...extra });

function chart(window, { type = "line", labels = NAMES, data, ds = {}, more = [], options = {}, horizontal = false, value } = {}) {
  const scales = { [horizontal ? "y" : "x"]: { ...window }, ...(value ? { [horizontal ? "x" : "y"]: value } : {}) };
  return {
    type,
    data: { labels: labels.slice(), datasets: [series("S", data || labels.map((_, i) => 10 + i), ds), ...more] },
    options: { ...(horizontal ? { indexAxis: "y" } : {}), ...options, scales },
  };
}

const many = (count) => Array.from({ length: count }, (_, i) => `Item ${i + 1}`);
const paragraph = (from, to, first = "Jan", last = "May", noun = "month") => {
  const shown = from === to ? `"${from}"` : `"${from}" to "${to}"`;
  return `The picture shows only ${shown}. The figures here cover every ${noun}, from "${first}" to "${last}".`;
};
const words = (html) => html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"');

/** The chart is described, holds the paragraph once, and is otherwise the same chart with the window taken off. */
function shows(window, from, to, how = {}, about) {
  const got = describe(chart(window, how));
  assert.equal(got.supported, true, `${JSON.stringify(window)} ${got.reason}`);
  const { min, max, ...kept } = window;
  const twin = describe(chart(kept, how));
  const found = got.detailed.match(/<p>(The picture shows only [\s\S]*?)<\/p>\n?/);
  assert.ok(found, `${JSON.stringify(window)}: no paragraph`);
  assert.equal(words(found[1]), paragraph(from, to, ...(about || [])), JSON.stringify(window));
  assert.equal(got.detailed.replace(found[0], ""), twin.detailed, JSON.stringify(window));
  assert.equal(got.short, twin.short);
}

const refused = (window, how, why) => assert.deepEqual(describe(chart(window, how)), INVALID, why || JSON.stringify([window, how]));

for (const type of ["line", "bar"]) {
  for (const horizontal of [false, true]) {
    test(`a ${horizontal ? "horizontal " : ""}${type} chart says which names a window leaves in the picture`, () => {
      const how = { type, horizontal };
      shows({ min: "Mar" }, "Mar", "May", how);
      shows({ max: "Mar" }, "Jan", "Mar", how);
      shows({ min: "Feb", max: "Apr" }, "Feb", "Apr", how);
      shows({ min: "May" }, "May", "May", how);
      shows({ min: 2 }, "Mar", "May", how);
      shows({ min: 1, max: "Apr" }, "Feb", "Apr", how);
      shows({ type: "category", min: "Mar", max: "Mar" }, "Mar", "Mar", how);
    });
  }
}

test("two series of one kind, a filled line, points switched off and a reversed axis are described", () => {
  shows({ min: "Mar" }, "Mar", "May", { more: [second()] });
  shows({ min: "Mar" }, "Mar", "May", { type: "bar", more: [second()] });
  shows({ min: "Mar" }, "Mar", "May", { ds: { fill: true } });
  shows({ min: "Mar" }, "Mar", "May", { ds: { pointRadius: 0 } });
  shows({ min: "Mar" }, "Mar", "May", { ds: { type: "bar" } });
  shows({ min: "Mar", reverse: true }, "Mar", "May");
  shows({ min: "Mar" }, "Mar", "May", { value: { min: 0, max: 100 } });
});

test("an end that is neither one name nor one position, or ends in the wrong order, stay refused", () => {
  for (const window of [{ min: "June" }, { min: 9 }, { min: 1.5 }, { min: "2" }, { min: "Apr", max: "Feb" }]) {
    refused(window);
    refused(window, { type: "bar" });
  }
  refused({ min: "Mar" }, { labels: ["Jan", "Mar", "Feb", "Mar", "May"] }, "an end named twice");
  refused({ min: "Mar" }, { labels: ["Jan", "Jan", "Mar", "Apr", "May"] }, "another name written twice");
});

test("a chart whose picture could show something of a name left out stays refused", () => {
  const window = { min: "Mar" };
  refused({ ...window, offset: true }, {}, "a padded line");
  refused({ ...window, offset: false }, { type: "bar" }, "bars with no padding");
  refused(window, { options: { clip: false } });
  refused(window, { type: "bar", ds: { clip: 0 } });
  refused(window, { options: { datasets: { line: { clip: false } } } });
  refused(window, { more: [second({ type: "bar" })] }, "a line beside a bar");
  refused(window, { type: "bar", ds: { type: "line" } }, "a line in a bar chart, which pads it");
  refused(window, { data: [10, null, 30, 40, 50] });
  refused(window, { value: { min: 12 } }, "a value axis that cuts too");
  refused(window, { ds: { xAxisID: "other" } });
});

test("settings on options.scale that the window does not account for keep the chart refused", () => {
  for (const scale of [{ min: 1 }, { offset: true }, { grace: 1 }, { stacked: true }, { type: "linear" }]) {
    const got = describe(chart({ min: "Mar" }, { options: { scale } }));
    assert.equal(got.supported, false, JSON.stringify(scale));
  }
});

test("a single stacked series keeps the reason stacked", () => {
  assert.deepEqual(describe(chart({ min: "Mar" }, { type: "bar", value: { stacked: true } })), { supported: false, reason: "stacked" });
});

test("bars wider than their category stay refused", () => {
  for (const ds of [{ barPercentage: 2 }, { categoryPercentage: 1.5 }, { barThickness: 30 }, { barThickness: "flex" }]) {
    refused({ min: "Mar" }, { type: "bar", ds });
  }
  shows({ min: "Mar" }, "Mar", "May", { type: "bar", ds: { barPercentage: 1, categoryPercentage: 1 } });
  shows({ min: "Mar" }, "Mar", "May", { type: "bar", ds: { maxBarThickness: 20 } });
});

test("a line whose left-out points could show at the edge stays refused", () => {
  const labels = many(30);
  const about = ["Item 1", "Item 30", "category"];
  refused({ min: "Item 3", max: "Item 27" }, { labels }, "25 names shown, with points");
  refused({ min: "Mar" }, { ds: { pointRadius: 30 } });
  shows({ min: "Item 6", max: "Item 25" }, "Item 6", "Item 25", { labels }, about);
  shows({ min: "Item 3", max: "Item 27" }, "Item 3", "Item 27", { labels, ds: { pointRadius: 0 } }, about);
  shows({ min: "Item 3", max: "Item 27" }, "Item 3", "Item 27", { labels, type: "bar" }, about);
});

test("one name shown on a line with no point there stays refused, as nothing is drawn", () => {
  refused({ min: "Mar", max: "Mar" }, { ds: { pointRadius: 0 } });
  refused({ min: "Mar", max: "Mar" }, { ds: { pointStyle: false } });
  refused({ min: "Mar", max: "Mar" }, { more: [second({ pointRadius: 0 })] });
});

test("a scale with names of its own is read as before", () => {
  const got = describe(chart({ min: "Mar", labels: ["Mar", "Apr", "May", "Jan", "Feb"] }));
  assert.equal(got.supported, true, got.reason);
  assert.doesNotMatch(got.detailed, /The picture shows only/);
  refused({ min: "Apr", labels: ["Mar", "Apr", "May", "Jan", "Feb"] });
});
