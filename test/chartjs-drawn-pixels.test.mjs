// The pixel check of the drawn-chart call (src/chartjs-drawn-pixels.js) in Node, on a FAKE canvas: a pixel buffer, a context that reads and
// writes it, and a chart whose draw() paints each visible series' rectangles. It proves the check's own logic (the floor, the order, the
// restore, the refusals), never what Chart.js draws: that is test/drawn/run-drawn.mjs in a browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pixels = require("../src/chartjs-drawn-pixels.js");

const W = 60;
const H = 40;
const AREA = { left: 4, top: 4, right: 56, bottom: 36 };

class FakeContext {
  constructor(buffer) {
    this.buffer = buffer;
    this.texts = [];
    this.reads = 0;
  }
  getImageData(x, y, w, h) {
    this.reads += 1;
    if (this.taint) throw Object.assign(new Error("tainted"), { name: "SecurityError" });
    const data = new Uint8ClampedArray(w * h * 4);
    for (let row = 0; row < h; row += 1) data.set(this.buffer.subarray(((y + row) * W + x) * 4, ((y + row) * W + x + w) * 4), row * w * 4);
    return { data, width: w, height: h };
  }
  putImageData(image, x, y) {
    for (let row = 0; row < image.height; row += 1) this.buffer.set(image.data.subarray(row * image.width * 4, (row + 1) * image.width * 4), ((y + row) * W + x) * 4);
  }
  fill() {
    this.fills = (this.fills || 0) + 1;
  }
  fillText(text, x, y) {
    this.texts.push([String(text), x, y]);
    // Text with ink (a map of text to the rectangle, or the list of rectangles, it paints) leaves pixels, as drawn text does.
    const ink = this.ink && this.ink.get(String(text));
    if (ink) for (const rect of [].concat(ink)) paint(this.buffer, rect, [0, 0, 0]);
  }
  strokeText(text, x, y) {
    this.texts.push([String(text), x, y, "stroke"]);
  }
}

/** The pixels of a rectangle, opaque in one colour: { x, y, w, h, rgb } painted into a buffer. */
function paint(buffer, rect, rgb, alpha = 255) {
  for (let y = rect.y; y < rect.y + rect.h; y += 1) for (let x = rect.x; x < rect.x + rect.w; x += 1) buffer.set([...rgb, alpha], (y * W + x) * 4);
}

/** CD-155-2: a rectangle laid OVER what the buffer holds at `alpha`, as a canvas blends it: a see-through cover over a dot. */
function paintOver(buffer, rect, rgb, alpha) {
  const src = alpha / 255;
  for (let y = rect.y; y < rect.y + rect.h; y += 1) {
    for (let x = rect.x; x < rect.x + rect.w; x += 1) {
      const i = (y * W + x) * 4;
      const dst = buffer[i + 3] / 255;
      const out = src + dst * (1 - src);
      for (let c = 0; c < 3; c += 1) buffer[i + c] = Math.round((rgb[c] * src + buffer[i + c] * dst * (1 - src)) / out);
      buffer[i + 3] = Math.round(out * 255);
    }
  }
}

/**
 * CD-153: a document whose one-pixel canvas makes the four bytes `colours` gives for a colour string, and refuses (keeps its style) any
 * other string, as a real canvas does. `colours` is { "<colour string>": [red, green, blue, alpha] }.
 */
function colourDocument(colours) {
  return {
    createElement: () => {
      let style = "#000000";
      const context = {
        get fillStyle() {
          return style;
        },
        set fillStyle(value) {
          if (value === "#010203" || colours[value]) style = value;
        },
        fillRect() {},
        getImageData: () => ({ data: Uint8ClampedArray.from(colours[style] || [0, 0, 0, 255]) }),
      };
      return { width: 0, height: 0, getContext: () => context };
    },
  };
}

/**
 * A chart of `metas`: each { index, type, visible, rects: [rect], rgb, data (for arcs: [{ rect, rgb }]) }. draw() clears the canvas, then
 * paints the visible metas last-index first, so meta 0 lies on top. `extra` paints texts: [[text, x, y]].
 */
function fakeChart({ metas, shown, legend, texts = [], drawThrowsOn = null, colours = null }) {
  // CD-149: a line or radar series says it draws its line (Chart.js's resolved showLine, which a real one always carries), unless a test gives it
  // a controller of its own. The tip rule's word for a series with no line is for a series of points.
  for (const meta of metas) {
    if ((meta.type === "line" || meta.type === "radar") && !meta.controller) Object.assign(meta, { controller: { options: { showLine: true } }, dataset: meta.dataset || { options: {} } });
  }
  const buffer = new Uint8ClampedArray(W * H * 4);
  const ctx = new FakeContext(buffer);
  let draws = 0;
  const chart = {
    width: W,
    height: H,
    chartArea: AREA,
    canvas: { width: W, height: H, getBoundingClientRect: () => ({ width: shown ? shown[0] : W, height: shown ? shown[1] : H }), ...(colours ? { ownerDocument: colourDocument(colours) } : {}) },
    ctx,
    legend,
    getSortedVisibleDatasetMetas: () => metas.filter((meta) => meta.visible),
    draw() {
      draws += 1;
      if (drawThrowsOn === draws) throw new Error("draw threw");
      buffer.fill(0);
      for (const meta of metas.filter((m) => m.visible).sort((a, b) => b.index - a.index)) {
        // A fill, as Chart.js's Filler plugin draws one: only for a series whose meta.$filler it finds, under the series' own line.
        if (meta.$filler) for (const rect of meta.fillRects || []) paint(buffer, rect, meta.fillRgb || meta.rgb);
        for (const rect of meta.rects || []) (meta.blend ? paintOver : paint)(buffer, rect, meta.rgb, meta.alpha === undefined ? 255 : meta.alpha);
        for (const arc of meta.data || []) if (arc.rect) paint(buffer, arc.rect, arc.rgb);
        // CD-155-2: a point that paints itself (a value's own element, as Chart.js draws it after the line), which a series' `noPoints` redraw silences.
        for (const point of meta.data || []) if (typeof point.draw === "function") point.draw(buffer);
      }
      for (const [text, x, y] of texts) ctx.fillText(text, x, y);
      // Boxes (a legend, a title, a scale) draw through their own draw method, as chart.boxes do; `after` paints over everything else.
      for (const box of chart.boxes || []) box.draw(chart.chartArea);
      if (chart.after) chart.after();
    },
    draws: () => draws,
  };
  // The page has drawn the chart once before it asks for its words, so the canvas holds Chart.js's own frame.
  chart.draw();
  draws = 0;
  ctx.reads = 0;
  ctx.texts.length = 0;
  return { chart, buffer, ctx };
}

const bars = (extra = {}) => [
  { index: 0, type: "bar", visible: true, rects: [{ x: 10, y: 10, w: 10, h: 10 }], rgb: [200, 0, 0], data: [], ...extra },
  { index: 1, type: "bar", visible: true, rects: [{ x: 30, y: 10, w: 10, h: 10 }], rgb: [0, 0, 200], data: [] },
];
const claims = { family: "cartesian", namesSeriesByLegend: false };

test("a series nothing covers is seen, and the canvas comes back exactly", () => {
  const { chart, buffer } = fakeChart({ metas: bars() });
  chart.draw();
  const before = Uint8ClampedArray.from(buffer);
  const result = pixels.checkSeen(chart, claims);
  assert.deepEqual(result, { differences: [], found: [], legendUnseen: false, shownClear: new Set(), titlesUnseen: [] });
  assert.deepEqual(buffer, before);
});

test("a series wholly under another is refused by its own number, and meta.visible is put back", () => {
  const metas = bars();
  metas[1].rects = [{ x: 10, y: 10, w: 10, h: 10 }]; // exactly under series 0
  const { chart } = fakeChart({ metas });
  const result = pixels.checkSeen(chart, claims);
  assert.equal(result.differences.length, 1);
  assert.match(result.differences[0], /^series 1 cannot be seen: leaving it out moves 0 pixels/);
  assert.deepEqual(metas.map((meta) => meta.visible), [true, true]);
});

test("the floor is 3.7 shown square pixels, and moves with the size the page shows the canvas", () => {
  // Series 0 is 10 pixels (a 5 by 2 rectangle): over 3.7 at the size drawn, under 14.8 when the canvas is shown at half size.
  const small = () => bars({ rects: [{ x: 10, y: 10, w: 5, h: 2 }] });
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: small() }).chart, claims).differences, []);
  const half = pixels.checkSeen(fakeChart({ metas: small(), shown: [W / 2, H / 2] }).chart, claims);
  assert.match(half.differences.join(" "), /series 0 cannot be seen: leaving it out moves 10 pixels, under the 15 that show/);
  // Squeezed one way only counts the larger factor (ruling 5, register 417): shown at the full width and half the height.
  const squeezed = pixels.checkSeen(fakeChart({ metas: small(), shown: [W, H / 2] }).chart, claims);
  assert.match(squeezed.differences.join(" "), /series 0 cannot be seen/);
  // Three pixels is under 3.7 at the size drawn.
  const tiny = pixels.checkSeen(fakeChart({ metas: bars({ rects: [{ x: 10, y: 10, w: 3, h: 1 }] }) }).chart, claims);
  assert.match(tiny.differences.join(" "), /series 0 cannot be seen: leaving it out moves 3 pixels/);
});

test("a pixel that moves less than 51 of 255 is not a pixel that moved", () => {
  // A near-white series is seen: laid over black it moves 250 of 255 (the larger of the two composites counts).
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: bars({ rgb: [250, 250, 250] }) }).chart, claims).differences, []);
  // A series drawn at alpha 40 moves at most 40 of 255 over either ground: no pixel of it moved. At alpha 60 it moves 60: seen.
  const faint = pixels.checkSeen(fakeChart({ metas: bars({ alpha: 40 }) }).chart, claims);
  assert.match(faint.differences.join(" "), /series 0 cannot be seen: leaving it out moves 0 pixels/);
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: bars({ alpha: 60 }) }).chart, claims).differences, []);
});

