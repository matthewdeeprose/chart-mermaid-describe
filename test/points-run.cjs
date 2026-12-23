// Runs one scatter golden entry and returns every output it produces. The points goldens hold a Chart.js config
// and what describe() gave for it; a described chart also keeps the plain-text and Markdown tiers of the same model.
// encode() writes a config in the tagged form load.cjs decodes, so -0, Infinity and NaN survive JSON.
"use strict";

const lib = require("./load.cjs");

let nextId = 0;

/**
 * A value in the tagged form that load.cjs's decode reads back.
 * @param {*} value - A config, or any part of one, with no repeated objects
 * @returns {*} The tagged value
 */
function encode(value) {
  if (value === undefined) return { $: "undefined" };
  if (typeof value === "number") {
    if (Number.isNaN(value)) return { $: "NaN" };
    if (value === Infinity) return { $: "Infinity" };
    if (value === -Infinity) return { $: "-Infinity" };
    if (Object.is(value, -0)) return { $: "-0" };
    return value;
  }
  if (value === null || typeof value !== "object") return value;
  const id = nextId++;
  if (Array.isArray(value)) return { $: "array", id, v: value.map(encode) };
  const v = {};
  for (const key of Object.keys(value)) v[key] = encode(value[key]);
  return { $: "obj", id, v };
}

/**
 * describe() on the entry's config, and for a described chart the text and Markdown tiers of the same model.
 * @param {{args: Array}} entry - A golden entry, its one argument the tagged config
 * @returns {Object} The outputs
 */
function runPointsEntry(entry) {
  const [config] = lib.decodeArgs(entry.args);
  const result = lib.chartjs.describe(config);
  if (!result.supported) return { describe: result };
  const [fresh] = lib.decodeArgs(entry.args);
  const built = lib.charts.buildPointsModel(lib.chartjsPoints.toPointsShape(lib.chartjs.toModel(fresh), fresh));
  const plain = lib.render.renderText(built);
  const markdown = lib.render.renderMarkdown(built);
  return {
    describe: result,
    textShort: plain.short,
    textDetailed: plain.detailed,
    markdownShort: markdown.short,
    markdownDetailed: markdown.detailed,
    modelErrors: lib.model.semanticErrors(built),
  };
}

module.exports = { encode, runPointsEntry };
