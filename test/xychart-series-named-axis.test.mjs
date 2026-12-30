// A y-axis title that is only the name of one of several series (a tool titles the axis after its first series) is not said
// as what the chart shows. Two or three series are named instead; with four or more, or with a series that has no name, the
// opening reads as it does with no y-axis title. The axis sentence still gives the title.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const LABELS = ["January", "February", "March"];
const chart = (names, title, type = "bar") => ({
  type,
  data: { labels: LABELS, datasets: names.map((label, i) => ({ ...(label === null ? {} : { label }), data: [1 + i, 2 + i * 3, 3 + i] })) },
  options: title === null ? {} : { scales: { y: { title: { display: true, text: title } } } },
});
const describe = (names, title, type) => {
  const got = lib.chartjs.describe(chart(names, title, type));
  assert.equal(got.supported, true, got.reason);
  return got;
};
const opening = (got) => got.detailed.match(/<p>[\s\S]*?<\/p>/)[0];

const TWO = ["North", "South"];
const THREE = ["North", "South", "East"];

test("two series are both named, in both tiers, whichever the title names", () => {
  for (const title of TWO) {
    const got = describe(TWO, title);
    assert.ok(got.short.startsWith('A bar chart showing "North" and "South" for three months.'), got.short);
    assert.ok(opening(got).startsWith('<p>This bar chart shows "North" and "South" for three months'), opening(got));
  }
});

test("three series are named with no comma before 'and'", () => {
  const got = describe(THREE, "North", "line");
  assert.ok(got.short.startsWith('A line chart showing "North", "South" and "East" over three months.'), got.short);
  assert.ok(opening(got).startsWith('<p>This line chart shows "North", "South" and "East" over three months'), opening(got));
});

test("the sentence about the axes still gives the title", () => {
  assert.ok(describe(TWO, "North").detailed.includes('the y-axis is titled "North"'));
});

test("a title and a name match whatever their letter case and the spaces around them", () => {
  const got = describe(TWO, "  nORTH ");
  assert.ok(got.short.startsWith('A bar chart showing "North" and "South" '), got.short);
  assert.ok(describe([" North ", "South"], "north").short.startsWith('A bar chart showing " North " and "South" '));
});

const DROPPED = {
  "four series": ["North", "South", "East", "West"],
  "seven series": ["North", "South", "East", "West", "Central", "Coast", "Islands"],
  "two series, one with no name": ["North", null],
  "three series, one with no name": ["North", "South", null],
  "two series of one name": ["North", "North"],
  "three series, two of one name": ["North", "South", "North"],
};

for (const [name, names] of Object.entries(DROPPED)) {
  test(`${name}: each opening reads as it does with no y-axis title`, () => {
    const got = describe(names, "North");
    const twin = describe(names, null);
    assert.equal(got.short, twin.short);
    assert.equal(got.shortHTML, twin.shortHTML);
    assert.equal(opening(got), opening(twin));
    assert.ok(got.detailed.includes('the y-axis is titled "North"'), got.detailed);
  });
}

test("a title that is no series' name is said as before", () => {
  const got = describe(TWO, "Sales (£)");
  assert.ok(got.short.startsWith('A bar chart showing "Sales (£)" for three months.'), got.short);
  assert.ok(opening(got).startsWith('<p>This bar chart shows "Sales (£)" for three months'), opening(got));
});

test("a chart with one series is said as before", () => {
  // The title is spelled unlike the name, so the test can tell which of the two was said.
  const got = describe(["North"], "NORTH");
  assert.ok(got.short.startsWith('A bar chart showing "NORTH" for three months.'), got.short);
  assert.ok(opening(got).startsWith('<p>This bar chart shows "NORTH" for three months'), opening(got));
});

test("a name holding a quote mark and an ampersand is escaped once", () => {
  const name = 'N "q" & co';
  const got = describe([name, "South"], name);
  assert.ok(got.short.startsWith('A bar chart showing "N "q" & co" and "South" '), got.short);
  assert.ok(opening(got).startsWith('<p>This bar chart shows "N &quot;q&quot; &amp; co" and "South" '), opening(got));
});