test("a gradient series too faint to register alone is counted by its faint pixels; one that registers and lies covered is still told", () => {
  const paints = (index) => ({ ...claims, pale: { series: new Set(), items: new Set(), paints: new Set([index]) } });
  // Alpha 40 moves no pixel at the ordinary step (the test above): as a paint it is counted by its faint pixels.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: bars({ alpha: 40 }) }).chart, paints(0)).differences, []);
  const metas = bars();
  metas[1].rects = [{ x: 10, y: 10, w: 10, h: 10 }]; // exactly under series 0
  assert.match(pixels.checkSeen(fakeChart({ metas }).chart, paints(1)).differences.join(" "), /^series 1 cannot be seen: leaving it out moves 0 pixels/);
});

test("the canvas comes back exactly after a refusal and after a draw that throws, and meta.data comes back too", () => {
  const arcs = { index: 0, type: "pie", visible: true, rects: [], rgb: [0, 0, 0], data: [{ rect: { x: 10, y: 10, w: 10, h: 10 }, rgb: [200, 0, 0] }, { rect: { x: 30, y: 10, w: 10, h: 10 }, rgb: [0, 0, 200] }] };
  const original = arcs.data;
  const { chart, buffer } = fakeChart({ metas: [arcs], drawThrowsOn: 3 });
  // The page's own pixels, faint (alpha 30, a step under 51) so they are not refused as paint and the draw that throws is reached.
  paint(buffer, { x: 0, y: 30, w: 5, h: 5 }, [1, 2, 3], 30);
  const before = Uint8ClampedArray.from(buffer);
  const result = pixels.checkSeen(chart, { family: "proportion" });
  assert.match(result.differences.join(" "), /could not be drawn again/);
  assert.deepEqual(buffer, before);
  assert.equal(arcs.data, original);
});

test("a canvas the page painted on is refused, and the page's pixels come back exactly", () => {
  const { chart, buffer } = fakeChart({ metas: bars() });
  chart.draw();
  paint(buffer, { x: 0, y: 30, w: 30, h: 8 }, [0, 0, 0]); // a watermark Chart.js did not draw: 240 pixels
  const before = Uint8ClampedArray.from(buffer);
  const result = pixels.checkSeen(chart, claims);
  assert.match(result.differences.join(" "), /paint Chart\.js did not draw/);
  assert.deepEqual(buffer, before);
});

test("Chart.js's own first frame, which leaves out a border drawn at under 51 of 255, is not page paint", () => {
  const { chart, buffer } = fakeChart({ metas: bars() });
  chart.draw();
  // A later frame draws a faint border (alpha 13 black, a step of 13) that this first frame lacks.
  const faint = (rect) => paint(buffer, rect, [0, 0, 0], 13);
  const later = chart.draw.bind(chart);
  const snapshotBorder = { x: 0, y: 0, w: W, h: 1 };
  chart.draw = () => {
    later();
    faint(snapshotBorder);
  };
  const result = pixels.checkSeen(chart, claims);
  assert.deepEqual(result.differences, []);
  // The same pixels at alpha 255 are a step of 255: that is a paint, refused.
  const loud = fakeChart({ metas: bars() });
  loud.chart.draw();
  const drawLoud = loud.chart.draw.bind(loud.chart);
  loud.chart.draw = () => {
    drawLoud();
    paint(loud.buffer, snapshotBorder, [0, 0, 0], 255);
  };
  assert.match(pixels.checkSeen(loud.chart, claims).differences.join(" "), /paint Chart\.js did not draw/);
});

test("a canvas tainted by a cross-origin image is refused before anything is drawn", () => {
  const { chart, ctx } = fakeChart({ metas: bars() });
  ctx.taint = true;
  const result = pixels.checkSeen(chart, claims);
  assert.match(result.differences.join(" "), /tainted by a cross-origin image/);
  assert.equal(chart.draws(), 0);
});

test("a chart still animating is refused before a pixel is read", () => {
  const metas = bars();
  metas[0].data = [{ $animations: { x: { active: () => true } } }];
  const { chart, ctx } = fakeChart({ metas });
  const result = pixels.checkSeen(chart, claims);
  assert.match(result.differences.join(" "), /still animating/);
  assert.equal(chart.draws(), 0);
  assert.equal(ctx.reads, 0);
});

test("a pie or doughnut segment is left out of meta.data for one draw and counted over the plot", () => {
  const arcs = { index: 0, type: "doughnut", visible: true, rects: [], rgb: [0, 0, 0], data: [{ rect: { x: 10, y: 10, w: 10, h: 10 }, rgb: [200, 0, 0] }, { rect: { x: 30, y: 10, w: 1, h: 1 }, rgb: [0, 0, 200] }] };
  const { chart } = fakeChart({ metas: [arcs] });
  const result = pixels.checkSeen(chart, { family: "proportion" });
  assert.deepEqual(result.differences.map((text) => text.replace(/:.*/, "")), ["segment 1 of series 0 cannot be seen"]);
});

