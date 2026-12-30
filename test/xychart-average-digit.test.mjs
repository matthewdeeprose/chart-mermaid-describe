// Where a bar chart says a percentage above or below the average and the percentage worked from the printed average is another
// number, the "Average value:" item prints one more digit. Each test reads the whole item and the sentence beside it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("./load.cjs");
const { describe } = globalThis.ChartDescribeChartJs;

// The sentence with a percentage (or null) and the average item, from the detailed description.
function pair(values, type = "bar") {
  const out = describe({ type, data: { labels: values.map((_, i) => `L${i + 1}`), datasets: [{ label: "S", data: values }] } });
  assert.equal(out.supported, true);
  const items = [...out.detailed.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").replace(/&quot;/g, '"'));
  return {
    said: items.map((t) => / (?:is )?((?:more than )?\d+% (?:above|below)) the average/.exec(t)?.[1]).find(Boolean) ?? null,
    average: items.find((t) => t.startsWith("Average value:")) ?? null,
  };
}
const reads = (values, said, average, type) => assert.deepEqual(pair(values, type), { said, average: average === null ? null : `Average value: ${average}.` });

test("an average that disagrees with the percentage beside it takes one more digit", () => {
  reads([0.01, 0.04], "60% above", "0.025");
  reads([0.11, 0.02], "69% above", "0.065");
  reads([0.07, 0.26], "58% above", "0.165");
  reads([0, 0.7, 0.3, 0.1], "155% above", "0.275");
  reads([0, 5, 6], "64% above", "3.667");
});

test("an average that agrees with the percentage beside it is left as it was", () => {
  reads([10, 20, 30, 40, 100], "150% above", "40");
  reads([0.2, 0.03, 0.04], "122% above", "0.09");
  reads([100, 101, 500], "114% above", "234");
});

test("the lowest value below the average is checked the same way, downwards", () => {
  reads([0.01, 0.09, 0.1], "85% below", "0.067");
  reads([1, 9, 10, 11], "87% below", "7.75");
});

test("the added digit is rounded half away from zero from the exact average", () => {
  // The exact mean is 1.005, and its double lies a hair below the tie.
  reads([2.01, 0], "100% above", "1.005");
  // The exact mean is 0.0625: two decimals read 0.06, and three read 0.063.
  reads([0.025, 0.1], "60% above", "0.063");
});

test('"more than 99% below" stands where the printed average gives 99 or more', () => {
  reads([1, 1000, 1000, 1000], "more than 99% below", "750");
});

test("where the added digit is a zero the average stays as it was, with no trailing zero", () => {
  // The exact mean is 0.0301: three decimals read 0.030.
  reads([0.0602, 0], "100% above", "0.03");
});

test("a line chart says neither figure", () => {
  reads([0.01, 0.04], null, null, "line");
});

test("a chart whose sentence gives no percentage keeps its average", () => {
  reads([0.01, 0.02, 0.02], null, "0.017");
});