test("a legend entry's own text is left out, nothing else is, and the shadow comes off", () => {
  const legend = {
    options: { display: true },
    legendItems: [{ text: "North" }, { text: "South" }],
    legendHitBoxes: [{ left: 4, top: 30, width: 20, height: 6 }, { left: 28, top: 30, width: 20, height: 6 }],
  };
  // Both names are drawn inside their boxes with 12 pixels of ink each.
  const texts = [["North", 6, 33], ["South", 30, 33]];
  const ink = new Map([["North", { x: 5, y: 31, w: 6, h: 2 }], ["South", { x: 29, y: 31, w: 6, h: 2 }]]);
  const inked = fakeChart({ metas: bars(), legend, texts: [] });
  inked.ctx.ink = ink;
  const draw = inked.chart.draw.bind(inked.chart);
  inked.chart.draw = () => {
    draw();
    for (const [text, x, y] of texts) inked.ctx.fillText(text, x, y);
  };
  inked.chart.draw();
  const seen = pixels.checkSeen(inked.chart, { family: "cartesian", namesSeriesByLegend: true });
  assert.equal(seen.legendUnseen, false);
  assert.deepEqual(seen.differences, []);
  assert.equal(Object.prototype.hasOwnProperty.call(inked.ctx, "fillText"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(inked.ctx, "strokeText"), false);
  // The same legend with a name that draws no ink is unseen, and the call still describes it (the words leave the legend sentence out).
  const bare = fakeChart({ metas: bars(), legend, texts });
  const result = pixels.checkSeen(bare.chart, { family: "cartesian", namesSeriesByLegend: true });
  assert.equal(result.legendUnseen, true);
  assert.deepEqual(result.differences, []);
});

test("a context that cannot be read is refused, never guessed at", () => {
  assert.match(pixels.checkSeen({ canvas: {}, ctx: {}, chartArea: AREA }, claims).differences.join(" "), /cannot be read/);
});

// CD-128 (owner ruling 425): how much of a thing shows, counted against what it moves drawn alone.

test("a series of which only a speck shows is refused by its share of what it moves alone, and 10% is the line (ruling 430.2)", () => {
  // Series 1 is a 10 by 20 rectangle (200 pixels alone). Series 0, on top, covers all of it but a number of pixels of its bottom two rows.
  const under = (shown) => {
    const metas = bars();
    metas[1].rects = [{ x: 30, y: 10, w: 10, h: 20 }];
    const [first, second] = [Math.min(shown, 10), Math.max(0, shown - 10)];
    metas[0].rects = [{ x: 30, y: 10, w: 10, h: 18 }, { x: 30 + first, y: 28, w: 10 - first, h: 1 }, { x: 30 + second, y: 29, w: 10 - second, h: 1 }];
    return pixels.checkSeen(fakeChart({ metas }).chart, claims);
  };
  const speck = under(9); // 9 of 200 pixels: over the 3.7-pixel floor, under 10%
  assert.match(speck.differences.join(" "), /^series 1 cannot be seen: leaving it out moves 9 pixels, under 10% of the 200 it moves drawn alone$/);
  assert.match(under(19).differences.join(" "), /^series 1 cannot be seen: leaving it out moves 19 pixels, under 10%/); // 9.5%: seen under 427.1's 3%
  assert.deepEqual(under(20).differences, []); // 20 of 200 is 10%, two rows deep, so no sliver either
});

test("a segment is counted against what it moves alone too", () => {
  // Segment 1 is 200 pixels. Segment 2 is drawn after it and covers it but for `visible` pixels of its bottom row (the page's own paint
  // is drawn in the clear canvas too, so it cancels: only a segment or series lying over it counts as cover).
  const make = (visible) => {
    const [first, second] = [Math.min(visible, 10), Math.max(0, visible - 10)];
    const cover = [{ x: 30, y: 10, w: 10, h: 18 }, { x: 30 + first, y: 28, w: 10 - first, h: 1 }, { x: 30 + second, y: 29, w: 10 - second, h: 1 }];
    const arcs = { index: 0, type: "pie", visible: true, rects: [], rgb: [0, 0, 0], data: [{ rect: { x: 10, y: 10, w: 10, h: 10 }, rgb: [200, 0, 0] }, { rect: { x: 30, y: 10, w: 10, h: 20 }, rgb: [0, 0, 200] }] };
    // A segment has one rectangle in the fake, so each rectangle of the cover is a segment of its own, of one colour.
    for (const rect of cover) arcs.data.push({ rect, rgb: [200, 200, 0] });
    return pixels.checkSeen(fakeChart({ metas: [arcs] }).chart, { family: "proportion" }).differences.filter((text) => /^segment 1 /.test(text));
  };
  assert.match(make(19).join(" "), /^segment 1 of series 0 cannot be seen: leaving it out moves 19 pixels, under 10% of the 200 it moves drawn alone$/);
  assert.deepEqual(make(20), []);
});

test("drawn alone leaves out the other series, the boxes and the scales, and puts every one back", () => {
  const metas = bars();
  let boxDraws = 0;
  const scale = { draw: () => { boxDraws += 1; }, drawGrid: () => { boxDraws += 1; }, drawTitle: () => {}, drawLabels: () => {}, drawBorder: () => {}, drawBackground: () => {} };
  const box = { draw: () => { boxDraws += 1; } };
  const { chart, ctx } = fakeChart({ metas });
  chart.boxes = [box, scale];
  const [boxDraw, scaleDraw, scaleGrid] = [box.draw, scale.draw, scale.drawGrid];
  pixels.checkSeen(chart, claims);
  // Each of the five redraws plus the clear one: 1 plain, 1 clear, 2 left out, 2 alone = 6 draws; the boxes draw in 2 of them (plain and
  // the two series-left-out draws are 3, the clear and the two alone draws silence them).
  assert.equal(boxDraws, 2 * 3);
  assert.equal(box.draw, boxDraw);
  assert.equal(scale.draw, scaleDraw);
  assert.equal(scale.drawGrid, scaleGrid);
  assert.deepEqual(metas.map((meta) => meta.visible), [true, true]);
  assert.equal(Object.prototype.hasOwnProperty.call(ctx, "fill"), false);
});

test("a name is seen only when at least half of what it moves alone still moves on the chart", () => {
  const legend = {
    options: { display: true },
    legendItems: [{ text: "North" }],
    legendHitBoxes: [{ left: 4, top: 30, width: 20, height: 6 }],
  };
  const ink = new Map([["North", { x: 5, y: 31, w: 6, h: 2 }]]); // 12 pixels alone
  const run = (coveredPixels) => {
    const made = fakeChart({ metas: bars(), legend, texts: [["North", 6, 33]] });
    made.ctx.ink = ink;
    // The page's own paint, after the legend, covers `coveredPixels` of the name's 12 pixels with a different colour.
    made.chart.after = () => {
      if (coveredPixels > 0) paint(made.buffer, { x: 5, y: 31, w: coveredPixels, h: 1 }, [0, 200, 0]);
    };
    made.chart.draw();
    return pixels.checkSeen(made.chart, { family: "cartesian", namesSeriesByLegend: true });
  };
  assert.equal(run(0).legendUnseen, false); // all 12 show
  assert.equal(run(2).legendUnseen, false); // 10 of 12 show
  assert.equal(run(4).legendUnseen, false); // 8 of 12 show
  assert.equal(run(6).legendUnseen, false); // 6 of 12 show: exactly half, seen
  assert.equal(run(8).legendUnseen, true); // 4 of 12 show: over the 3.7 floor and under half
});

test("a title is counted like a name, and an unseen one is reported, not refused", () => {
  const draws = (coveredPixels) => {
    const made = fakeChart({ metas: bars(), texts: [["Sales", 20, 3]] });
    made.ctx.ink = new Map([["Sales", { x: 18, y: 1, w: 6, h: 2 }]]);
    made.chart.after = () => {
      if (coveredPixels > 0) paint(made.buffer, { x: 18, y: 1, w: coveredPixels, h: 1 }, [0, 200, 0]);
    };
    made.chart.draw();
    const title = { key: "title", text: "Sales", box: { left: 0, top: 0, right: W, bottom: 6 }, positional: true };
    return pixels.checkSeen(made.chart, { ...claims, titles: [title] });
  };
  assert.deepEqual(draws(0).titlesUnseen, []);
  assert.deepEqual(draws(0).differences, []);
  const hidden = draws(8);
  assert.deepEqual(hidden.titlesUnseen, ["title"]);
  assert.deepEqual(hidden.differences, []);
  // A title with no box on the canvas has nowhere to be seen.
  const none = fakeChart({ metas: bars() });
  assert.deepEqual(pixels.checkSeen(none.chart, { ...claims, titles: [{ key: "xTitle", text: "Age", box: null, positional: false }] }).titlesUnseen, ["xTitle"]);
});

test("a title that is not an axis title is matched by where it is drawn, and an axis title by its words", () => {
  const made = fakeChart({ metas: bars(), texts: [["Age", 2, 30]] });
  made.ctx.ink = new Map([["Age", { x: 1, y: 29, w: 6, h: 2 }]]);
  made.chart.draw();
  // The box is far from where the text is drawn: positional misses it (nothing moves, unseen); not positional finds it by its words (seen).
  const away = { left: 40, top: 0, right: 60, bottom: 4 };
  const [positional, byWords] = [true, false].map((flag) => pixels.checkSeen(made.chart, { ...claims, titles: [{ key: "t", text: "Age", box: { left: 0, top: 26, right: 12, bottom: 34 }, positional: flag }] }).titlesUnseen);
  assert.deepEqual(byWords, []);
  assert.deepEqual(positional, []);
  const missed = pixels.checkSeen(made.chart, { ...claims, titles: [{ key: "t", text: "Age", box: away, positional: true }] }).titlesUnseen;
  assert.deepEqual(missed, ["t"]);
});

// CD-131 (owner ruling 430 and register 429's seat decisions).

test("a title is placed where fillText's point lands through the context's transform, as Chart.js moves the context to draw it (W1, T1)", () => {
  // Chart.js draws a title with fillText(text, 0, 0) after moving the context to the title's place. Here the place is (30, 32).
  const made = fakeChart({ metas: bars(), texts: [["Sales", 0, 0]] });
  made.ctx.ink = new Map([["Sales", { x: 27, y: 31, w: 6, h: 2 }]]);
  made.ctx.getTransform = () => ({ a: 1, b: 0, c: 0, d: 1, e: 30, f: 32 });
  made.chart.draw();
  const title = { key: "title", text: "Sales", box: { left: 15, top: 28, right: 45, bottom: 36 }, positional: true };
  assert.deepEqual(pixels.checkSeen(made.chart, { ...claims, titles: [title] }).titlesUnseen, []);
  // Without the transform the point (0, 0) is outside the box, and the title was never met: what CD-130a W1 found on every padded chart.
  delete made.ctx.getTransform;
  assert.deepEqual(pixels.checkSeen(made.chart, { ...claims, titles: [title] }).titlesUnseen, ["title"]);
});

test("a pixel counts only where it moves against both the page's canvas and a plain redraw (P1)", () => {
  // Series 0 is faint (black at alpha 40: a step of 40, under 51), so a redraw without it moves nothing. The page then lays its own faint
  // paint over it (alpha 80: 40 from the chart, under the paint test's 51), so against the page's canvas alone it would move 100 pixels.
  const { chart, buffer } = fakeChart({ metas: bars({ rgb: [0, 0, 0], alpha: 40 }) });
  chart.draw();
  paint(buffer, { x: 10, y: 10, w: 10, h: 10 }, [0, 0, 0], 80);
  const before = Uint8ClampedArray.from(buffer);
  const result = pixels.checkSeen(chart, claims);
  assert.match(result.differences.join(" "), /^series 0 cannot be seen: leaving it out moves 0 pixels/);
  assert.deepEqual(buffer, before);
});

test("a filled series is held to what its line and points move, its fill left out on both sides (ruling 430.1)", () => {
  // Series 1: a line 30 by 2 (60 pixels) over a fill 30 by 20 (600 pixels). Series 0, drawn over it, covers the whole fill and none of the line.
  const metas = [
    { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 12, w: 30, h: 20 }], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 10, w: 30, h: 2 }], rgb: [200, 0, 0], data: [], fillRects: [{ x: 10, y: 12, w: 30, h: 20 }], fillRgb: [250, 200, 200], $filler: { fill: "origin" } },
  ];
  const { chart } = fakeChart({ metas });
  // Held to its line and its fill, the line is 60 of 660 (9%) and it would be refused; held to its line, it is 60 of 60.
  assert.deepEqual(pixels.checkSeen(chart, claims).differences, []);
  assert.deepEqual(metas[1].$filler, { fill: "origin" });
  // The same series with its line covered too: what shows is its fill alone, and it is refused on its line and points.
  metas[0].rects = [{ x: 10, y: 10, w: 30, h: 22 }];
  const covered = pixels.checkSeen(fakeChart({ metas }).chart, claims);
  assert.match(covered.differences.join(" "), /^series 1 cannot be seen: leaving it out moves 0 pixels/);
  // Its line covered but for 5 pixels: 5 of its 60 is under 10%, and the words say it is the line and points that are counted.
  metas[0].rects = [{ x: 15, y: 10, w: 25, h: 22 }, { x: 10, y: 11, w: 5, h: 21 }];
  const nearly = pixels.checkSeen(fakeChart({ metas }).chart, claims);
  assert.match(nearly.differences.join(" "), /^series 1 cannot be seen: leaving it out moves 5 pixels of its line and points, under 10% of the 60 it moves drawn alone$/);
});

test("a series whose every pixel that shows lies within one shown pixel of the edge of a series drawn over it is a sliver, and is refused (rulings 430.3, 433.5)", () => {
  // Series 0 is 3 rows deep. Series 1, under it, is 3 rows deep too, one row lower: one row of it shows, beside series 0 (a third of it).
  const pair = (drop) => [
    { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 10, w: 30, h: 3 }], rgb: [200, 0, 0], data: [] },
    { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 10 + drop, w: 30, h: 3 }], rgb: [0, 0, 200], data: [] },
  ];
  const sliver = pixels.checkSeen(fakeChart({ metas: pair(1) }).chart, claims);
  // CD-134: the words name the edge of series 0's line and points (owner ruling 433.5), as the call now says.
  assert.match(sliver.differences.join(" "), /^series 1 cannot be seen apart from series 0: every pixel of it that shows lies within 1 shown pixel of the edge of series 0's line and points$/);
  // Two rows lower, its lower row is two pixels from series 0: seen.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: pair(2) }).chart, claims).differences, []);
  // Shown at half size, one shown pixel is two backing pixels, and the second row lies within it.
  const half = pixels.checkSeen(fakeChart({ metas: pair(2), shown: [W / 2, H / 2] }).chart, claims);
  assert.match(half.differences.join(" "), /^series 1 cannot be seen apart from series 0/);
  // The series drawn OVER another is never its sliver: series 0 shows whole.
  assert.equal(/series 0/.test(sliver.differences.join(" ").replace(/of series 0|from series 0/g, "")), false);
});

test("the reach is one shown pixel in whole backing pixels, rounded up (CD-134, seat decision 8, register 432)", () => {
  const pair = (drop) => [
    { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 10, w: 30, h: 3 }], rgb: [200, 0, 0], data: [] },
    { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 10 + drop, w: 30, h: 3 }], rgb: [0, 0, 200], data: [] },
  ];
  // Shown at 48 by 32, one shown pixel is 1.25 backing pixels: the reach is 2. Two rows lower, the lower row is 2 from series 0: a sliver.
  const shown = [48, 32];
  assert.match(pixels.checkSeen(fakeChart({ metas: pair(2), shown }).chart, claims).differences.join(" "), /^series 1 cannot be seen apart from series 0: every pixel of it that shows lies within 1 shown pixel of the edge of series 0's line and points$/);
  // Three rows lower, its lowest row is 3 from series 0: seen.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: pair(3), shown }).chart, claims).differences, []);
});

test("a line or radar series is refused when a mark of it shows at under half of its values (CD-134, ruling 433.4)", () => {
  // Series 0, a bar, lies over series 1, a line 2 rows deep, all along it but its last 6 columns (x 44 to 49). Series 1 shows 12 of its 80
  // pixels (15%, over the 10% line) and is no sliver (x 45 to 49 lie over one pixel from series 0's edge). A mark is a pixel that shows clear
  // of that edge within 3 pixels of a value's place (Chart.js's default point radius; this line has no line width read).
  const line = (xs) => [
    { index: 0, type: "bar", visible: true, rects: [{ x: 10, y: 14, w: 34, h: 12 }], rgb: [200, 0, 0], data: [] },
    { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 19, w: 40, h: 2 }], rgb: [0, 0, 200], data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 0 } })) },
  ];
  // Values at x 12, 20, 28, 36 and 47: only the last shows a mark.
  assert.match(pixels.checkSeen(fakeChart({ metas: line([12, 20, 28, 36, 47]) }).chart, claims).differences.join(" "), /^series 1 cannot be seen: a mark of it shows at 1 of its 5 values, under half$/);
  // Values at x 12, 20, 45, 47 and 49: three of five show a mark.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: line([12, 20, 45, 47, 49]) }).chart, claims).differences, []);
});

test("the tip rule reaches a point as Chart.js draws it: its radius plus half its border (CD-135, ruling 437.2)", () => {
  // One line series whose only pixels are a 6 by 2 block 4 to 5 rows below each value's place, as a ring drawn by a wide border is: the
  // nearest pixel centre lies 4.53 pixels from the place. Radius 3 with a border of 2 reaches 3 + 1 = 4 (Chart.js strokes the border
  // centred on the point's path, so half of it lies beyond the radius): no mark. A border of 4 reaches 3 + 2 = 5: a mark at every value.
  // The block is 6 long, as long as the widest reach (CD-138-2, ruling 442.2: a group shorter than the reach is no mark).
  const xs = [12, 22, 32, 42, 52];
  const ring = (options) => [
    { index: 0, type: "line", visible: true, rects: xs.map((x) => ({ x: x - 3, y: 24, w: 6, h: 2 })), rgb: [0, 0, 200], data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 3, ...options } })) },
  ];
  const refused = /^series 0 cannot be seen: a mark of it shows at 0 of its 5 values, under half$/;
  assert.match(pixels.checkSeen(fakeChart({ metas: ring({ borderWidth: 2 }) }).chart, claims).differences.join(" "), refused);
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: ring({ borderWidth: 4 }) }).chart, claims).differences, []);
  // Nothing is stroked for a picture, for `pointStyle: false`, or for a point under Chart.js's smallest drawn radius: the border adds nothing.
  for (const options of [{ borderWidth: 4, pointStyle: { toString: () => "[object HTMLCanvasElement]" } }, { borderWidth: 4, pointStyle: false }, { borderWidth: 4, radius: 0.05 }]) {
    assert.match(pixels.checkSeen(fakeChart({ metas: ring(options) }).chart, claims).differences.join(" "), refused);
  }
});

test("a shown pixel counts as a mark only for the value whose place is nearest it (CD-136, ruling 439.1)", () => {
  // One line series of four values 2 pixels apart (x 20, 22, 24, 26; the reach is Chart.js's default radius of 3). Its only pixels are a
  // 2 by 3 block round the first place: each lies within 3 of the first two places, and nearer the first. Counted for every place in
  // reach, two of four show a mark (not under half); counted for the nearest only, one of four does.
  const xs = [20, 22, 24, 26];
  const crowded = [{ index: 0, type: "line", visible: true, rects: [{ x: 19, y: 19, w: 2, h: 3 }], rgb: [0, 0, 200], data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 0 } })) }];
  assert.match(pixels.checkSeen(fakeChart({ metas: crowded }).chart, claims).differences.join(" "), /^series 0 cannot be seen: a mark of it shows at 1 of its 4 values, under half$/);
  // The same values 10 pixels apart, each with its own block: every value shows a mark.
  const apart = [{ index: 0, type: "line", visible: true, rects: [12, 22, 32, 42].map((x) => ({ x: x - 1, y: 19, w: 2, h: 3 })), rgb: [0, 0, 200], data: [12, 22, 32, 42].map((x) => ({ x, y: 20, skip: false, options: { radius: 0 } })) }];
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: apart }).chart, claims).differences, []);
});

test("a pixel equally near several values, within a tenth of a pixel, is a mark for each of them (CD-136, ruling 439.1's tie)", () => {
  // Four values: two at x 12 and 16 with no pixel near them, and two near one pixel (x 30, y 20, its centre at 30.5, 20.5). A block far
  // from every value keeps the series over the floor. The near pair at 2 and 2.05 pixels from that centre is a tie: two of four marked.
  const series = (near) => [
    {
      index: 0,
      type: "line",
      visible: true,
      // The shared pixel (x 30) sits in a row of 5, so its group is as long as the reach of 3 (CD-138-2, ruling 442.2).
      rects: [{ x: 28, y: 20, w: 5, h: 1 }, { x: 50, y: 32, w: 3, h: 2 }],
      rgb: [0, 0, 200],
      data: [{ x: 12, y: 10 }, { x: 16, y: 10 }, ...near].map((p) => ({ ...p, skip: false, options: { radius: 0 } })),
    },
  ];
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: series([{ x: 30.5, y: 18.5 }, { x: 30.5, y: 22.55 }]) }).chart, claims).differences, []);
  // Places drawn at one spot share it: two values at the very same place, both marked.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: series([{ x: 30.5, y: 18.5 }, { x: 30.5, y: 18.5 }]) }).chart, claims).differences, []);
  // 2 and 2.2 pixels away is no tie: the pixel is the nearer value's only, and one of four is under half.
  assert.match(pixels.checkSeen(fakeChart({ metas: series([{ x: 30.5, y: 18.5 }, { x: 30.5, y: 22.7 }]) }).chart, claims).differences.join(" "), /^series 0 cannot be seen: a mark of it shows at 1 of its 4 values, under half$/);
});

test("a name or title needs half of its height as well as half of its pixels (R27)", () => {
  // "Eat": rows of 2, 2, 2 and 10 pixels (16 in all). The page paints over its top rows.
  const run = (coveredRows) => {
    const made = fakeChart({ metas: bars(), texts: [["Eat", 20, 32]] });
    made.ctx.ink = new Map([["Eat", [{ x: 18, y: 30, w: 2, h: 3 }, { x: 18, y: 33, w: 10, h: 1 }]]]);
    made.chart.after = () => {
      if (coveredRows > 0) paint(made.buffer, { x: 18, y: 30, w: 2, h: coveredRows }, [0, 200, 0]);
    };
    made.chart.draw();
    const title = { key: "title", text: "Eat", box: { left: 14, top: 28, right: 32, bottom: 36 }, positional: false };
    return pixels.checkSeen(made.chart, { ...claims, titles: [title] }).titlesUnseen;
  };
  assert.deepEqual(run(0), []);
  assert.deepEqual(run(1), []); // 14 of 16 pixels, 3 of 4 rows
  // 10 of 16 pixels (over half) and 1 of 4 rows (under half): its top three quarters are gone, and it is not seen.
  assert.deepEqual(run(3), ["title"]);
});

test("a bar series is refused when fewer than half of its counted bars show (CD-138-2, ruling 442.1)", () => {
  // Series 1, four bars 6 wide and 10 tall (x 8, 18, 28, 38; y 15 to 25), lies under series 0, a block (x 16 to 47, y 13 to 26) that covers
  // bars 2, 3 and 4 and leaves bar 1 whole, clear of the block's edge. One bar of four shows: under half. A bar's rectangle is what Chart.js
  // drew (BarElement x, y, base, width, height); the fake paints what it is told, so the rectangles are the series' own `rects`.
  const geometry = [8, 18, 28, 38].map((left) => ({ x: left + 3, y: 15, base: 25, width: 6, height: 10, skip: false }));
  const barRects = [8, 18, 28, 38].map((left) => ({ x: left, y: 15, w: 6, h: 10 }));
  const under = (cover) => [
    { index: 0, type: "bar", visible: true, rects: [cover], rgb: [200, 0, 0], data: [] },
    { index: 1, type: "bar", visible: true, rects: barRects, rgb: [0, 0, 200], data: geometry },
  ];
  assert.match(pixels.checkSeen(fakeChart({ metas: under({ x: 16, y: 13, w: 31, h: 13 }) }).chart, claims).differences.join(" "), /^series 1 cannot be seen: 1 of its 4 bars show, under half$/);
  // The block over bar 4 only: three of four show.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: under({ x: 36, y: 13, w: 11, h: 13 }) }).chart, claims).differences, []);
  // A bar of 0 (its rectangle under one shown pixel tall) is not counted: of three counted bars none shows.
  const flat = geometry.map((bar, i) => (i === 0 ? { ...bar, y: 25 } : bar));
  const metas = under({ x: 16, y: 13, w: 31, h: 13 });
  metas[1].data = flat;
  assert.match(pixels.checkSeen(fakeChart({ metas }).chart, claims).differences.join(" "), /^series 1 cannot be seen: 0 of its 3 bars show, under half$/);
  // No bar counted (all of 0): nothing is refused by this rule.
  metas[1].data = geometry.map((bar) => ({ ...bar, y: 25 }));
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas }).chart, claims).differences, []);
});

test("a bar shows only through a group of its own mark pixels as long as the bar reach, 3 shown pixels (CD-138-2, register 443)", () => {
  // Four bars, each shown by one block inside its rectangle and nothing else. A 2 by 2 block is a speck under the reach of 3: no bar shows.
  // A 3 by 3 block is as long as the reach: every bar shows. At ratio 1 the shown pixel is the backing pixel.
  const geometry = [8, 18, 28, 38].map((left) => ({ x: left + 3, y: 15, base: 25, width: 6, height: 10, skip: false }));
  const blocks = (side) => [
    { index: 0, type: "bar", visible: true, rects: [8, 18, 28, 38].map((left) => ({ x: left + 1, y: 17, w: side, h: side })), rgb: [0, 0, 200], data: geometry },
  ];
  assert.match(pixels.checkSeen(fakeChart({ metas: blocks(2) }).chart, claims).differences.join(" "), /^series 0 cannot be seen: 0 of its 4 bars show, under half$/);
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: blocks(3) }).chart, claims).differences, []);
});

test("a speck shorter than the value's reach is no mark, a group as long as it is (CD-138-2, ruling 442.2)", () => {
  // Five values 10 apart, each with a block 1 row high over its place. A line's reach here is 3 (no line width read, radius 0). A block 2
  // long is a speck: no mark at any value. A block 3 long is a mark at every value.
  const xs = [12, 22, 32, 42, 52];
  // CD-149: a line series says it draws its line (Chart.js's resolved showLine), as a real one does: the cap on a series' own mark is for a series of points.
  const row = (length) => [{ index: 0, type: "line", visible: true, rects: xs.map((x) => ({ x: x - 1, y: 19, w: length, h: 1 })), rgb: [0, 0, 200], dataset: { options: {} }, controller: { options: { showLine: true } }, data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 0 } })) }];
  assert.match(pixels.checkSeen(fakeChart({ metas: row(2) }).chart, claims).differences.join(" "), /^series 0 cannot be seen: a mark of it shows at 0 of its 5 values, under half$/);
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: row(3) }).chart, claims).differences, []);
});

test("a dashed series needs a speck only as long as its own shortest dash, where that is under the reach (CD-138-3, ruling 445.1)", () => {
  // The same five values, each with a block 2 long: a speck under the reach of 3, so a series with no dash is refused. The same blocks on a
  // series dashed 2 on, 4 off are its own dashes: a mark at every value. Dashed 4 on, 4 off the shortest dash (4) is over the reach, so the
  // reach (3) still holds and a block 2 long is a speck. A dash with no on-length over 0 reads as no dash. Bars are not read by this term.
  const xs = [12, 22, 32, 42, 52];
  const row = (dash) => [{ index: 0, type: "line", visible: true, rects: xs.map((x) => ({ x: x - 1, y: 19, w: 2, h: 1 })), rgb: [0, 0, 200], dataset: { options: dash ? { borderDash: dash } : {} }, controller: { options: { showLine: true } }, data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 0 } })) }];
  const speckRefusal = /^series 0 cannot be seen: a mark of it shows at 0 of its 5 values, under half$/;
  assert.match(pixels.checkSeen(fakeChart({ metas: row(null) }).chart, claims).differences.join(" "), speckRefusal);
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: row([2, 4]) }).chart, claims).differences, []);
  assert.match(pixels.checkSeen(fakeChart({ metas: row([4, 4]) }).chart, claims).differences.join(" "), speckRefusal);
  assert.match(pixels.checkSeen(fakeChart({ metas: row([0, 4]) }).chart, claims).differences.join(" "), speckRefusal);
});

test("a one-colour line's distance is taken across the line: a steep line is nearer than its upright gap says (CD-138-2, ruling 442.3)", () => {
  // Series 0 lies over series 1, both blue; series 0's line is 2 wide, so the two must lie 2 + 1 = 3 pixels apart to be told apart. Series 1
  // lies 4 below series 0's line at each of its two values (an upright gap of 4). Where series 0 runs shallow (a slope of 0.1) the distance
  // across it is 3.98: told apart. Where it runs steep (a slope of 5) the distance across it is 0.78: one band, refused.
  const made = (over, under) => [
    { index: 0, type: "line", visible: true, rects: [{ x: 6, y: 8, w: 24, h: 1 }], rgb: [0, 0, 200], dataset: { options: { borderWidth: 2 } }, controller: { options: { showLine: true } }, data: over.map((p) => ({ ...p, skip: false, options: { radius: 0 } })) },
    { index: 1, type: "line", visible: true, rects: [{ x: 8, y: 12, w: 24, h: 6 }], rgb: [0, 0, 200], dataset: { options: { borderWidth: 2 } }, controller: { options: { showLine: true } }, data: under.map((p) => ({ ...p, skip: false, options: { radius: 0 } })) },
  ];
  const shallow = made([{ x: 10, y: 10 }, { x: 30, y: 12 }], [{ x: 10, y: 14 }, { x: 30, y: 16 }]);
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: shallow }).chart, claims).differences, []);
  const steep = made([{ x: 10, y: 10 }, { x: 14, y: 30 }], [{ x: 10, y: 14 }, { x: 14, y: 34 }]);
  assert.match(pixels.checkSeen(fakeChart({ metas: steep }).chart, claims).differences.join(" "), /^series 1 cannot be seen apart from series 0: drawn in its colour, 0 of its 2 values lie at least the width of series 0's line and one shown pixel from it, under half$/);
});

// CD-138-4d (landed at CD-141): the two sketches of the far-edge rule and the dashed series speck, as test/chartjs-drawn-pixels.test.mjs rows.
test("a line beside a line drawn over it is read before that line's edge cut, where its far edge lies far enough beyond it (CD-138-4d, ruling 447)", () => {
  // Series 0, red, lies over series 1, blue; each line is 3 wide and flat, five values 10 apart. Series 1 is drawn 2 rows lower, so two rows
  // of it show (y 17 and 18) all along the chart. Series 0 also has a tooth one pixel long under it every 4 columns (as a slanted line's
  // edge has): the cut of one shown pixel round each tooth breaks the row left clear (y 18) into pieces 1 long, under the reach of 6.
  const xs = [10, 20, 30, 40, 50];
  const teeth = Array.from({ length: 12 }, (_, i) => ({ x: 7 + 4 * i, y: 17, w: 1, h: 1 }));
  const pair = (overWidth) => [
    { index: 0, type: "line", visible: true, rects: [{ x: 6, y: 14, w: 48, h: 3 }, ...teeth], rgb: [200, 0, 0], dataset: { options: { borderWidth: overWidth } }, controller: { options: { showLine: true } }, data: xs.map((x) => ({ x, y: 15.5, skip: false, options: { radius: 0 } })) },
    { index: 1, type: "line", visible: true, rects: [{ x: 6, y: 16, w: 48, h: 3 }], rgb: [0, 0, 200], dataset: { options: { borderWidth: 3 } }, controller: { options: { showLine: true } }, data: xs.map((x) => ({ x, y: 17.5, skip: false, options: { radius: 0 } })) },
  ];
  // Its far edge lies 2 shown pixels beyond series 0's edge (a distance across of 2, the two widths equal): each value is read before the
  // cut, where the line is one group 48 long. Seen.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: pair(3) }).chart, claims).differences, []);
  // The same pixels under a line Chart.js says is 5 wide: the far edge lies 2 + (3 - 5) / 2 = 1 shown pixel beyond it, under the bar, so
  // the cut stands and the pieces 1 long are specks.
  assert.match(pixels.checkSeen(fakeChart({ metas: pair(5) }).chart, claims).differences.join(" "), /^series 1 cannot be seen: a mark of it shows at 0 of its 5 values, under half$/);
  // A radar series is never read before the cut.
  const radar = pair(3).map((meta) => ({ ...meta, type: "radar" }));
  assert.match(pixels.checkSeen(fakeChart({ metas: radar }).chart, claims).differences.join(" "), /^series 1 cannot be seen: a mark of it shows at 0 of its 5 values, under half$/);
});

test("a speck of a dashed series may be one backing pixel shorter than its own dash (CD-138-4d, ruling 447)", () => {
  // Five values, each with a block 2 long. Dashed 3 on, 4 off, a block 2 long is a dash that lost one pixel (to the plot's edge, or to the
  // shown step): a mark. Dashed 4 on, 4 off, the speck length is the reach (3), and 2 is a speck. With no dash it is a speck.
  const xs = [12, 22, 32, 42, 52];
  const row = (dash) => [{ index: 0, type: "line", visible: true, rects: xs.map((x) => ({ x: x - 1, y: 19, w: 2, h: 1 })), rgb: [0, 0, 200], dataset: { options: dash ? { borderDash: dash } : {} }, controller: { options: { showLine: true } }, data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 0 } })) }];
  const speckRefusal = /^series 0 cannot be seen: a mark of it shows at 0 of its 5 values, under half$/;
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: row([3, 4]) }).chart, claims).differences, []);
  assert.match(pixels.checkSeen(fakeChart({ metas: row([4, 4]) }).chart, claims).differences.join(" "), speckRefusal);
  assert.match(pixels.checkSeen(fakeChart({ metas: row(null) }).chart, claims).differences.join(" "), speckRefusal);
});

test("CD-147: a whole dot the plot's edge cuts keeps the one-pixel slack the dash cap has: own 12, on the chart 11, reach 11.25 is a mark; on the chart 10 is not", () => {
  // One scatter point on the plot's top-left corner (the plot starts at 4, 4), radius 11.25 so the reach is 11.25. Drawn alone (series 1 hidden)
  // its dot inside the plot is a square 12 across; drawn on the chart (series 1 showing) it is `onChart` across, as one threshold reads it
  // shorter than another. Series 1 is a bar far away that touches nothing.
  const dot = (onChart) => {
    const metas = [
      { index: 0, type: "scatter", visible: true, rgb: [200, 0, 0], data: [{ x: 4, y: 4, skip: false, options: { radius: 11.25 } }] },
      { index: 1, type: "bar", visible: true, rects: [{ x: 40, y: 28, w: 10, h: 6 }], rgb: [0, 0, 200], data: [] },
    ];
    Object.defineProperty(metas[0], "rects", { get: () => [{ x: 4, y: 4, w: metas[1].visible ? onChart : 12, h: metas[1].visible ? onChart : 12 }] });
    return metas;
  };
  // CD-149 (463.3): a scatter dot is one of a series of points, and the check words it so; a series of one point is told only parts of it show, for one point has no half (CD-153, M5).
  const refused = /^series 0 cannot be seen: a mark of it shows at 0 of its 1 values, under half$/;
  // Own 12, chart 11: 11 is one under the own group, which the slack allows, and over the reach less nothing: a mark.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: dot(11) }).chart, claims).differences, []);
  // The control: own 12, chart 10 is two under, one more than the slack: not a mark.
  assert.match(pixels.checkSeen(fakeChart({ metas: dot(10) }).chart, claims).differences.join(" "), refused);
  // And a dot as long on the chart as alone (12) is a mark, as before.
  assert.deepEqual(pixels.checkSeen(fakeChart({ metas: dot(12) }).chart, claims).differences, []);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// CD-141: the pixel check gives each difference its kind beside its sentence (`found`), and the sentences alone (`differences`) as before.
// ---------------------------------------------------------------------------------------------------------------------------------

test("CD-141: a series nothing covers is a warning of its own kind, naming its series; `differences` is the same sentence alone", () => {
  const metas = bars();
  metas[1].rects = [{ x: 10, y: 10, w: 10, h: 10 }]; // exactly under series 0
  const result = pixels.checkSeen(fakeChart({ metas }).chart, claims);
  assert.equal(result.found.length, 1);
  assert.deepEqual(Object.keys(result.found[0]), ["sentence", "kind", "series"]);
  assert.equal(result.found[0].kind, "series-not-seen");
  assert.equal(result.found[0].series, 1);
  assert.deepEqual(result.differences, result.found.map((item) => item.sentence));
});

test("CD-141: the page's paint, a canvas that cannot be read and a chart that cannot be drawn again are the warnings the picture could not be checked or has paint on it", () => {
  const painted = fakeChart({ metas: bars() });
  painted.chart.draw();
  paint(painted.buffer, { x: 0, y: 30, w: 30, h: 8 }, [0, 0, 0]);
  assert.deepEqual(pixels.checkSeen(painted.chart, claims).found.map((item) => item.kind), ["page-paint"]);
  const tainted = fakeChart({ metas: bars() });
  tainted.ctx.taint = true;
  assert.deepEqual(pixels.checkSeen(tainted.chart, claims).found.map((item) => item.kind), ["picture-not-checked"]);
  assert.deepEqual(pixels.checkSeen({ canvas: {}, ctx: {}, chartArea: AREA }, claims).found.map((item) => item.kind), ["picture-not-checked"]);
  const arcs = { index: 0, type: "pie", visible: true, rects: [], rgb: [0, 0, 0], data: [{ rect: { x: 10, y: 10, w: 10, h: 10 }, rgb: [200, 0, 0] }, { rect: { x: 30, y: 10, w: 10, h: 10 }, rgb: [0, 0, 200] }] };
  const throwing = fakeChart({ metas: [arcs], drawThrowsOn: 3 });
  paint(throwing.buffer, { x: 0, y: 30, w: 5, h: 5 }, [1, 2, 3], 30);
  assert.deepEqual(pixels.checkSeen(throwing.chart, { family: "proportion" }).found.map((item) => item.kind), ["picture-not-checked"]);
});

test("CD-141: a chart still animating is a refusal, not a warning: its difference carries no kind", () => {
  const metas = bars();
  metas[0].data = [{ $animations: { x: { active: () => true } } }];
  const result = pixels.checkSeen(fakeChart({ metas }).chart, claims);
  assert.equal(result.found.length, 1);
  assert.deepEqual(Object.keys(result.found[0]), ["sentence"]);
  assert.match(result.found[0].sentence, /still animating/);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// CD-149: one test for each change (owner rulings 463.1 to 463.3 and the review's L1, L4, L5). Each is red on the source it replaces.
// ---------------------------------------------------------------------------------------------------------------------------------

/** What a check found, as [kind, sentence] pairs, so a test can say which warning it gave and not only that it gave one. */
const kindsOf = (chart) => pixels.checkSeen(chart, claims).found.map((item) => item.kind);

test("CD-149 (L1): a point 2 pixels across, whole, is a mark: the cap on a series' own mark applies at every value, not only where the plot cuts it", () => {
  // One scatter point in the middle of the plot, a square 2 across (Chart.js's radius 1, no border): the reach is 3, longer than the point.
  const dot = (size) => [{ index: 0, type: "scatter", visible: true, rects: [{ x: 30, y: 20, w: size, h: size }], rgb: [200, 0, 0], data: [{ x: 31, y: 21, skip: false, options: { radius: size / 2 } }] }];
  assert.deepEqual(kindsOf(fakeChart({ metas: dot(2) }).chart), []);
  // The control: a point 6 across is as long as the reach, a mark as before. A point drawn at 2 across with a line series' mark is still a speck.
  assert.deepEqual(kindsOf(fakeChart({ metas: dot(6) }).chart), []);
  const line = dot(2).map((meta) => ({ ...meta, type: "line", dataset: { options: {} }, controller: { options: { showLine: true } }, data: [...meta.data, { x: 40, y: 21, skip: false, options: { radius: 1 } }] }));
  assert.deepEqual(kindsOf(fakeChart({ metas: line }).chart), ["series-only-parts"]);
});

test("CD-149 (L2): a dot Chart.js draws across the plot's edge is read whole: a series is read over the chart area grown by what its clip lets out", () => {
  // A scatter dot of radius 4 on the plot's corner (the plot starts at 4, 4), drawn whole across the edge, 8 square. A bar lies over the part
  // inside the plot. Read over the plot alone, nothing of the dot shows; read over the area its clip lets it out to, three quarters of it do.
  const dot = (clip) => [
    { index: 0, type: "bar", visible: true, rects: [{ x: 4, y: 4, w: 16, h: 16 }], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "scatter", visible: true, rects: [{ x: 0, y: 0, w: 8, h: 8 }], rgb: [200, 0, 0], _clip: clip, data: [{ x: 4, y: 4, skip: false, options: { radius: 4 } }] },
  ];
  assert.deepEqual(kindsOf(fakeChart({ metas: dot({ left: 5, top: 5, right: 5, bottom: 5 }) }).chart), []);
  // `false` on a side is as far as the canvas goes; a series with no clip to read lets nothing out, and then reads as before.
  assert.deepEqual(kindsOf(fakeChart({ metas: dot({ left: false, top: false, right: false, bottom: false }) }).chart), []);
  assert.deepEqual(kindsOf(fakeChart({ metas: dot({ left: 0, top: 0, right: 0, bottom: 0 }) }).chart), ["series-not-seen"]);
  assert.deepEqual(kindsOf(fakeChart({ metas: dot(undefined) }).chart), ["series-not-seen"]);
});

test("CD-149 (L3, 463.2): a filled series whose line shows only as a stub is told its area shows, wherever the line rules would speak", () => {
  // Series 1: a line 30 by 2 over a fill 30 by 20, values at x 12, 20, 28, 36 and 38. Series 0, drawn over it, hides the line but for a stub
  // at the right (7 of its 60 pixels: it passes the 10% share), so the share does not speak and the tip rule does: 2 of 5 values show a mark.
  const pair = (stub, extra = {}) => [
    { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 9, w: 30 - stub, h: 4 }], rgb: [0, 0, 200], data: [], ...extra },
    { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 10, w: 30, h: 2 }], rgb: [200, 0, 0], fillRects: [{ x: 10, y: 12, w: 30, h: 20 }], fillRgb: [250, 200, 200], $filler: { fill: "origin" }, dataset: { options: { borderWidth: 2 } }, controller: { options: { showLine: true } }, data: [12, 20, 28, 36, 38].map((x) => ({ x, y: 11, skip: false, options: { radius: 0 } })) },
  ];
  const found = (metas) => pixels.checkSeen(fakeChart({ metas }).chart, claims).found;
  const tip = found(pair(7));
  assert.deepEqual(tip.map((item) => item.kind), ["series-fill-only"]);
  assert.equal(tip[0].drawsLine, true, "it draws a line, so it is the line the picture hides");
  // With no line drawn (showLine false) what is hidden is its points.
  const noLine = pair(7);
  noLine[1].controller = { options: { showLine: false } };
  assert.equal(found(noLine)[0].drawsLine, false);
  // The same chart through the share (5 of 60 pixels is under 10%): the same kind, as before.
  assert.deepEqual(found(pair(5)).map((item) => item.kind), ["series-fill-only"]);
  // L6: a series drawn over it with a fill in its own colour that lies on most of its area (18 of its 30 columns) covers that area, so the
  // fill is not told of: small parts (CD-155-2, N2: the cover must lie on the area, not only share its colour).
  const over = (width) => ({ $filler: { fill: "origin" }, fillRects: [{ x: 10, y: 12, w: width, h: 20 }], fillRgb: [250, 200, 200] });
  assert.deepEqual(found(pair(5, over(18))).map((item) => item.kind), ["series-only-parts"]);
  // The control: the same colour over 12 of the 30 columns, under half, leaves the area told of.
  assert.deepEqual(found(pair(5, over(12))).map((item) => item.kind), ["series-fill-only"]);
});

test("CD-149 (L3): a filled series with a band of its area showing and no line is told small parts, never that it is not shown", () => {
  // Series 1's line is covered whole by series 0 (kept 0), and a band of its area, 2 rows of 24, shows below series 0: under 10% of what it moves
  // alone, so the area is not told of, but the whole series moves pixels beyond its line and points.
  const metas = [
    { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 9, w: 30, h: 25 }], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 10, w: 30, h: 2 }], rgb: [200, 0, 0], fillRects: [{ x: 10, y: 12, w: 30, h: 24 }], fillRgb: [250, 200, 200], $filler: { fill: "origin" }, data: [] },
  ];
  const result = pixels.checkSeen(fakeChart({ metas }).chart, claims);
  assert.deepEqual(result.found.map((item) => item.kind), ["series-only-parts"]);
  assert.match(result.differences[0], /^series 1 cannot be seen: leaving it out moves 0 pixels of its line and points/);
});

test("CD-149 (L5): a dot the plot's edge cuts is a mark only when its mark pixels are half of its own pixels there", () => {
  // A scatter dot of radius 6 on the plot's corner (4, 4), cut to its quarter inside the plot (7 by 7). A series over it leaves a strip of it
  // two pixels wide along the plot's top edge: its longest side is the quarter's, but its pixels are well under half of the quarter's. (CD-151
  // amended this cover from x 6, y 6, a strip two wide along both edges: that strip shows 20 of the quarter's 28 own pixels, which the
  // dot's shown pixels now count as a dot that shows, so the strip is two rows along one edge, 12 of 28.)
  const dot = (cover) => [
    { index: 0, type: "scatter", visible: true, rects: [cover], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "scatter", visible: true, rects: [{ x: 4, y: 4, w: 7, h: 7 }], rgb: [200, 0, 0], data: [{ x: 4, y: 4, skip: false, options: { radius: 6 } }] },
  ];
  // Covered but for a strip two wide: the speck is as long as the quarter, and the strip is under half of it.
  assert.deepEqual(kindsOf(fakeChart({ metas: dot({ x: 4, y: 6, w: 20, h: 20 }) }).chart), ["series-only-parts"]);
  // Covered but for a corner of the quarter, a fifth of it: shown whole at the edge, so the mark pixels are all its own.
  assert.deepEqual(kindsOf(fakeChart({ metas: dot({ x: 4, y: 8, w: 20, h: 20 }) }).chart), []);
});

test("CD-149 (463.3): a series that draws no line is told fewer than half of its points show, a series with a line keeps small parts", () => {
  // Five values with a block 4 square each; a bar over the first four leaves one of the five showing (under half).
  const xs = [12, 20, 28, 36, 44];
  const row = (extra) => [
    { index: 0, type: "bar", visible: true, rects: [{ x: 9, y: 14, w: 32, h: 12 }], rgb: [200, 0, 0], data: [] },
    { index: 1, type: "scatter", visible: true, rects: xs.map((x) => ({ x: x - 2, y: 18, w: 4, h: 4 })), rgb: [0, 0, 200], data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 0 } })), ...extra },
  ];
  const result = pixels.checkSeen(fakeChart({ metas: row({}) }).chart, claims);
  assert.deepEqual(result.found.map((item) => item.kind), ["series-few-points"]);
  assert.equal(result.differences[0], "series 1 cannot be seen: a mark of it shows at 1 of its 5 points, under half");
  const joined = pixels.checkSeen(fakeChart({ metas: row({ type: "line", dataset: { options: {} }, controller: { options: { showLine: true } } }) }).chart, claims);
  assert.deepEqual(joined.found.map((item) => item.kind), ["series-only-parts"]);
  assert.equal(joined.differences[0], "series 1 cannot be seen: a mark of it shows at 1 of its 5 values, under half");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// CD-150: one test for each change. Each is red on the source it replaces.
// ---------------------------------------------------------------------------------------------------------------------------------

test("CD-150: a filled series is told its filled area shows only where an area is drawn and a tenth of that area shows", () => {
  // Series 1: a line 30 by 2 with values at x 12 to 20, and a fill Chart.js resolves. Series 0, drawn over it, hides the line's left half,
  // values and all: half of the line shows (it passes the share), a mark of it shows at none of its five values, so the tip rule speaks.
  const pair = (fillRects, cover = []) => [
    { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 9, w: 15, h: 4 }, ...cover], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 10, w: 30, h: 2 }], rgb: [200, 0, 0], fillRects, fillRgb: [250, 200, 200], $filler: { fill: "origin" }, dataset: { options: { borderWidth: 2 } }, controller: { options: { showLine: true } }, data: [12, 14, 16, 18, 20].map((x) => ({ x, y: 11, skip: false, options: { radius: 0 } })) },
  ];
  // A fill that draws nothing (a clear colour): there is no area, so the series is told of as a line.
  assert.deepEqual(kindsOf(fakeChart({ metas: pair([]) }).chart), ["series-only-parts"]);
  // An area drawn and wholly covered: half of the line shows and none of the area, so the area is not told of.
  const area = { x: 10, y: 14, w: 10, h: 10 };
  assert.deepEqual(kindsOf(fakeChart({ metas: pair([area], [area]) }).chart), ["series-only-parts"]);
  // The control: the same area in plain view is what the picture shows of the series.
  assert.deepEqual(kindsOf(fakeChart({ metas: pair([area]) }).chart), ["series-fill-only"]);
});

test("CD-150: inside the chart area, the plot's edge is not an edge of a series that runs out through it", () => {
  // Chart.js lets both series out 5 past the plot's left edge (x 4), so they are read over a wider area. Series 0 is a band that starts on
  // that edge; drawn with series 1 it leaves a notch 2 by 2 on the edge, and series 1 (a short line with one value) shows there, 4 of its
  // 20 pixels, in the middle of the band's height. Measured inside the chart area the notch is 5 pixels from the band's top and bottom
  // edges, so it is no thin edge along the band; the tip rule then finds no mark as long as the value's reach. Measured over the wider
  // area it would lie on the band's end, and be told of as a thin edge.
  const clip = { left: 5, top: 0, right: 0, bottom: 0 };
  const metas = [
    { index: 0, type: "line", visible: true, rgb: [0, 0, 200], _clip: clip, data: [] },
    { index: 1, type: "line", visible: true, rects: [{ x: 4, y: 13, w: 10, h: 2 }], rgb: [200, 0, 0], _clip: clip, data: [{ x: 5, y: 14, skip: false, options: { radius: 0 } }] },
  ];
  Object.defineProperty(metas[0], "rects", {
    get: () => (metas[1].visible ? [{ x: 6, y: 8, w: 28, h: 12 }, { x: 4, y: 8, w: 2, h: 5 }, { x: 4, y: 15, w: 2, h: 5 }] : [{ x: 4, y: 8, w: 30, h: 12 }]),
  });
  const result = pixels.checkSeen(fakeChart({ metas }).chart, claims);
  assert.deepEqual(result.found.map((item) => item.kind), ["series-only-parts"]);
  assert.equal(result.differences[0], "series 1 cannot be seen: a mark of it shows at 0 of its 1 values, under half");
});

// ---------------------------------------------------------------------------------------------------------------------------------
// CD-151: one test for the change. It is red on the source it replaces.
// ---------------------------------------------------------------------------------------------------------------------------------

test("CD-151: a dot the plot's edge cuts is judged by the pixels of it that show, so a dot drawn over it that bites it but leaves most of it showing is not warned of", () => {
  // A scatter dot of radius 6 on the plot's corner (4, 4), cut to its quarter inside the plot (7 by 7). A series drawn over it covers every
  // row from y 7 down: the three rows above that show, most of the quarter. The mark pixels drop every shown pixel within one shown pixel of
  // the covering series' edge, which takes the row beside the edge too: they fall under half of the quarter's own pixels, and the dot was
  // warned of as a few points although most of it shows.
  const over = (y) => [
    { index: 0, type: "scatter", visible: true, rects: [{ x: 4, y, w: 20, h: 20 }], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "scatter", visible: true, rects: [{ x: 4, y: 4, w: 7, h: 7 }], rgb: [200, 0, 0], data: [{ x: 4, y: 4, skip: false, options: { radius: 6 } }] },
  ];
  assert.deepEqual(kindsOf(fakeChart({ metas: over(7) }).chart), []);
  // The control: covered from y 6 down, two rows show, under half of the quarter, and the dot is still warned of.
  assert.deepEqual(kindsOf(fakeChart({ metas: over(6) }).chart), ["series-only-parts"]);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// CD-153: owner ruling 469 and the review's M1 to M5.
// ---------------------------------------------------------------------------------------------------------------------------------

// The L3 pair again: series 1 is a line 30 by 2 over a fill 30 by 20, values at x 12, 20, 28, 36 and 38; series 0 lies over it and leaves a
// stub of the line `stub` pixels wide (of 60).
const fillPair = (stub, extra = {}, own = {}) => [
  { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 9, w: 30 - stub, h: 4 }], rgb: [0, 0, 200], data: [], ...extra },
  { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 10, w: 30, h: 2 }], rgb: [200, 0, 0], fillRects: [{ x: 10, y: 12, w: 30, h: 20 }], fillRgb: [250, 200, 200], $filler: { fill: "origin" }, dataset: { options: { borderWidth: 2 } }, controller: { options: { showLine: true } }, data: [12, 20, 28, 36, 38].map((x) => ({ x, y: 11, skip: false, options: { radius: 0 } })), ...own },
];

test("CD-153 (M1, ruling 469): the fill-only difference says whether any pixel of the line and points shows, and which rule found it", () => {
  const found = (metas) => pixels.checkSeen(fakeChart({ metas }).chart, claims).found;
  // The line shows as a stub of 7 pixels and the tip rule speaks (2 of 5 values show a mark): some of it shows, and the half rule found it.
  const tip = found(fillPair(7));
  assert.deepEqual(tip.map((item) => item.kind), ["series-fill-only"]);
  assert.equal(tip[0].someShown, true);
  assert.equal(tip[0].rule, "half");
  // A stub of 2 columns (4 of its 60 pixels) is under the 10% share, and both its columns lie within a pixel or two of the edge of the line
  // drawn over it: under the seen floor of clear pixels (owner ruling 472), so nothing of it shows, and the share found it.
  const share = found(fillPair(2));
  assert.deepEqual(share.map((item) => item.kind), ["series-fill-only"]);
  assert.equal(share[0].someShown, false);
  assert.equal(share[0].rule, undefined);
  // No stub: not one pixel of the line shows, and its area does.
  const none = found(fillPair(0));
  assert.deepEqual(none.map((item) => item.kind), ["series-fill-only"]);
  assert.equal(none[0].someShown, false);
});

test("CD-153 (M3): a value whose own pixels the series drawn over it covers not at all keeps all of them as marks, however close that series lies", () => {
  // Four dots 2 pixels across under a series of red dots: the first three each have a red dot touching either side (every pixel of them lies
  // within one pixel of a red edge, and none is covered), the fourth stands clear.
  const xs = [12, 22, 32, 44];
  const touching = (gap) => [
    { index: 0, type: "scatter", visible: true, rects: xs.slice(0, 3).flatMap((x) => [{ x: x - 3 - gap, y: 19, w: 2, h: 2 }, { x: x + 1 + gap, y: 19, w: 2, h: 2 }]), rgb: [200, 0, 0], data: [] },
    { index: 1, type: "scatter", visible: true, rects: xs.map((x) => ({ x: x - 1, y: 19, w: 2, h: 2 })), rgb: [0, 0, 200], data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 1 } })) },
  ];
  assert.deepEqual(kindsOf(fakeChart({ metas: touching(0) }).chart), [], "touching, nothing covered: every dot is whole");
  // The control: one pixel of each dot covered by the dot beside it, and the edge cut stands (the dots are still warned of).
  const covered = touching(0);
  covered[0].rects = covered[0].rects.map((rect, n) => (n % 2 === 1 ? { ...rect, x: rect.x - 1 } : rect));
  assert.deepEqual(kindsOf(fakeChart({ metas: covered }).chart), ["series-few-points"], "a dot with a pixel covered is cut by the edge as before");
});

test("CD-153 (M4) and CD-155-2 (N8): two fills are compared by the colours the canvas drew them in, whatever their options say", () => {
  const kinds = (metas) => pixels.checkSeen(fakeChart({ metas }).chart, claims).found.map((item) => item.kind);
  // Over: a fill that lies on 18 of the 30 columns of the area below it (the share N2 asks for), drawn in `drawn`; its line is [200, 0, 0], and so
  // is the line below it in every case here. The fill below is drawn in [250, 200, 200]. What the options SAY (`backgroundColor`) is not read.
  const over = (drawn, option, rgb = [200, 0, 0]) => ({ $filler: { fill: "origin" }, fillRects: [{ x: 10, y: 12, w: 18, h: 20 }], fillRgb: drawn, rgb, dataset: { options: { borderWidth: 2, backgroundColor: option } }, controller: { options: { showLine: true } } });
  const under = (option) => ({ dataset: { options: { borderWidth: 2, backgroundColor: option } } });
  const SAME = [250, 200, 200];
  const OTHER = [120, 250, 120];
  // Lines one colour, fills drawn in two colours: the area is not covered in its own colour, so it is told of.
  assert.deepEqual(kinds(fillPair(5, over(OTHER, "rgba(250, 200, 200, 1)"), under("rgba(250, 200, 200, 1)"))), ["series-fill-only"]);
  // Lines one colour, fills drawn in one colour: covered.
  assert.deepEqual(kinds(fillPair(5, over(SAME, "rgba(0, 0, 255, 0.4)"), under("rgba(255, 0, 0, 0.4)"))), ["series-only-parts"]);
  // Lines two colours, fills drawn in one colour: covered, which the lines' colours alone would not say.
  assert.deepEqual(kinds(fillPair(5, over(SAME, "rgba(0, 0, 255, 0.4)", [0, 0, 200]), under("rgba(0, 0, 255, 0.4)"))), ["series-only-parts"]);
  // A fill that is no plain colour string (a gradient or pattern stands in as an object) is read as drawn too: there is no fallback to the
  // lines' colours (N8), so the same lines now decide nothing and the drawn fills do.
  assert.deepEqual(kinds(fillPair(5, over(SAME, {}), under("rgba(0, 0, 255, 0.4)"))), ["series-only-parts"]);
  assert.deepEqual(kinds(fillPair(5, over(OTHER, {}), under("rgba(0, 0, 255, 0.4)"))), ["series-fill-only"]);
  // A series drawn over it with no area at all (no fill rectangle drawn) covers none of it, however alike the two lines are.
  const bare = { $filler: { fill: "origin" }, fillRects: [], rgb: [200, 0, 0], dataset: { options: { borderWidth: 2, backgroundColor: "rgba(250, 200, 200, 1)" } }, controller: { options: { showLine: true } } };
  assert.deepEqual(kinds(fillPair(5, bare, under("rgba(250, 200, 200, 1)"))), ["series-fill-only"]);
});

test("CD-155-2 (N1, ruling 472): only part of a line shows where its pixels clear of the edge of the series over it reach the seen floor", () => {
  // Series 1 is a line 30 by 2 with 12 more rows of line and points under it; series 0 covers all of it but a stub on the right edge. The
  // stub is under 10% of what the series moves alone, so the share speaks. A stub of 2 columns has one column clear of the cover's edge by
  // more than one pixel (12 pixels, over the floor of 3.7); a stub of 1 column has none.
  const big = (cover) => [
    { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 9, w: 30 - cover, h: 16 }], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "line", visible: true, rects: [{ x: 10, y: 10, w: 30, h: 2 }, { x: 10, y: 14, w: 30, h: 10 }], rgb: [200, 0, 0], fillRects: [{ x: 10, y: 24, w: 30, h: 8 }], fillRgb: [250, 200, 200], $filler: { fill: "origin" }, dataset: { options: { borderWidth: 2 } }, controller: { options: { showLine: true } }, data: [12, 20, 28, 36, 38].map((x) => ({ x, y: 11, skip: false, options: { radius: 0 } })) },
  ];
  const found = (metas) => pixels.checkSeen(fakeChart({ metas }).chart, claims).found;
  const clear = found(big(2));
  assert.deepEqual(clear.map((item) => item.kind), ["series-fill-only"]);
  assert.equal(clear[0].someShown, true, "a column of the line clear of the cover's edge shows: only part of it");
  const fringe = found(big(1));
  assert.deepEqual(fringe.map((item) => item.kind), ["series-fill-only"]);
  assert.equal(fringe[0].someShown, false, "a column beside the cover's edge is a fringe: the picture hides the line");
});

test("CD-155-2 (N7): a line that moves no pixel drawn alone with its points left out is not a line the picture can hide", () => {
  // Series 1: a line 2 wide drawn in a clear colour (its rectangles are empty), with a dot of its own painted at each of five values by the
  // value's element. A series over it hides the first three dots. Its points show at 2 of 5 values, so the half rule speaks, and its filled
  // area shows.
  const dotAt = (x, rgb) => ({ x, y: 11, skip: false, options: { radius: 0 }, draw(buffer) { paint(buffer, { x: x - 1, y: 10, w: 2, h: 2 }, rgb); } });
  const pair = (line) => [
    { index: 0, type: "line", visible: true, rects: [{ x: 10, y: 9, w: 24, h: 4 }], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "line", visible: true, rects: line, rgb: [200, 0, 0], fillRects: [{ x: 10, y: 12, w: 30, h: 20 }], fillRgb: [250, 200, 200], $filler: { fill: "origin" }, dataset: { options: { borderWidth: 2 } }, controller: { options: { showLine: true } }, data: [12, 20, 28, 36, 38].map((x) => dotAt(x, [200, 0, 0])) },
  ];
  const found = (metas) => pixels.checkSeen(fakeChart({ metas }).chart, claims).found;
  const clear = found(pair([]));
  assert.deepEqual(clear.map((item) => item.kind), ["series-fill-only"]);
  assert.equal(clear[0].rule, "half");
  assert.equal(clear[0].drawsLine, false, "its line moves no pixel, so what is hidden is its points");
  // The control: the same series with a line that draws is a line.
  assert.equal(found(pair([{ x: 10, y: 10, w: 30, h: 2 }]))[0].drawsLine, true);
  // Chart.js's own points come back: the dots shadowed for the redraw are painted again afterwards.
  const metas = pair([]);
  const { chart, buffer } = fakeChart({ metas });
  chart.draw();
  const before = Uint8ClampedArray.from(buffer);
  pixels.checkSeen(chart, claims);
  assert.deepEqual(buffer, before);
  assert.equal(metas[1].data.every((point) => Object.prototype.hasOwnProperty.call(point, "draw")), true, "each point's own draw is back");
});

test("CD-155-2 (N4, N6): a value is put back where the series over it leaves it, not where it only shows through a cover of its own size", () => {
  // Three dots 6 across (Chart.js's radius 3), the third clear. A see-through red cover (alpha 191) lies over the first two. Every pixel of a
  // dot shows through its cover, so before this change each was put back whatever the cover moved.
  const xs = [14, 30, 46];
  const dots = (cover) => [
    { index: 0, type: "scatter", visible: true, blend: true, alpha: 191, rects: cover, rgb: [200, 0, 0], data: [] },
    { index: 1, type: "scatter", visible: true, rects: xs.map((x) => ({ x: x - 3, y: 17, w: 6, h: 6 })), rgb: [0, 0, 200], data: xs.map((x) => ({ x, y: 20, skip: false, options: { radius: 3 } })) },
  ];
  const over = (size, which = [0, 1]) => which.map((n) => ({ x: xs[n] - size / 2, y: 20 - size / 2, w: size, h: size }));
  // A cover of the dots' own size moves every one of their pixels: the two are not put back, and a mark shows at 1 of 3 values.
  assert.deepEqual(kindsOf(fakeChart({ metas: dots(over(6)) }).chart), ["series-few-points"], "same-size see-through cover");
  // The control (ruling 433.5): a larger see-through cover leaves each dot well inside it, clear of its edge, and so seen.
  assert.deepEqual(kindsOf(fakeChart({ metas: dots(over(12)) }).chart), [], "larger see-through cover");
  // N6: a cover that only touches the dots moves none of their pixels, and they are put back.
  const beside = [0, 1].flatMap((n) => [{ x: xs[n] + 3, y: 17, w: 6, h: 6 }, { x: xs[n] - 9, y: 17, w: 6, h: 6 }]);
  assert.deepEqual(kindsOf(fakeChart({ metas: dots(beside) }).chart), [], "touching, nothing covered");
  // A cover over only part of each dot (3 of its 6 columns): every pixel shows through it and it does not move them all, so they are put back.
  const part = [0, 1].map((n) => ({ x: xs[n], y: 17, w: 3, h: 6 }));
  assert.deepEqual(kindsOf(fakeChart({ metas: dots(part) }).chart), [], "half under a see-through cover");
});

test("CD-153 (M5): a series of one point is told only parts of it show, and a line 0 wide is a series of points", () => {
  const xs = [12, 20, 28, 36, 44];
  const row = (extra, data) => [
    { index: 0, type: "bar", visible: true, rects: [{ x: 9, y: 14, w: 32, h: 12 }], rgb: [200, 0, 0], data: [] },
    { index: 1, type: "scatter", visible: true, rects: xs.map((x) => ({ x: x - 2, y: 18, w: 4, h: 4 })), rgb: [0, 0, 200], data: (data || xs).map((x) => ({ x, y: 20, skip: false, options: { radius: 0 } })), ...extra },
  ];
  const kind = (metas) => pixels.checkSeen(fakeChart({ metas }).chart, claims).found.map((item) => item.kind);
  // Five points of a scatter, one showing: fewer than half of the points (ruling 463.3, as before).
  assert.deepEqual(kind(row({})), ["series-few-points"]);
  // One point of a scatter, a dot of radius 6 on the plot's corner cut to its quarter, with a strip of it showing: it has no half, so only
  // parts of it show (the fixture of CD-149 L5).
  const dot = [
    { index: 0, type: "scatter", visible: true, rects: [{ x: 4, y: 6, w: 20, h: 20 }], rgb: [0, 0, 200], data: [] },
    { index: 1, type: "scatter", visible: true, rects: [{ x: 4, y: 4, w: 7, h: 7 }], rgb: [200, 0, 0], data: [{ x: 4, y: 4, skip: false, options: { radius: 6 } }] },
  ];
  assert.deepEqual(kind(dot), ["series-only-parts"]);
  // A line chart's series over the same blocks: a line 2 wide is a line (only parts), a line 0 wide draws none (fewer than half of the points).
  const joined = (width) => row({ type: "line", dataset: { options: { borderWidth: width } }, controller: { options: { showLine: true } } });
  assert.deepEqual(kind(joined(2)), ["series-only-parts"]);
  assert.deepEqual(kind(joined(0)), ["series-few-points"]);
});
