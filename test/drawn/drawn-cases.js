// The drawn-chart call's browser tests: each draws a Chart.js chart in this page and checks describeChart(chart) against
// describe(config) on a copy of the config taken BEFORE Chart.js saw it (Chart.js writes into the config it is given).
// Run by run-drawn.mjs. Every case names what it proves. Since CD-126 the call reads pixels (it redraws and puts them back): see the CD-126 block.
(function () {
  const { describe } = window.ChartDescribeChartJs;
  const { describeChart, explainChart } = window.ChartDescribeChartJsDrawn;
  const TIERS = ["short", "shortHTML", "detailed"];

  // A copy that keeps functions and typed arrays.
  const copy = (v) => {
    if (typeof v === "function") return v;
    if (ArrayBuffer.isView(v)) return v.slice();
    if (Array.isArray(v)) return v.map(copy);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, w]) => [k, copy(w)]));
    return v;
  };
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  // Wait until Chart.js's animation has finished (the call refuses a chart that is still animating), at most 4 seconds.
  async function settled(chart) {
    for (let waited = 0; waited < 4000 && explainChart(chart).differences.some((d) => /still animating/.test(d)); waited += 50) await wait(50);
  }

  function mount(w, h) {
    const host = document.getElementById("host");
    host.innerHTML = "";
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    host.appendChild(canvas);
    return canvas;
  }

  // Draw a config on a canvas of w by h. `animation`: false (off), or "default" (Chart.js's own, read straight after the constructor).
  function draw(config, { w = 600, h = 400, animation = false } = {}) {
    const cfg = copy(config);
    cfg.options = Object.assign({ responsive: false, devicePixelRatio: 1 }, cfg.options || {});
    if (animation === false) cfg.options.animation = false;
    return new Chart(mount(w, h), cfg);
  }

  const DAYS = ["Mon", "Tue", "Wed"];
  const LABELS7 = ["Eating", "Drinking", "Sleeping", "Designing", "Coding", "Cycling", "Running"];
  const radar = (r = {}, options = {}, ds0 = {}) => ({
    type: "radar",
    data: {
      labels: LABELS7.slice(),
      datasets: [
        { label: "My First Dataset", data: [65, 59, 90, 81, 56, 55, 40], borderColor: "rgb(255, 0, 0)", pointBackgroundColor: "rgb(255, 0, 0)", pointBorderColor: "rgb(255, 0, 0)", ...ds0 },
        { label: "My Second Dataset", data: [28, 48, 40, 19, 96, 27, 100], borderColor: "rgb(0, 0, 255)", pointBackgroundColor: "rgb(0, 0, 255)", pointBorderColor: "rgb(0, 0, 255)" },
      ],
    },
    options: { scales: { r }, ...options },
  });
  const scatter = (ds = {}, options = {}) => ({ type: "scatter", data: { datasets: [{ label: "S", data: [{ x: 1, y: 1 }, { x: 2, y: 5 }, { x: 3, y: 2 }], ...ds }] }, options });
  const doughnut = (ds = {}, options = {}, type = "doughnut") => ({ type, data: { labels: ["Red", "Blue", "Yellow"], datasets: [{ data: [50, 30, 20], backgroundColor: ["#ff0000", "#0000ff", "#ffff00"], ...ds }] }, options });

  // Charts with a missing value. The drawn call gives the same words as describe(config), and no warning comes from a gap.
  const gapped = (type, series, options) => ({ type, data: { labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], datasets: series.map(([label, data, extra], i) => ({ label, data, backgroundColor: i ? "rgb(198, 83, 0)" : "rgb(0, 92, 132)", borderColor: i ? "rgb(198, 83, 0)" : "rgb(0, 92, 132)", ...extra })) }, options });
  const GAPS = {
    "a bar with a gap": gapped("bar", [["Visits", [4, null, 6, 9, 5]]]),
    "a line with a gap first and last": gapped("line", [["Visits", [null, 7, 6, 9, null]]]),
    "a line with a gap, spanGaps true": gapped("line", [["Visits", [4, 7, null, 9, 5]]], { spanGaps: true }),
    "a horizontal bar with a gap": gapped("bar", [["Visits", [null, 7, 6, 9, 5]]], { indexAxis: "y" }),
    "a filled line with one value between two gaps": gapped("line", [["Visits", [4, 6, null, 8, null], { fill: true }]]),
    "a bar series with no values beside one with values": gapped("bar", [["Girls", [4, 7, 6, 9, 5]], ["Boys", [null, null, null, null, null]]]),
    "a line series with no values beside one with values": gapped("line", [["Girls", [4, 7, 6, 9, 5]], ["Boys", [null, null, null, null, null]]]),
    "a bar and a line with gaps in different places": gapped("bar", [["Sales", [3, 6, null, 8, 5]], ["Target", [5, 6, 5, null, 6], { type: "line" }]]),
    // Radar, pie, doughnut and scatter gaps.
    "a radar with one gap": gapped("radar", [["Amy", [7, null, 8, 6, 4]]]),
    "a radar with two series and different gaps": gapped("radar", [["Amy", [7, null, 8, 6, 4]], ["Ben", [5, 6, null, 7, 3]]]),
    "a filled radar with a gap": gapped("radar", [["Amy", [7, null, 8, 6, 4], { fill: true }]]),
    "a radar series with no values beside one with values": gapped("radar", [["Amy", [7, 5, 8, 6, 4]], ["Ben", [null, null, null, null, null]]]),
    "a radar with one value": gapped("radar", [["Amy", [null, null, 8, null, null]]]),
    "a pie with one gap": gapped("pie", [["Visits", [12, null, 5, 3, 4], { backgroundColor: ["#005c84", "#c65300", "#2e7d32", "#6a1b9a", "#8d6e63"] }]]),
    "a doughnut with two gaps": gapped("doughnut", [["Visits", [12, null, 5, null, 4], { backgroundColor: ["#005c84", "#c65300", "#2e7d32", "#6a1b9a", "#8d6e63"] }]]),
    "a pie with one value left": gapped("pie", [["Visits", [null, null, 5, null, null], { backgroundColor: ["#005c84", "#c65300", "#2e7d32", "#6a1b9a", "#8d6e63"] }]]),
    "a scatter with gaps": scatter({ data: [{ x: 1, y: 1 }, { x: 2, y: null }, { x: null, y: 3 }, { x: 4, y: 5 }, { x: 5, y: 2 }] }),
    "a scatter line with a gap": scatter({ showLine: true, data: [{ x: 1, y: 1 }, { x: 2, y: 4 }, { x: 3, y: null }, { x: 4, y: 5 }, { x: 5, y: 2 }] }),
    "a scatter line with a gap, spanGaps true": scatter({ showLine: true, spanGaps: true, data: [{ x: 1, y: 1 }, { x: 2, y: 4 }, { x: 3, y: null }, { x: 4, y: 5 }] }),
    // A line that joins across a skipped point, or runs past the last radar axis and round to the first, is still shown.
    "a radar with one gap and no dots": gapped("radar", [["Amy", [7, null, 8, 6, 4], { pointRadius: 0, fill: false }]]),
    "a joined scatter across an empty row": scatter({ showLine: true, spanGaps: true, data: [{ x: 10, y: 35 }, { x: null, y: null }, { x: 30, y: 27 }] }),
    "a joined scatter across an empty row, no dots": scatter({ showLine: true, spanGaps: true, pointRadius: 0, data: [{ x: 10, y: 35 }, { x: null, y: null }, { x: 30, y: 27 }] }),
  };

  // Sound charts: describeChart must give describe(config)'s words, to the character, in every way of drawing.
  const SOUND = {
    ...GAPS,
    "bar, plain":{ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4] }] } },
    "bar, titled, both axis titles, a set maximum": {
      type: "bar",
      data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4] }] },
      options: { plugins: { title: { display: true, text: "Takings" } }, scales: { x: { title: { display: true, text: "Day" } }, y: { max: 10, title: { display: true, text: "Units" } } } },
    },
    "bar, two series, legend on the right": { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 3] }, { label: "B", data: [3, 2, 1] }] }, options: { plugins: { legend: { position: "right" } } } },
    "bar, horizontal": { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4] }] }, options: { indexAxis: "y" } },
    "line, legend off": { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Visits", data: [120, 150, 90] }] }, options: { plugins: { legend: { display: false } } } },
    "bar and line": { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4] }, { label: "Target", type: "line", data: [4, 4, 4] }] } },
    pie: { type: "pie", data: { labels: DAYS.slice(), datasets: [{ data: [3, 5, 4] }] } },
    doughnut: doughnut(),
    "radar, ends set": radar({ min: 0, max: 100 }),
    // CD-123: a radar's "stack" fill paints nothing (measured: same red ink as no fill), so the series under it is seen and both calls agree.
    "radar, an opaque stack fill over a smaller series": {
      type: "radar",
      data: { labels: LABELS7.slice(), datasets: [{ label: "Big", data: [90, 90, 90, 90, 90, 90, 90], fill: "stack", backgroundColor: "rgb(255, 0, 0)", borderColor: "rgb(255, 0, 0)" }, { label: "Small", data: [40, 40, 40, 40, 40, 40, 40], borderColor: "rgb(0, 0, 255)" }] },
      options: { scales: { r: { min: 0, max: 100 } } },
    },
    "scatter, titled axes, joined": scatter({ showLine: true }, { scales: { x: { title: { display: true, text: "Speed" } }, y: { title: { display: true, text: "Score" } } } }),
  };

  // Charts describe(config) describes and the drawing does not match: refused, each for the reason named (the CD-115 reviews' configs).
  const REFUSED = {
    "scatter points clipped away (CD-115p R7)": [scatter({ clip: -200 }), /lies outside the plot/],
    "doughnut clip with no edges draws nothing (CD-115d E1)": [doughnut({ clip: {} }, {}, "doughnut"), /clip edge that is not a number/, { w: 300, h: 300 }],
    "doughnut hole under 2 px (CD-115d E4)": [doughnut({}, { radius: "10%", cutout: "5%" }), /hole under 2 px/, { w: 300, h: 300 }],
    "doughnut segment weight too small to place (CD-115d E3)": [doughnut({ weight: 1e-310 }), /has no position/, { w: 300, h: 300 }],
    "doughnut spacing a list draws nothing (CD-115d E2)": [doughnut({ spacing: [20, 20, 20] }), /no position|spacing that is not a number/, { w: 300, h: 300 }],
    "radar first axis turned off the top by a huge start angle (CD-115r RR11)": [radar({ startAngle: 3.6e17 }), /not at the top/, { w: 600, h: 600 }],
    "radar ring labels doubled by a callback beside set ends (CD-115r RR15)": [radar({ min: 0, max: 100, ticks: { callback: (v) => v * 2 } }), /ring is labelled/, { w: 600, h: 600 }],
    "radar axis names pushed off the canvas (CD-115r RR9)": [radar({ pointLabels: { padding: 200 } }), /off the canvas/, { w: 600, h: 600 }],
    "scatter: one value drawn at two places (CD-115p R8)": [{ type: "scatter", data: { datasets: [{ label: "S", data: [new Float32Array([0.1, 1]), [0.1, 1]] }] } }, /one value at two places/],
    // CD-121: one case per shared class the CD-120 reviews found.
    "a pie under 10 px in radius (CD-120a A14, owner ruling 1 of register 407)": [{ ...SOUND.pie, options: { plugins: { legend: { display: false } } } }, /radius under 10 px/, { w: 12, h: 12 }],
    "segments under 1 px along the rim (CD-120d F12)": [doughnut({ data: [1000, 1, 1] }), /along its rim/, { w: 300, h: 300 }],
    "bars of different days drawn over each other (CD-120a A10)": [{ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], barThickness: 900 }] } }, /overlap/],
    // CD-123: one case per class this round adds to the drawn call alone (describe(config) cannot see it in the config).
    "a pie shown at devicePixelRatio 0.5 with segments under a shown pixel at the rim (CD-122d D2, owner ruling 4 of register 413)": [doughnut({ data: [1000, 1.5, 1.5], borderWidth: 0 }, { devicePixelRatio: 0.5 }), /along its rim/, { w: 300, h: 300 }],
    "a spaced wedge drawn under 2 square pixels (CD-122d D1)": [{ type: "pie", data: { labels: ["Red", "Blue", "Yellow"], datasets: [{ data: [90, 5, 5], spacing: 20, backgroundColor: ["rgb(255, 0, 0)", "rgb(0, 0, 255)", "rgb(255, 255, 0)"] }] }, options: { plugins: { legend: { display: false } } } }, /square px/, { w: 50, h: 50 }],
    "250 bars thinned to nothing by inflateAmount -1 (CD-122a B7)": [{ type: "bar", data: { labels: Array.from({ length: 250 }, (_, i) => `d${i + 1}`), datasets: [{ label: "Sales", data: Array.from({ length: 250 }, (_, i) => 3 + (i % 5)), backgroundColor: "rgb(220, 0, 0)", inflateAmount: -1 }] } }, /series 0 draws nothing a reader can see/],
    "line points drawn under ordinary opaque bars (CD-122a B3, owner ruling 2 of register 411)": [{ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "North", data: [3, 5, 4], backgroundColor: "rgb(220, 0, 0)" }, { type: "line", label: "South", data: [2, 1, 3], borderColor: "rgb(0, 0, 220)", backgroundColor: "rgb(0, 0, 220)", showLine: false }] } }, /series 1 cannot be seen/],
    "radar axis names drawn over each other (CD-120r DR9)": [{ type: "radar", data: { labels: Array.from({ length: 40 }, (_, i) => `Category ${i + 1}`), datasets: [{ label: "S", data: Array.from({ length: 40 }, (_, i) => i), borderColor: "rgb(255, 0, 0)" }] } }, /drawn over each other/, { w: 300, h: 300 }],
  };

  // CD-123: charts both calls refused since owner ruling 1, register 409 (describe(config) carried the drawn call's refusal where the config
  // showed it). CD-164-2 (register 494, ruling 494-2): a series under another's fill is described from its data with a warning, so these three
  // moved to CONFIG_WARNED (below) with `series-not-seen:1`; the one chart that is still refused stays in BOTH_REFUSED.
  const NOW_DESCRIBED = {
    "a radar series under another's opaque fill (CD-120r DR3, owner ruling 2 of register 407)": {
      type: "radar",
      // CD-166 (ruling 498-1; CD-165 T8(b)): the fill is solid (it was 0.9). A fill hides what is under it only at opacity 1: the dark outline showed through 0.9.
      data: { labels: LABELS7.slice(), datasets: [{ label: "Big", data: [90, 90, 90, 90, 90, 90, 90], fill: true, backgroundColor: "rgba(255, 0, 0, 1)", borderColor: "rgb(255, 0, 0)" }, { label: "Small", data: [40, 40, 40, 40, 40, 40, 40], borderColor: "rgb(0, 0, 255)", pointBackgroundColor: "rgb(0, 0, 255)" }] },
      options: { scales: { r: { min: 0, max: 100 } } },
    },
    "a radar series under another's opaque background with no fill key (CD-122d R1)": {
      type: "radar",
      data: { labels: LABELS7.slice(), datasets: [{ label: "Big", data: [90, 90, 90, 90, 90, 90, 90], backgroundColor: "rgb(255, 0, 0)", borderColor: "rgb(255, 0, 0)" }, { label: "Small", data: [40, 40, 40, 40, 40, 40, 40], backgroundColor: "rgb(0, 0, 255)", borderColor: "rgb(0, 0, 255)" }] },
      options: { scales: { r: { min: 0, max: 100 } } },
    },
    "a line under another line's opaque fill (CD-122a B2)": { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "North", data: [5, 6, 7], borderColor: "rgb(220, 0, 0)", backgroundColor: "rgb(220, 0, 0)", fill: true }, { label: "South", data: [1, 2, 3], borderColor: "rgb(0, 0, 220)", backgroundColor: "rgb(0, 0, 220)" }] } },
  };
  const BOTH_REFUSED = {
    "two series named alike, letter case aside (CD-122a B10)": { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Control", data: [3, 5, 4] }, { label: "control", data: [2, 4, 6] }] } },
  };

  // CD-164 (register 492, ruling 450: the data is always described): charts describe(config) used to refuse because the config draws a series
  // or segment with nothing to see, or a bar series behind another. describe(config) now describes each from its data with the warning, and the
  // drawn call takes describe(config)'s warnings first and adds its own after them, telling one thing once. `kinds` are describe(config)'s
  // warnings as "kind:what it names"; an empty list is a chart the config cannot answer for, described with no warning.
  const rgb = (r, g, b, a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`;
  const two = (extraB = {}, options, extraA = {}) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Girls", data: [1, 2, 1.5], backgroundColor: rgb(200, 0, 0), ...extraA }, { label: "Boys", data: [3, 4, 3.5], backgroundColor: rgb(0, 0, 200), ...extraB }] }, ...(options ? { options } : {}) });
  const UNGROUPED = { datasets: { bar: { grouped: false } } };
  const CONFIG_WARNED = {
    "a bar series with a clear fill and no border, beside one that shows (the probe, register 492)": { config: two({ backgroundColor: rgb(0, 0, 0, 0), borderWidth: 0 }), kinds: ["series-not-seen:1"] },
    "a line dashed away, with no points (CD-120a A7)": { config: { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], pointRadius: 0, borderDash: [0.001, 5000] }] } }, kinds: ["series-not-seen:0"] },
    "a stroked point style with no border (CD-120a A6)": { config: { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], showLine: false, pointStyle: "cross", pointBorderWidth: 0 }] } }, kinds: ["series-not-seen:0"] },
    "a pie with one clear segment": { config: { type: "pie", data: { labels: ["Red", "Blue", "Yellow"], datasets: [{ data: [50, 30, 20], backgroundColor: ["#ff0000", "rgba(0, 0, 0, 0)", "#ffff00"] }] } }, kinds: ["segment-not-seen:1"] },
    "a doughnut whose every fill is clear": { config: doughnut({ backgroundColor: "rgba(0, 0, 0, 0)" }), kinds: ["ring-fills-not-seen:"] },
    "bars of a taller series drawn behind a shorter one": { config: two({}, UNGROUPED), kinds: ["bars-behind:1"] },
    // CD-166 (ruling 498-1; CD-165 T9): "hides ... behind" only where every front bar is solid. Under a half-opaque top the bars behind show through, so: no warning.
    "bars all behind another's, at one place and width, under a half-opaque top": { config: two({ order: 0, backgroundColor: rgb(0, 0, 200, 0.5) }, UNGROUPED, { order: 1 }), kinds: [] },
    "bars all behind another's, at one place and width, under a solid top (CD-166, ruling 498-1)": { config: two({ order: 0, backgroundColor: rgb(0, 0, 200, 1) }, UNGROUPED, { order: 1 }), kinds: ["series-same-place:0"] },
    "a bar series whose colour is a function: nothing is known, so no warning": { config: two({ backgroundColor: () => rgb(0, 0, 200) }), kinds: [] },
  };
  // CD-164-2 (register 494): the three charts of NOW_DESCRIBED, each told once as a series the picture does not show.
  for (const [name, config] of Object.entries(NOW_DESCRIBED)) CONFIG_WARNED[name] = { config, kinds: ["series-not-seen:1"] };
  // CD-164-2: one chart for each of the other sites that used to refuse for what the picture shows, now described and told once by both calls.
  // CD-168: the drawn call counts pixels here and tells the series under the 0.9 fill, which the settings do not.
  // It was told before CD-168 too; the row passed because only the leading warnings were compared.
  // A scrap of a few pixels at the axis corner is all that shows of the area behind: the picture does not overrule the settings' warning.
  CONFIG_WARNED["a solid area in front of a smaller solid area"] = { config: { type: "line", data: { labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"], datasets: [{ label: "All", data: [40, 44, 43, 47, 50, 52], borderColor: "#005c84", backgroundColor: "#005c84", fill: true, pointRadius: 0 }, { label: "Boys", data: [20, 21, 22, 24, 25, 26], borderColor: "#e63946", backgroundColor: "#e63946", fill: true, pointRadius: 0 }] } }, kinds: ["series-not-seen:1"] };
  CONFIG_WARNED["bars reaching into the next category by a barPercentage of 20 (CD-120a A10)"] = { config: { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], backgroundColor: rgb(200, 0, 0), barPercentage: 20 }] } }, kinds: ["bars-overlap:0"] };
  // CD-166 (ruling 498-1; CD-165 T6): the settings no longer say `ring-thin` for an inner border; the drawn call counts the ring's own pixels, and a doughnut at the
  // default cutout is a wide ring in plain colours.
  CONFIG_WARNED["a doughnut with an inner border that can close the coloured band (CD-120d F1)"] = { config: doughnut({ borderWidth: 4, borderAlign: "inner" }), kinds: [] };
  // CD-166: a radar series under another's fill at 0.9 is told by neither call from the settings (a fill hides only at opacity 1, CD-165 T8(b)).
  CONFIG_WARNED["a radar series under another's fill at 0.9 opacity (CD-166, ruling 498-1)"] = { config: { type: "radar", data: { labels: LABELS7.slice(), datasets: [{ label: "Big", data: [90, 90, 90, 90, 90, 90, 90], fill: true, backgroundColor: "rgba(255, 0, 0, 0.9)", borderColor: "rgb(255, 0, 0)" }, { label: "Small", data: [40, 40, 40, 40, 40, 40, 40], borderColor: "rgb(0, 0, 255)", pointBackgroundColor: "rgb(0, 0, 255)" }] }, options: { scales: { r: { min: 0, max: 100 } } } }, kinds: [] };
  // CD-166 (CD-165 T5, T8(a)): a line 0.5 wide and a filled area with a clear line are drawn, so neither call says they are not shown.
  CONFIG_WARNED["a radar series under another's fill at 0.9 opacity (CD-166, ruling 498-1)"].drawn = ["series-not-seen:1"];
  CONFIG_WARNED["a line chart whose second line is 0.5 px wide (CD-166, ruling 498-1)"] = { config: { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Girls", data: [1, 2, 1.5], borderColor: rgb(200, 0, 0), backgroundColor: rgb(200, 0, 0), pointRadius: 0 }, { label: "Boys", data: [3, 4, 3.5], borderColor: rgb(0, 0, 200), backgroundColor: rgb(0, 0, 200), borderWidth: 0.5, pointRadius: 0 }] } }, kinds: [] };
  CONFIG_WARNED["a line chart whose second series is a filled area with a clear line and no points (CD-166, ruling 498-1)"] = { config: { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Girls", data: [1, 2, 1.5], borderColor: rgb(200, 0, 0), backgroundColor: rgb(200, 0, 0), pointRadius: 0 }, { label: "Boys", data: [3, 4, 3.5], borderColor: rgb(0, 0, 0, 0), backgroundColor: rgb(0, 0, 200, 0.5), fill: "origin", pointRadius: 0 }] } }, kinds: [] };
  CONFIG_WARNED["a scatter series whose points have a radius of 0 (CD-113p F1)"] = { config: scatter({ pointRadius: 0 }), kinds: ["series-not-seen:0"] };
  CONFIG_WARNED["a radar series with no line and no points (CD-118, R8)"] = { config: { type: "radar", data: { labels: LABELS7.slice(), datasets: [{ label: "Big", data: [90, 90, 90, 90, 90, 90, 90], showLine: false, pointRadius: 0, borderColor: "rgb(255, 0, 0)" }, { label: "Small", data: [40, 40, 40, 40, 40, 40, 40], borderColor: "rgb(0, 0, 255)" }] }, options: { scales: { r: { min: 0, max: 100 } } } }, kinds: ["series-not-seen:0"] };

  // CD-164-3 (register 495, ruling 495-1): the last refusals that were about what the picture shows. Each place now describes the chart with one warning, and the
  // drawn call tells it once, describe(config)'s warning first. One row for each place a plant puts back (the places with no lane chart are proved by these rows).
  const bar1 = (options, ds = {}) => ({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], backgroundColor: rgb(200, 0, 0), ...ds }] }, options });
  CONFIG_WARNED["a scatter joined line drawn at width 0 (CD-164-3, place 1)"] = { config: scatter({ showLine: true, borderWidth: 0, borderColor: rgb(200, 0, 0), backgroundColor: rgb(200, 0, 0) }), kinds: ["line-not-seen:0"] };
  CONFIG_WARNED["a radar whose axis names are turned off (CD-164-3, place 2)"] = { config: { type: "radar", data: { labels: LABELS7.slice(), datasets: [{ label: "Big", data: [90, 90, 90, 90, 90, 90, 90], borderColor: "rgb(255, 0, 0)" }, { label: "Small", data: [40, 40, 40, 40, 40, 40, 40], borderColor: "rgb(0, 0, 255)" }] }, options: { scales: { r: { min: 0, max: 100, pointLabels: { display: false } } } } }, kinds: ["axis-names-not-seen:"] };
  CONFIG_WARNED["a bar chart whose layout padding is negative where its title sits (CD-164-3, place 3)"] = { config: bar1({ layout: { padding: { top: -40 } }, plugins: { title: { display: true, text: "Weekly sales" } } }), kinds: ["title-not-seen:"] };
  CONFIG_WARNED["a bar chart whose title has a negative padding (CD-164-3, place 4)"] = { config: bar1({ plugins: { title: { display: true, text: "Weekly sales", padding: { top: -40, bottom: 0 } } } }), kinds: ["title-not-seen:"] };
  CONFIG_WARNED["a bar chart whose y-axis title has a negative padding (CD-164-3, place 5)"] = { config: bar1({ scales: { y: { title: { display: true, text: "Units sold", padding: { top: -60, bottom: 0 } } } } }), kinds: ["title-not-seen:"] };
  CONFIG_WARNED["a bar chart drawn at a pixel ratio of 0.1 (CD-164-3, place 6)"] = { config: bar1({ devicePixelRatio: 0.1 }), kinds: ["chart-too-small:"] };
  // CD-166-4: under a pixel ratio of 0.5 no title is checked (ruling 499-4), so a titled chart at 0.45, soft but readable, has no warning.
  CONFIG_WARNED["a bar chart with a title drawn at a pixel ratio of 0.45 (CD-166-2, ruling 499-4)"] = { config: bar1({ devicePixelRatio: 0.45, plugins: { title: { display: true, text: "Weekly sales" } } }), kinds: [] };
  CONFIG_WARNED["a bar chart with a clip too large for a canvas (CD-164-3, place 7)"] = { config: bar1({}, { clip: 1e39 }), kinds: ["series-not-seen:0"] };
  // CD-166 (ruling 498-1; CD-165 T11): a size over its limit is described with NO warning by either call (CD-164-3 told these four as `oversized`). Each of these
  // charts is a plain chart with a little more room; where a size does cover or cut something, the pixel checks find it.
  CONFIG_WARNED["a bar chart whose title has a padding over the limit (CD-164-3, place 8; no warning, CD-166)"] = { config: bar1({ plugins: { title: { display: true, text: "Weekly sales", padding: { top: 30, bottom: 4 } } } }), kinds: [] };
  CONFIG_WARNED["a bar chart whose title text is over the size limit (CD-164-3, place 9; no warning, CD-166)"] = { config: bar1({ plugins: { title: { display: true, text: "Weekly sales", font: { size: 40 } } } }), kinds: [] };
  CONFIG_WARNED["a bar chart whose legend boxes are over the width limit (CD-164-3, place 10; no warning, CD-166)"] = { config: bar1({ plugins: { legend: { labels: { boxWidth: 120 } } } }), kinds: [] };
  CONFIG_WARNED["a bar chart whose grid lines are over the width limit (CD-164-3, place 11; no warning, CD-166)"] = { config: bar1({ scales: { x: { grid: { lineWidth: 30 } } } }), kinds: [] };

  // CD-123: a page-wide Chart.js default the drawn call reads as drawn and refuses (owner ruling 3, register 405).
  const PAGE_REFUSED = {
    "a page-wide line width of 900 (CD-122a B12)": { set: () => [Chart.defaults.elements.line, "borderWidth", 900], config: { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], borderColor: "rgb(220, 0, 0)", pointRadius: 0 }] } }, because: /a mark of it shows at 0 of its 3 values/ },
    "a page-wide legend filter keeping one of two radar series (CD-122d R8)": { set: () => [Chart.defaults.plugins.legend.labels, "filter", (item) => item.datasetIndex === 0], config: radar({ min: 0, max: 100 }), because: /a legend names the series, and none is seen/, size: { w: 600, h: 600 } },
    "page-wide radar names centred between the axes (CD-122d R7)": { set: () => [Chart.defaults.scales.radialLinear.pointLabels, "centerPointLabels", true], config: radar({ min: 0, max: 100 }), because: /between the axes/, size: { w: 600, h: 600 } },
  };

  // CD-121: a chart the page changes after drawing, or stops part way. Each step names what the page does; the call must refuse until
  // chart.update() has drawn the change.
  const CHANGED = {
    "a category name changed with no update() (CD-120a A3)": [SOUND["bar, plain"], (chart) => (chart.data.labels[0] = "Sun"), /category 0 is drawn as/],
    "a title changed with no update() (CD-120d F10)": [SOUND["bar, titled, both axis titles, a set maximum"], (chart) => (chart.options.plugins.title.text = "Losses"), /title drawn is not/],
    "a scale reversed with no update() (CD-120p P1)": [scatter(), (chart) => (chart.options.scales.x.reverse = true), /reversed/],
    "a series removed with no update() (CD-120r DR1)": [radar({ min: 0, max: 100 }), (chart) => chart.data.datasets.pop(), /Chart\.js drew series/],
    "a bar hidden by toggleDataVisibility, then update() (CD-120a A1)": [SOUND["bar, plain"], (chart) => (chart.toggleDataVisibility(1), chart.update("none")), /series 0 bar 1 is painted/],
    "a category name pushed with no update() (CD-122a B9)": [SOUND["bar, plain"], (chart) => chart.data.labels.push("Thu"), /categories, and the words name/],
  };

  // The drawn chart wins: a page-wide Chart.js default (outside describe(config)'s promise, owner ruling 8) hides text the words would name.
  // describeChart keeps it in the words and warns (owner ruling 451.3, CD-142): the data words are describe(config) of the same config, and each hidden
  // title is one title-not-seen warning (`warns` lists the sentences in order). The legend row still expects the legend sentence left out (`expected`).
  const PAGE_DEFAULTS = {
    "a page default makes every chart title clear": {
      set: () => [Chart.defaults.plugins.title, "color", "transparent"],
      config: SOUND["bar, titled, both axis titles, a set maximum"],
      warns: ['The picture does not show the title "Takings" clearly.'],
    },
    "a page default makes every legend's text clear": {
      set: () => [Chart.defaults.plugins.legend.labels, "color", "transparent"],
      config: SOUND["bar, plain"],
      expected: (c) => Object.assign(c, { options: { plugins: { legend: { display: false } } } }),
    },
    "a page default makes every axis title clear": {
      set: () => [Chart.defaults.scale.title, "color", "transparent"],
      config: SOUND["bar, titled, both axis titles, a set maximum"],
      warns: ['The picture does not show the x-axis title "Day" clearly.', 'The picture does not show the y-axis title "Units" clearly.'],
    },
  };

  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: ok ? undefined : detail });
  const same = (a, b) => !!a && !!b && a.supported && b.supported && TIERS.every((t) => a[t] === b[t]);
  const show = (v) => JSON.stringify(v && v.supported ? v.short : v).slice(0, 160);

  // Since CD-141 (owner ruling 450), a chart whose picture only shows LESS than the words is DESCRIBED, with one warning for each thing the
  // picture hides, blurs, cuts off or shrinks; a picture that shows something else than the words is still refused. WARNED holds each row
  // that reads so, under the name its check is given, with the kind of the warning it carries (what `explainChart(chart).verdict.warnings`
  // names). A row not named here is read as a refusal, as before.
  const WARNED = {
    "scatter points clipped away (CD-115p R7)": "marks-outside",
    "doughnut clip with no edges draws nothing (CD-115d E1)": ["series-not-seen", "segment-not-seen", "segment-not-seen", "segment-not-seen"],
    "doughnut hole under 2 px (CD-115d E4)": "hole-not-seen",
    "radar axis names pushed off the canvas (CD-115r RR9)": ["axis-name-not-seen", "axis-name-not-seen", "axis-name-not-seen", "axis-name-not-seen", "axis-name-not-seen", "axis-name-not-seen", "axis-name-not-seen"],
    "a pie under 10 px in radius (CD-120a A14, owner ruling 1 of register 407)": "chart-too-small",
    "segments under 1 px along the rim (CD-120d F12)": ["segment-not-seen", "segment-not-seen"],
    "bars of different days drawn over each other (CD-120a A10)": "bars-overlap",
    "a pie shown at devicePixelRatio 0.5 with segments under a shown pixel at the rim (CD-122d D2, owner ruling 4 of register 413)": ["segment-not-seen", "segment-not-seen"],
    "a spaced wedge drawn under 2 square pixels (CD-122d D1)": ["segment-not-seen", "segment-not-seen"],
    "250 bars thinned to nothing by inflateAmount -1 (CD-122a B7)": "series-not-seen",
    "line points drawn under ordinary opaque bars (CD-122a B3, owner ruling 2 of register 411)": "series-not-seen",
    "radar axis names drawn over each other (CD-120r DR9)": "axis-names-overlap",
    // CD-166 (ruling 498-1): the fixed `oversized` check is gone, so this chart now reads as the pixel check reads it (a mark of it shows at no value: a removed kind).
    "a page-wide line width of 900 (CD-122a B12)": "series-only-parts",
    "a page-wide legend filter keeping one of two radar series (CD-122d R8)": "legend-not-seen",
    "a doughnut shown at 15 px (CD-122d D5)": "chart-too-small",
    "one fill, a border one step of one channel from it (CD-124d D7)": "same-colour",
    "one fill, a border on the first segment only (CD-124d D8, ruling 6 of register 417)": "same-colour",
    "an active segment drawn in its neighbour's colour (CD-124d D9)": "segments-one-colour",
    "one fill, a white border dashed [1, 19]: a dash never parts segments of one colour (CD-127d D11; ruling 430.4)": "same-colour",
    "one fill, a white border dashed [10, 10], half its length drawn: a dash never parts segments of one colour (ruling 430.4)": "same-colour",
    "one fill, a border in the colour of the segment drawn after it hides the earlier white one (CD-127d D12)": "none",
    "one fill, a 1 px border 51 from it is compared as drawn, at three quarters strength (CD-127d D13, CD-130d D16)": "same-colour",
    "a canvas drawn 300 by 300 and shown 300 by 15 (CD-124d D10, ruling 5 of register 417)": "chart-too-small",
    "a bar chart drawn 600 by 400 and shown 600 by 6 (CD-124a T8)": "chart-too-small",
    // CD-166 (ruling 498-1, register 498): under a tenth of the series shows, and a speck of it no longer turns "does not show" into "only parts".
    "a line seen only in the slits of a dashed line over it is refused under 10% (ruling 430.2, CD-130d R24)": ["oversized", "series-not-seen"],
    "a line 0.5 px below another in another colour is refused (ruling 430.3, CD-130a S1)": "series-thin-edge",
    // CD-166-2 (ruling 499-1): told where no one mark of the series keeps a quarter of its own pixels.
    "two lines in two colours at exactly equal values: the second is a sliver of the first (ruling 430.3, register 429)": "series-not-seen",
    "a faint line under a faint wash the page paints is still not seen (CD-130a P1)": "series-not-seen",
    "a scatter x-axis title drawn and under half seen is refused (ruling 430.5, CD-130a X1)": "title-part-seen",
    "a later red border 1.8 px wide over an earlier white one 2 px wide: refused (CD-130d D15)": "none",
    "a 1 px border 64 from a red fill: refused (CD-130d D16)": "same-colour",
    "a radar legend of two grey crosses gives no key: refused (CD-130d R26)": "legend-keys-alike",
    "a radar axis name with its top half covered is not seen (CD-130d R27)": "axis-name-not-seen",
    "a line of which one tip shows above an opaque fill is refused: a mark at under half its values (ruling 433.4, CD-132 G1)": "series-only-parts",
    "at a device pixel ratio of 1.25 a line 1 px below another in another colour is refused (ruling 433.1, seat decision 8)": "series-thin-edge",
    "a red line 3.2 px under a red line 3 px wide is refused (ruling 433.2, CD-132 G3)": "same-colour",
    "a radar legend of two keys drawn as one picture gives no key: refused (seat decision G4, CD-132 G4)": "legend-keys-alike",
    "borders [1, 0, 1] 68 from a red fill: refused (seat decision G5, CD-132 G5)": "same-colour",
    "control: the same rings under an opaque series drawn over every one are refused (ruling 437.2)": "series-not-seen",
    "a 1 px line with no points at 0.2 opacity stays refused at ratio 1 (ruling 437.2 leaves thin lines as they are)": "series-only-parts",
    "a 1 px line with no points at 0.25 opacity stays refused at ratio 1 (ruling 437.2 leaves thin lines as they are)": "series-only-parts",
    "a radar whose series is crushed into slivers by the centre is refused at ratio 1: a pixel is a mark for the nearest value only (ruling 439.1)": "series-only-parts",
    "a radar whose series is crushed into slivers by the centre is refused at ratio 2: a pixel is a mark for the nearest value only (ruling 439.1)": "series-only-parts",
  };
  const kindsOf = (explained) => ((explained.verdict && explained.verdict.warnings) || []).map((w) => w.kind);
  const reading = (explained) => `${show(explained.verdict)} | ${explained.differences.join("; ")} | warnings: ${kindsOf(explained).join(", ") || "none"}`;
  // The name of a check that was "describeChart refuses it": it says what the row now reads.
  // CD-163 (register 492): six kinds are no longer told. A row that names one of them reads as described with NO warning, and the check still makes its finding (`differences`).
  const REMOVED_KINDS = ["series-only-parts", "series-few-points", "series-fill-only", "series-thin-edge", "series-one-band", "segments-one-colour"];
  const rowName = (name, refusal = "describeChart refuses it") => (WARNED[name] === undefined ? `${refusal}: ${name}` : WARNED[name] === "none" ? `describeChart describes it, with no warning (the two borders differ, so it is not one colour): ${name}` : REMOVED_KINDS.includes(WARNED[name]) ? `describeChart describes it, with no warning (the ${WARNED[name]} warning is removed): ${name}` : `describeChart describes it, with a ${WARNED[name]} warning: ${name}`);
  // Does the chart read as its row says: refused for the reason named, or (for a row in WARNED) described with a warning of that kind, or with none where the kind is removed?
  // The check behind segments-one-colour is gone (CD-163 step 2), so a row that names it has no `differences` sentence to read; it reads as described with no warning.
  // CD-164-2 (register 494, ruling 494-4): a row that names same-colour is told by describe(config) from the fills, so its `differences` hold the warning's
  // own sentence and not the old check's, and it is read the same way.
  const CHECK_GONE = ["segments-one-colour", "same-colour", "none"];
  const readsAs = (name, explained, because) =>
    (CHECK_GONE.includes(WARNED[name]) || explained.differences.some((d) => because.test(d))) && (WARNED[name] === undefined ? explained.verdict.reason === "drawn-differs" : REMOVED_KINDS.includes(WARNED[name]) || WARNED[name] === "none" ? explained.verdict.supported === true && kindsOf(explained).length === 0 : explained.verdict.supported === true && kindsOf(explained).join() === [].concat(WARNED[name]).join());

  window.drawnTests = async function () {
    results.length = 0;
    check(`Chart.js is the proven release (${window.ChartDescribeChartJsDrawn.PROVEN_CHART_JS})`, Chart.version === window.ChartDescribeChartJsDrawn.PROVEN_CHART_JS, Chart.version);

    for (const [name, config] of Object.entries(SOUND)) {
      const expected = describe(copy(config));
      check(`describe(config) describes the sound chart: ${name}`, expected.supported, show(expected));
      for (const way of ["animation off", "Chart.js's default animation, once it has finished", "resized to 90%"]) {
        const chart = draw(config, way.startsWith("Chart.js") ? { animation: "default" } : {});
        if (way.startsWith("Chart.js")) await settled(chart);
        if (way.startsWith("resized")) chart.resize(540, 360);
        const got = describeChart(chart);
        check(`${name}, ${way}: the same words as describe(config)`, same(expected, got), `${show(got)} | ${explainChart(chart).differences.join("; ")}`);
        chart.destroy();
      }
    }
    for (const [name, config] of Object.entries(GAPS)) {
      const chart = draw(config);
      const explained = explainChart(chart);
      const warnings = (explained.verdict && explained.verdict.warnings) || [];
      check(`no picture warning comes from a gap: ${name}`, explained.verdict.supported === true && warnings.length === 0, `${show(explained.verdict)} | ${JSON.stringify(warnings.map((w) => w.sentence))}`);
      chart.destroy();
    }
    // Owner ruling 1, register 418: a chart still animating is refused, and the same chart is described once the animation has finished.
    {
      const chart = draw(SOUND["bar, plain"], { animation: "default" });
      const early = explainChart(chart);
      check("a chart read at once, in Chart.js's default animation, is refused as still animating (ruling 1, register 418)", early.verdict.reason === "drawn-differs" && early.differences.some((d) => /still animating/.test(d)), `${show(early.verdict)} | ${early.differences.join("; ")}`);
      await settled(chart);
      check("the same chart, once the animation has finished, is described", describeChart(chart).supported, show(describeChart(chart)));
      chart.destroy();
    }

    for (const [name, [config, because, size]] of Object.entries(REFUSED)) {
      const settings = describe(copy(config));
      check(`describe(config) describes it: ${name}`, settings.supported, show(settings));
      const chart = draw(config, size || {});
      const explained = explainChart(chart);
      check(rowName(name), readsAs(name, explained, because), reading(explained));
      chart.destroy();
    }

    for (const [name, config] of Object.entries(BOTH_REFUSED)) {
      const settings = describe(copy(config));
      check(`describe(config) refuses it (owner ruling 1, register 409): ${name}`, !settings.supported && settings.reason === "invalid-config", show(settings));
      const chart = draw(config, name.startsWith("a radar") ? { w: 600, h: 600 } : {});
      check(`describeChart refuses it too: ${name}`, !describeChart(chart).supported, show(describeChart(chart)));
      chart.destroy();
    }

    // CD-164: describe(config) describes each of these with the warning; the drawn call tells each thing once, describe(config)'s warnings first.
    const subjectOf = (w) => `${w.kind}:${w.series ?? w.item ?? ""}`;
    for (const [name, { config, kinds, drawn = kinds }] of Object.entries(CONFIG_WARNED)) {
      const settings = describe(copy(config));
      check(`describe(config) describes it${kinds.length ? ", with the warning" : ", with no warning"} (register 492): ${name}`, settings.supported && JSON.stringify((settings.warnings || []).map(subjectOf)) === JSON.stringify(kinds), show(settings));
      const chart = draw(config, name.startsWith("a doughnut") || name.startsWith("a pie") ? { w: 300, h: 300 } : name.startsWith("a radar") ? { w: 600, h: 600 } : {});
      const explained = explainChart(chart);
      const told = ((explained.verdict && explained.verdict.warnings) || []).map(subjectOf);
      // CD-168: the whole list, so an extra warning fails the row.
      check(`describeChart describes it and tells each thing once, describe(config)'s warnings first (register 492): ${name}`, explained.verdict.supported === true && JSON.stringify(told) === JSON.stringify(drawn), `${reading(explained)} | told: ${told.join(", ")}`);
      chart.destroy();
    }

    // CD-166-4: under a pixel ratio of 0.5 the drawn call checks no title (ruling 499-4). The row above that names 0.45 passes with extra drawn warnings, so this
    // one reads the drawn call's own warnings: with the ruling undone, this title is told as not shown.
    {
      const chart = draw(bar1({ devicePixelRatio: 0.45, plugins: { title: { display: true, text: "Weekly sales" } } }));
      const said = ((explainChart(chart).verdict || {}).warnings || []).map((w) => w.kind);
      check("describeChart checks no title at a pixel ratio of 0.45 (CD-166-2, ruling 499-4)", !said.includes("title-not-seen"), said.join(" "));
      chart.destroy();
    }

    for (const [name, { set, config, because, size }] of Object.entries(PAGE_REFUSED)) {
      const [holder, key, value] = set();
      const before = holder[key];
      holder[key] = value;
      try {
        const chart = draw(config, size || {});
        const explained = explainChart(chart);
        check(rowName(name), readsAs(name, explained, because), reading(explained));
        chart.destroy();
      } finally {
        holder[key] = before;
      }
    }

    // Owner ruling 1, register 411: over half of a scatter's points in shared spots gives one sentence, and a spot is never a chain.
    {
      const diagonal = { type: "scatter", data: { datasets: [{ label: "S", data: Array.from({ length: 2000 }, (_, i) => ({ x: i / 1999, y: i / 1999 })), backgroundColor: "rgb(220, 0, 0)" }] } };
      const chart = draw(diagonal);
      const got = describeChart(chart);
      check("a diagonal of 2,000 close points is not one spot: no point is said to be within half a pixel of the first (CD-122a B1)", got.supported && !/within half a pixel of x 0, y 0/.test(got.detailed), show(got));
      chart.destroy();
      // Owner ruling 2, register 417 (CD-124a T6): the spots are listed when five or fewer share, the one sentence only above five and over half.
      const pile = { type: "scatter", data: { datasets: [{ label: "S", data: [...Array.from({ length: 30 }, () => ({ x: 1, y: 1 })), { x: 5, y: 5 }, { x: 9, y: 2 }], backgroundColor: "rgb(220, 0, 0)" }] } };
      const piled = draw(pile);
      const words = describeChart(piled);
      check("one spot holding over half the points is listed, not summed up: describe(config)'s words to the character (ruling 2, register 417)", same(describe(copy(pile)), words) && words.detailed.includes("Some points share a spot") && !words.detailed.includes("Many points"), show(words));
      piled.destroy();
      const sixSpots = { type: "scatter", data: { datasets: [{ label: "S", data: Array.from({ length: 36 }, (_, i) => ({ x: 1 + (i % 6), y: 1 + (i % 6) })), backgroundColor: "rgb(220, 0, 0)" }] } };
      const many = draw(sixSpots);
      const manyWords = describeChart(many);
      check("six shared spots holding over half the points give the one sentence (ruling 2, register 417)", manyWords.supported && manyWords.detailed.includes("Many points are drawn on top of each other.") && !manyWords.detailed.includes("Some points share a spot"), show(manyWords));
      many.destroy();
      // Two values the picture puts in one spot (within half a pixel) are shared by the drawing only: over half the points, five or fewer
      // spots. Since owner ruling 422.1 charts-points.js says its sentence only above five spots, so the words list the drawn spot and the
      // call describes (CD-128; it refused before, because the sentence could not be changed).
      const near = { type: "scatter", data: { datasets: [{ label: "S", data: [{ x: 1, y: 1 }, { x: 1.0001, y: 1 }, { x: 5, y: 5 }], backgroundColor: "rgb(220, 0, 0)" }] }, options: { scales: { x: { min: 0, max: 10 }, y: { min: 0, max: 10 } } } };
      const nearChart = draw(near);
      const nearExplained = explainChart(nearChart);
      const nearWords = nearExplained.verdict;
      check("two values drawn in one spot, over half the points, five or fewer spots: described, the drawn spot listed and not the sentence (ruling 422.1)", nearWords.supported && nearWords.detailed.includes("Some points share a spot") && !nearWords.detailed.includes("Many points"), `${show(nearWords)} | ${nearExplained.differences.join("; ")}`);
      nearChart.destroy();
    }

    // CD-123: a radar too small to draw places its points at infinity; the call must still answer, and refuse (a hang was found and fixed).
    {
      const chart = draw(radar(), { w: 40, h: 40 });
      const started = performance.now();
      const got = describeChart(chart);
      check("a 40 px radar is answered at once, and refused", !got.supported && performance.now() - started < 1000, show(got));
      chart.destroy();
    }

    // Owner ruling 4, register 413: a canvas the page shows at 15 px is read at the size it is shown (CD-122d D5).
    {
      const chart = draw(doughnut(), { w: 300, h: 300 });
      chart.canvas.style.width = "15px";
      chart.canvas.style.height = "15px";
      const explained = explainChart(chart);
      check(rowName("a doughnut shown at 15 px (CD-122d D5)", "a doughnut shown at 15 px is refused"), readsAs("a doughnut shown at 15 px (CD-122d D5)", explained, /radius under 10 px/), reading(explained));
      chart.destroy();
    }

    for (const [name, [config, change, because]] of Object.entries(CHANGED)) {
      const chart = draw(config, name.startsWith("a series removed") ? { w: 600, h: 600 } : {});
      check(`before the change it is described: ${name}`, describeChart(chart).supported, show(describeChart(chart)));
      change(chart);
      const explained = explainChart(chart);
      check(rowName(name), readsAs(name, explained, because), reading(explained));
      chart.destroy();
    }
    // chart.stop() part way through Chart.js's own animation (CD-120a A2, CD-120r DR2, CD-120p P2).
    {
      const chart = draw(SOUND["bar, plain"], { animation: "default" });
      await wait(150);
      chart.stop();
      const explained = explainChart(chart);
      check("an animation stopped part way is refused", explained.verdict.reason === "drawn-differs" && explained.differences.some((d) => /from where its value is|stopped part way/.test(d)), explained.differences.join("; "));
      chart.destroy();
    }
    // A page-wide default the words do not know (owner ruling 3, register 405): a reversed scatter axis.
    {
      const before = Chart.defaults.scales.linear.reverse;
      try {
        Chart.defaults.scales.linear.reverse = true;
        const chart = draw(scatter());
        check("a page-wide reversed axis on a scatter chart is refused", explainChart(chart).differences.some((d) => /reversed/.test(d)), explainChart(chart).differences.join("; "));
        chart.destroy();
      } finally {
        Chart.defaults.scales.linear.reverse = before;
      }
      check("the page default is restored: linear reverse", Chart.defaults.scales.linear.reverse === before, String(Chart.defaults.scales.linear.reverse));
    }

    for (const [name, { set, config, expected, warns }] of Object.entries(PAGE_DEFAULTS)) {
      const [holder, key, value] = set();
      const before = holder[key];
      const words = expected ? expected(copy(config)) : copy(config);
      try {
        holder[key] = value;
        const chart = draw(config);
        const got = describeChart(chart);
        if (!warns) check(`the drawn chart wins: ${name}`, same(describe(words), got), `${show(got)} against ${show(describe(words))}`);
        else check(`the drawn chart wins: ${name}`, got.supported === true && TIERS.every((t) => got.dataOnly[t] === describe(words)[t]) && JSON.stringify(got.warnings.map((w) => w.sentence)) === JSON.stringify(warns) && got.warnings.every((w) => w.kind === "title-not-seen"), `${show(got)} against the words with ${warns.join(" | ")}`);
        chart.destroy();
      } finally {
        holder[key] = before;
      }
      check(`the page default is restored: ${name}`, holder[key] === before, String(holder[key]));
    }

    // A series or a segment the page hides after drawing (a legend click) is not described as shown.
    {
      const chart = draw({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 3] }, { label: "B", data: [3, 2, 1] }] } });
      chart.hide(1);
      // Owner ruling 451.2 (CD-141): a series the page switched off is described with all its data, and the picture is said not to show it.
      const hiddenExplained = explainChart(chart);
      check("a series the page hides is described, with a series-switched-off warning that names it", hiddenExplained.verdict.supported === true && kindsOf(hiddenExplained).join() === "series-switched-off" && hiddenExplained.verdict.warnings[0].series === 1 && hiddenExplained.verdict.warnings[0].sentence === 'The picture does not show "B", because it is switched off.' && hiddenExplained.differences.some((d) => /hidden/.test(d)), reading(hiddenExplained));
      chart.destroy();
      const pie = draw(SOUND.pie);
      pie.toggleDataVisibility(0);
      pie.update("none");
      const pieExplained = explainChart(pie);
      // Owner ruling 451.2 (CD-141b): after chart.update() Chart.js draws a switched-off pie segment with no sweep, and the call reads no check
      // of its arc (itemSwitchedOff), so the only difference is "segment 0 is hidden" and the chart is described, with that warning.
      check("a pie segment the page hides is described, with an item-switched-off warning that names it", pieExplained.verdict.supported === true && kindsOf(pieExplained).join() === "item-switched-off" && pieExplained.verdict.warnings[0].item === 0 && pieExplained.differences.length === 1 && /segment 0 is hidden/.test(pieExplained.differences[0]) && !pieExplained.differences.some((d) => /another sweep/.test(d)), reading(pieExplained));
      pie.destroy();
    }

    // CD-126: the pixel check (owner rulings 418 and 420, register) and the model rules for the findings it does not close.
    {
      const whole = (chart) => chart.ctx.getImageData(0, 0, chart.canvas.width, chart.canvas.height).data;
      const equalBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
      const refusedBy = (name, config, because, size, prepare) => {
        const chart = draw(config, size || {});
        if (prepare) prepare(chart);
        const explained = explainChart(chart);
        check(rowName(name), readsAs(name, explained, because), reading(explained));
        chart.destroy();
      };
      // The canvas comes back exactly, whether the call describes the chart or refuses it (ruling 2, register 418).
      for (const [name, config] of Object.entries(SOUND)) {
        const chart = draw(config, name.startsWith("radar") ? { w: 600, h: 600 } : {});
        const before = whole(chart);
        const verdict = describeChart(chart);
        check(`the canvas is put back exactly after the call: ${name} (${verdict.supported ? "described" : "refused"})`, equalBytes(before, whole(chart)), "the pixels differ");
        chart.destroy();
      }
      const refusedChart = draw({ type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "North", data: [3, 5, 4], backgroundColor: "rgb(220, 0, 0)" }, { type: "line", label: "South", data: [2, 1, 3], borderColor: "rgb(0, 0, 220)", backgroundColor: "rgb(0, 0, 220)", showLine: false }] } });
      const refusedBefore = whole(refusedChart);
      // (Since CD-141 this chart, a line drawn only under opaque bars, is described with a warning; it was refused.)
      const warnedChart = describeChart(refusedChart);
      check("the canvas is put back exactly after a call that gives a warning", warnedChart.supported === true && (warnedChart.warnings || []).length > 0 && equalBytes(refusedBefore, whole(refusedChart)), `the pixels differ or the chart was not described with a warning | ${show(warnedChart)}`);
      refusedChart.destroy();
      // Ruling 2, register 418: paint Chart.js did not draw is refused, and the page's pixels come back exactly.
      {
        const chart = draw(SOUND["bar, plain"]);
        chart.ctx.fillStyle = "rgb(0, 0, 0)";
        chart.ctx.fillRect(0, 0, 300, 60);
        const before = whole(chart);
        const explained = explainChart(chart);
        check("a watermark the page painted on the canvas is described, with a page-paint warning", explained.verdict.supported === true && kindsOf(explained).join() === "page-paint" && explained.differences.some((d) => /paint Chart\.js did not draw/.test(d)), reading(explained));
        check("the watermark is still there afterwards, byte for byte", equalBytes(before, whole(chart)), "the pixels differ");
        chart.destroy();
      }
      // Chart.js's own first frame omits an axis border that later frames draw (CD-125m 5.1, mechanism measured in CD-126): sound, not page paint.
      {
        const config = scatter({}, { scales: { x: { min: 0, max: 4, grid: { z: 1, lineWidth: 10, color: "rgb(0, 0, 0)" } }, y: { min: 0, max: 4, grid: { z: 1, lineWidth: 10, color: "rgb(0, 0, 0)" } } } });
        config.data.datasets[0].data = [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }];
        const chart = draw(config);
        const explained = explainChart(chart);
        check("a chart with a grid layer over its axis border is not refused as page paint (Chart.js's first frame differs from its later ones)", !explained.differences.some((d) => /paint Chart\.js did not draw/.test(d)), `${show(explained.verdict)} | ${explained.differences.join("; ")}`);
        chart.destroy();
      }
      // A canvas whose pixels cannot be read (a tainted canvas throws SecurityError): refused before anything is drawn.
      {
        const chart = draw(SOUND["bar, plain"]);
        let draws = 0;
        const original = chart.draw.bind(chart);
        chart.draw = () => {
          draws += 1;
          return original();
        };
        chart.ctx.getImageData = () => {
          throw Object.assign(new Error("tainted"), { name: "SecurityError" });
        };
        const explained = explainChart(chart);
        delete chart.ctx.getImageData;
        check("a canvas that throws SecurityError on a read is described, with a picture-not-checked warning, and nothing drawn", explained.verdict.supported === true && kindsOf(explained).join() === "picture-not-checked" && explained.differences.some((d) => /tainted/.test(d)) && draws === 0, `${reading(explained)} | draws ${draws}`);
        chart.destroy();
      }
      // A page that loaded chartjs-drawn.js and not chartjs-drawn-pixels.js gets builder-error, not a misleading "reading failed".
      {
        const chart = draw(SOUND["bar, plain"]);
        const pixels = window.ChartDescribeChartJsDrawnPixels;
        window.ChartDescribeChartJsDrawnPixels = undefined;
        let verdict;
        try {
          verdict = describeChart(chart);
        } finally {
          window.ChartDescribeChartJsDrawnPixels = pixels;
        }
        check("a page without chartjs-drawn-pixels.js gets builder-error", verdict.supported === false && verdict.reason === "builder-error", show(verdict));
        chart.destroy();
      }
      // The model rules for the findings the pixels do not close (CD-124a, CD-124d).
      const red3 = ["#ff0000", "#ff0000", "#ff0000"];
      refusedBy("one fill, a border one step of one channel from it (CD-124d D7)", doughnut({ backgroundColor: red3, borderColor: "#fe0000", borderWidth: 2 }), /one colour with nothing between them/, { w: 300, h: 300 });
      refusedBy("one fill, a border on the first segment only (CD-124d D8, ruling 6 of register 417)", doughnut({ backgroundColor: red3, borderColor: "#ffffff", borderWidth: [2, 0, 0] }), /segments 1 and 2 of series 0 are one colour with nothing between them/, { w: 300, h: 300 });
      refusedBy("an active segment drawn in its neighbour's colour (CD-124d D9)", doughnut({ borderWidth: 0, hoverBackgroundColor: "#ff0000", hoverBorderWidth: 0 }), /one colour with nothing between them/, { w: 300, h: 300 }, (chart) => {
        chart.setActiveElements([{ datasetIndex: 0, index: 1 }]);
        chart.update("none");
      });
      {
        const control = draw(doughnut({ backgroundColor: red3, borderColor: "#ffffff", borderWidth: 2 }), { w: 300, h: 300 });
        check("control: one fill with a white border on every segment is described", describeChart(control).supported, show(describeChart(control)));
        control.destroy();
      }
      // CD-128 (owner ruling 425.4; seat decisions D12 and D13, register 423).
      refusedBy("one fill, a white border dashed [1, 19]: a dash never parts segments of one colour (CD-127d D11; ruling 430.4)", doughnut({ backgroundColor: red3, borderColor: "#ffffff", borderWidth: 2, borderDash: [1, 19] }), /one colour parted only by a dashed border/, { w: 300, h: 300 });
      refusedBy("one fill, a white border dashed [10, 10], half its length drawn: a dash never parts segments of one colour (ruling 430.4)", doughnut({ backgroundColor: red3, borderColor: "#ffffff", borderWidth: 2, borderDash: [10, 10] }), /one colour parted only by a dashed border/, { w: 300, h: 300 });
      refusedBy("one fill, a border in the colour of the segment drawn after it hides the earlier white one (CD-127d D12)", doughnut({ backgroundColor: ["#ff0000", "#ff0000", "#ffff00"], borderColor: ["#ffffff", "#ff0000", "#ffffff"], borderWidth: 2 }), /segments 0 and 1 of series 0 are one colour with nothing between them/, { w: 300, h: 300 });
      refusedBy("one fill, a 1 px border 51 from it is compared as drawn, at three quarters strength (CD-127d D13, CD-130d D16)", doughnut({ backgroundColor: red3, borderColor: "#ff3333", borderWidth: 1 }), /one colour with nothing between them/, { w: 300, h: 300 });
      for (const [name, ds] of [
        ["control: the first segment's own-colour border, the second's white (the later one stands out) is described", { backgroundColor: ["#ff0000", "#ff0000", "#ffff00"], borderColor: ["#ff0000", "#ffffff", "#ffffff"], borderWidth: 2 }],
        ["control: a 2 px border 51 from the fill is drawn at full strength and parts", { backgroundColor: red3, borderColor: "#ff3333", borderWidth: 2 }],
      ]) {
        const control = draw(doughnut(ds), { w: 300, h: 300 });
        const got = describeChart(control);
        check(name, got.supported, `${show(got)} | ${explainChart(control).differences.join("; ")}`);
        control.destroy();
      }
      // CD-128 seat decision R22 (register 423): a legend whose entries cannot be told apart gives a reader no key. A radar's words cannot leave
      // their legend sentence out, so it refuses; a bar or line chart's legend sentence only matters with one series, which has nothing to tell apart.
      {
        const twoRadar = (options, second = {}) => {
          const cfg = radar({}, options);
          Object.assign(cfg.data.datasets[1], second);
          return cfg;
        };
        const keyed = draw(twoRadar({}), { w: 600, h: 600 });
        check("control: a radar legend with a colour beside each name is described", describeChart(keyed).supported, show(describeChart(keyed)));
        keyed.destroy();
        for (const [name, cfg] of [
          ["a radar legend with boxes of no width gives no key: refused", twoRadar({ plugins: { legend: { labels: { boxWidth: 0 } } } })],
          ["a radar legend whose boxes are all one colour gives no key: refused", twoRadar({}, { borderColor: "rgb(255, 0, 0)", backgroundColor: "rgba(255, 0, 0, 0.1)" })],
        ]) {
          if (name.includes("one colour")) cfg.data.datasets[0].backgroundColor = "rgba(255, 0, 0, 0.1)";
          const chart = draw(cfg, { w: 600, h: 600 });
          const got = explainChart(chart);
          // Since CD-141 a legend that does not tell the series apart is a warning: the chart is described and the legend is said not to help.
          check(name.replace("gives no key: refused", "gives no key: described, with a legend-keys-alike warning"), got.verdict.supported === true && kindsOf(got).join() === "legend-keys-alike" && got.differences.some((d) => /entries cannot be told apart/.test(d)), reading(got));
          chart.destroy();
        }
        // CD-129 (ruling 427, item 3): each key is read from chart.legend.legendItems as Chart.js draws it: the fill, and the border only where
        // its lineWidth draws one. CD-127d's l-same-colour form (both borders red, the fills differ) has keys told apart by their fill, so no
      // legend-keys-alike; its two series draw identical red lines and points, so it is told that they are one colour (CD-166-3, ruling 500-2).
        const red = "rgb(255, 0, 0)";
        const sameBorder = twoRadar({}, { borderColor: red, pointBackgroundColor: red, pointBorderColor: red, backgroundColor: "rgba(0, 0, 0, 0)", fill: false });
        Object.assign(sameBorder.data.datasets[0], { backgroundColor: "rgba(255, 0, 0, 0.5)", fill: false });
        for (const [name, cfg, told] of [
          ["a radar legend whose boxes share a border and differ in fill is told apart; its identical lines are told as one colour (l-same-colour)", sameBorder, true],
          ["a radar legend whose borders differ but are drawn at width 0 gives no key: refused", twoRadar({}, { borderWidth: 0 }), false],
          ["control: one box with a border drawn and one without, the same fill, is told apart: described", twoRadar({}, { borderWidth: 0 }), true],
        ]) {
          if (name.includes("width 0 gives")) Object.assign(cfg.data.datasets[0], { borderWidth: 0 });
          if (name.startsWith("control: one box")) Object.assign(cfg.data.datasets[0], { borderWidth: 2 });
          const chart = draw(cfg, { w: 600, h: 600 });
          const got = explainChart(chart);
          const keys = (chart.legend.legendItems || []).map((item) => `${item.fillStyle}/${item.strokeStyle}/${item.lineWidth}`).join(" ; ");
          const expected = cfg === sameBorder ? "same-colour" : "";
          const pass = told ? got.verdict.supported === true && kindsOf(got).join() === expected : got.verdict.supported === true && kindsOf(got).join() === "legend-keys-alike" && got.differences.some((d) => /entries cannot be told apart/.test(d));
          check(told ? name : name.replace("gives no key: refused", "gives no key: described, with a legend-keys-alike warning"), pass, `${keys} | ${reading(got)}`);
          chart.destroy();
        }
      }
      // CD-128 seat decision V6 (register 424): the README's snippet as written describes, with the animation off and from onComplete.
      {
        const config = { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4] }] } };
        const off = new Chart(mount(600, 400), { ...copy(config), options: { ...(copy(config).options || {}), animation: false } });
        const offResult = describeChart(off);
        check("the README snippet with animation: false describes, and gives describe(config)'s words", offResult.supported && same(describe(copy(config)), offResult), show(offResult));
        off.destroy();
        let fromComplete = null;
        const kept = new Chart(mount(600, 400), { ...copy(config), options: { responsive: false, devicePixelRatio: 1, animation: { onComplete: () => { fromComplete = fromComplete || describeChart(kept); } } } });
        for (let waited = 0; waited < 4000 && fromComplete === null; waited += 50) await wait(50);
        check("the README snippet with the animation on and the call in onComplete describes", fromComplete !== null && fromComplete.supported && same(describe(copy(config)), fromComplete), show(fromComplete));
        kept.destroy();
      }
      // CD-128 seat decision V3 (register 424): a page's copy of the canvas taken in afterDraw is left holding a redraw after a call, and
      // one chart.draw() afterwards brings it back (what the README tells the page to do).
      {
        const config = { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [3, 5, 4] }, { label: "B", data: [2, 4, 5] }] }, options: { responsive: false, devicePixelRatio: 1, animation: false } };
        const mirror = document.createElement("canvas");
        const copyCanvas = (chart) => {
          mirror.width = chart.canvas.width;
          mirror.height = chart.canvas.height;
          mirror.getContext("2d").drawImage(chart.canvas, 0, 0);
        };
        const bytes = (canvas) => canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.join(",");
        const chart = new Chart(mount(600, 400), { ...copy(config), plugins: [{ id: "cd128Mirror", afterDraw: copyCanvas }] });
        const before = bytes(mirror) === bytes(chart.canvas);
        describeChart(chart);
        const after = bytes(mirror) === bytes(chart.canvas);
        chart.draw();
        const redrawn = bytes(mirror) === bytes(chart.canvas);
        check("a page's copy taken in afterDraw matches before a call, is left holding a redraw after it, and matches again after chart.draw()", before && !after && redrawn, `before ${before}, after the call ${after}, after chart.draw() ${redrawn}`);
        chart.destroy();
      }
      // CD-128 seat decision V4 (register 424): a call made while another is redrawing the same chart is refused, with its own reason.
      {
        let inner = null;
        let calls = 0;
        const plugin = {
          id: "cd128Reenter",
          afterDraw(chart) {
            calls += 1;
            if (calls > 50) return; // the test's own cap, in case the flag fails
            const verdict = describeChart(chart);
            if (inner === null) inner = verdict;
          },
        };
        const chart = new Chart(mount(300, 300), { ...doughnut(), plugins: [plugin], options: { responsive: false, devicePixelRatio: 1, animation: false } });
        calls = 0;
        inner = null;
        const outer = describeChart(chart);
        check("a call made from a draw hook, while another call redraws the chart, is refused with its own reason, and the first call goes on", inner !== null && inner.reason === "already-checking" && calls <= 12, `${show(inner)} calls ${calls} | ${show(outer)}`);
        chart.destroy();
      }
      refusedBy("a canvas drawn 300 by 300 and shown 300 by 15 (CD-124d D10, ruling 5 of register 417)", doughnut(), /radius under 10 px/, { w: 300, h: 300 }, (chart) => {
        chart.canvas.style.width = "300px";
        chart.canvas.style.height = "15px";
      });
      refusedBy("a bar chart drawn 600 by 400 and shown 600 by 6 (CD-124a T8)", SOUND["bar, plain"], /plot is under 10 px/, {}, (chart) => {
        chart.canvas.style.width = "600px";
        chart.canvas.style.height = "6px";
      });
      refusedBy("two category names that differ only by letter case (CD-124a T9)", { type: "bar", data: { labels: ["Mon", "mon", "Wed"], datasets: [{ label: "Sales", data: [3, 5, 4] }] } }, /category 1 is named so like 0/);
      refusedBy("a series named 1 and another named \"1\" (CD-124a T9)", { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: 1, data: [3, 5, 4] }, { label: "1", data: [2, 4, 6] }] } }, /series 1 is named so like 0/);
      {
        const names = radar({ min: 0, max: 100 });
        names.data.labels = ["Speed", "speed", "Power", "Range", "Armour", "Cost", "Weight"];
        refusedBy("two radar axis names that differ only by letter case (CD-124d R18)", names, /axis 1 is named so like 0/, { w: 600, h: 600 });
      }
      // CD-166 (ruling 498-1; CD-165 T11): the drawn call no longer checks describe(config)'s fixed size limits, so a chart over one is described and told NO `oversized`
      // sentence (the fixed check said "the picture gives so much room to X that it may cover part of the chart" of plain charts). `noFixedLimit` reads the verdict and the differences.
      const noFixedLimit = (name, config, size) => {
        const chart = draw(config, size || {});
        const explained = explainChart(chart);
        check(`describeChart tells no oversized warning and finds no fixed limit (CD-166, ruling 498-1): ${name}`, explained.verdict.supported === true && !kindsOf(explained).includes("oversized") && !explained.differences.some((d) => /over the .*limit/.test(d)), reading(explained));
        chart.destroy();
      };
      noFixedLimit("an axis border 400 wide (CD-124a T5)", { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4] }] }, options: { scales: { y: { border: { width: 400, z: 1 } } } } });
      // CD-166 (ruling 498-1; CD-165 T4): the drawn call no longer needs a title's LAYOUT BOX on the canvas, and no longer holds an axis title's line to a half-pixel
      // test: a padding of -3 moves the text by 3 pixels and the title is whole, so the call says nothing (the pixel check counts how much of it shows).
      const noTitleWarning = (name, config) => {
        const chart = draw(config, {});
        const explained = explainChart(chart);
        check(`describeChart tells no title-not-seen where the title is whole (CD-166, ruling 498-1): ${name}`, explained.verdict.supported === true && !kindsOf(explained).includes("title-not-seen"), reading(explained));
        chart.destroy();
      };
      noTitleWarning("a chart title with a padding of -3", bar1({ plugins: { title: { display: true, text: "Weekly sales", padding: -3 } } }));
      noTitleWarning("a y-axis title with a padding of -3", bar1({ scales: { y: { title: { display: true, text: "Units sold", padding: -3 } } } }));
      noTitleWarning("a chart title under a layout padding of -3", bar1({ layout: { padding: -3 }, plugins: { title: { display: true, text: "Weekly sales" } } }));
      // Resolved values over the limits describe(config) sets (CD-124a T7): a page-wide arc offset, and a displayed subtitle's size and padding.
      for (const [name, holder, key, value] of [
        ["a page-wide pie offset of 300 (CD-124a T7)", Chart.defaults.datasets.pie, "offset", 300],
        ["a page-wide pie offset of 21, the limit and one (CD-124a T7)", Chart.defaults.datasets.pie, "offset", 21],
      ]) {
        const before = holder[key];
        holder[key] = value;
        try {
          noFixedLimit(name, SOUND.pie);
        } finally {
          holder[key] = before;
        }
      }
      {
        const subtitle = Chart.defaults.plugins.subtitle;
        const before = { display: subtitle.display, size: subtitle.font.size };
        subtitle.display = true;
        subtitle.font.size = 200;
        try {
          noFixedLimit("a page-wide subtitle of 200 px (CD-124a T7)", SOUND["bar, plain"]);
        } finally {
          subtitle.display = before.display;
          subtitle.font.size = before.size;
        }
        check("the page default is restored: subtitle", subtitle.display === before.display && subtitle.font.size === before.size, `${subtitle.display} ${subtitle.font.size}`);
      }
      {
        const radarGrid = Chart.defaults.scales.radialLinear.grid;
        const before = radarGrid.z;
        radarGrid.z = 1;
        try {
          const chart = draw(radar({ min: 0, max: 100 }), { w: 600, h: 600 });
          check("a page-wide radar grid over the series is described: the series still shows (CD-122d R6, accepted by ruling 2, register 420)", same(describe(copy(radar({ min: 0, max: 100 }))), describeChart(chart)), show(describeChart(chart)));
          chart.destroy();
        } finally {
          radarGrid.z = before;
        }
      }
    }

    // CD-131 (owner ruling 430 and register 429's seat decisions). Configs after CD-130a's and CD-130d's finding rows.
    {
      const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"];
      const WIGGLE = [0, 3, -2, 4, -3, 2, 0];
      const [RED, BLUE, GREEN] = ["rgb(220, 0, 0)", "rgb(0, 0, 220)", "rgb(0, 150, 0)"];
      const verdictIs = (name, chart, wanted, because) => {
        const explained = explainChart(chart);
        // A control that is "described" is described with no warning; a row that is "refused" reads as its WARNED entry, or as a refusal.
        // CD-164-2 (register 494): a chart of one colour is described with a same-colour warning and no other, so that is not a warning "a control" objects to.
        const ok = wanted === "described" ? explained.verdict.supported === true && kindsOf(explained).every((kind) => kind === "same-colour") : readsAs(name, explained, because);
        check(wanted === "described" ? name : WARNED[name] === undefined ? name : `${name} (now described, with ${WARNED[name] === "none" ? "no warning" : `a ${WARNED[name]} warning`})`, ok, reading(explained));
        return explained;
      };
      const sameAsConfig = (name, config, size) => {
        const chart = draw(config, size || {});
        const [got, expected] = [describeChart(chart), describe(copy(config))];
        check(name, same(got, expected), `${show(got)} | expected ${show(expected)}`);
        chart.destroy();
      };
      // A page without chartjs-drawn-keys.js gets builder-error.
      {
        const chart = draw(doughnut(), { w: 300, h: 300 });
        const keys = window.ChartDescribeChartJsDrawnKeys;
        window.ChartDescribeChartJsDrawnKeys = undefined;
        let verdict;
        try {
          verdict = describeChart(chart);
        } finally {
          window.ChartDescribeChartJsDrawnKeys = keys;
        }
        check("a page without chartjs-drawn-keys.js gets builder-error", verdict.supported === false && verdict.reason === "builder-error", show(verdict));
        chart.destroy();
      }
      // W1, T1: a title anywhere but the canvas's top-left corner keeps its words.
      const titled = { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4] }, { label: "Costs", data: [2, 4, 3] }] }, options: { plugins: { title: { display: true, text: "Sales by day" } }, layout: { padding: 10 } } };
      sameAsConfig("a bar chart's title under layout padding 10 is kept: describe(config)'s words (CD-130a W1)", titled);
      sameAsConfig("a doughnut's title at the bottom is kept: describe(config)'s words (CD-130d T1)", doughnut({}, { plugins: { title: { display: true, text: "Hours by activity", position: "bottom" } } }), { w: 600, h: 600 });
      // 430.1: three filled lines at 70, 80 and 90 of 100, each line in plain view over the fills, are described.
      const areas = { type: "line", data: { labels: MONTHS.slice(), datasets: [0, 1, 2].map((k) => ({ label: `Series ${k + 1}`, data: WIGGLE.map((w) => 90 - 10 * k + w), borderColor: [RED, BLUE, GREEN][k], backgroundColor: ["rgba(220, 0, 0, 0.5)", "rgba(0, 0, 220, 0.5)", "rgba(0, 150, 0, 0.5)"][k], borderWidth: 3, fill: true })) }, options: { scales: { y: { min: 0, max: 100 } } } };
      sameAsConfig("three filled lines at 70 to 90 of 100 are held to their lines and described (ruling 430.1)", areas);
      // 430.2: a 2 px line under a 20 px line dashed [40, 1] shows specks only: refused under 10%.
      {
        const big = { type: "line", data: { labels: MONTHS.slice(), datasets: [{ label: "Big", data: MONTHS.map(() => 60), borderColor: RED, borderWidth: 20, borderDash: [40, 1], pointRadius: 0 }, { label: "Small", data: MONTHS.map(() => 60), borderColor: BLUE, borderWidth: 2, pointRadius: 0 }] }, options: { scales: { y: { min: 0, max: 100 } } } };
        const chart = draw(big);
        verdictIs("a line seen only in the slits of a dashed line over it is refused under 10% (ruling 430.2, CD-130d R24)", chart, "refused", /series 1 cannot be seen: no one of its marks keeps 25% of the pixels/);
        chart.destroy();
      }
      // 430.3: a line half a pixel below another is a sliver of it; four pixels below, it is seen.
      for (const [px, wanted] of [[0.5, "refused"], [4, "described"]]) {
        const pair = (offset) => ({ type: "line", data: { labels: MONTHS.slice(), datasets: [{ label: "North", data: WIGGLE.map((w) => 50 + 3 * w), borderColor: RED, backgroundColor: RED, pointRadius: 0 }, { label: "South", data: WIGGLE.map((w) => 50 + 3 * w - offset), borderColor: BLUE, backgroundColor: BLUE, pointRadius: 0 }] }, options: { scales: { y: { min: 0, max: 100 } } } });
        const probe = draw(pair(0));
        const units = 1 / Math.abs(probe.scales.y.getPixelForValue(1) - probe.scales.y.getPixelForValue(0));
        probe.destroy();
        const chart = draw(pair(px * units));
        verdictIs(`${wanted === "refused" ? "" : "control: "}a line ${px} px below another in another colour is ${wanted} (ruling 430.3, CD-130a S1)`, chart, wanted, /cannot be seen apart from series 0/);
        chart.destroy();
      }
      {
        const pair = { type: "line", data: { labels: MONTHS.slice(), datasets: [{ label: "North", data: WIGGLE.map((w) => 50 + 3 * w), borderColor: RED, backgroundColor: RED, pointRadius: 0 }, { label: "South", data: WIGGLE.map((w) => 50 + 3 * w), borderColor: BLUE, backgroundColor: BLUE, pointRadius: 0 }] }, options: { scales: { y: { min: 0, max: 100 } } } };
        const chart = draw(pair);
        verdictIs("two lines in two colours at exactly equal values: the second is a sliver of the first (ruling 430.3, register 429)", chart, "refused", /series 1 cannot be seen: no one of its marks keeps 25% of the pixels/);
        chart.destroy();
      }
      // P1: a faint line nobody can see stays refused when the page lays a faint black wash over the canvas.
      {
        const faint = { type: "line", data: { labels: MONTHS.slice(), datasets: [{ label: "Sales", data: WIGGLE.map((w) => 50 + 3 * w), borderColor: "rgba(100, 100, 100, 0.3)", backgroundColor: "rgba(100, 100, 100, 0.3)", pointRadius: 0, borderWidth: 3 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 100 } } } };
        const chart = draw(faint);
        chart.ctx.save();
        chart.ctx.setTransform(1, 0, 0, 1, 0, 0);
        chart.ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
        chart.ctx.fillRect(0, 0, chart.canvas.width, chart.canvas.height);
        chart.ctx.restore();
        verdictIs("a faint line under a faint wash the page paints is still not seen (CD-130a P1)", chart, "refused", /series 0 cannot be seen/);
        chart.destroy();
      }
      // 430.5: a scatter whose x-axis title is drawn and under half seen is refused, not described as having no title.
      {
        const row = [];
        for (let x = 0; x <= 10; x += 0.25) row.push({ x: Math.round(x * 100) / 100, y: 0 });
        const covered = scatter({ label: "Kids", data: [...row, { x: 5, y: 10 }], backgroundColor: RED, borderColor: RED, pointRadius: 20 }, { plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "Age in years" }, ticks: { display: false } }, y: {} } });
        const chart = draw(covered);
        verdictIs("a scatter x-axis title drawn and under half seen is refused (ruling 430.5, CD-130a X1)", chart, "refused", /x-axis title is drawn, and under half of it can be seen/);
        chart.destroy();
      }
      // D15: a later border in the fill's colour 0.2 px narrower hides the earlier white one; 0.5 px narrower leaves a strip that shows.
      for (const [late, wanted] of [[1.8, "refused"], [1.5, "described"]]) {
        const chart = draw(doughnut({ backgroundColor: ["#ff0000", "#ff0000", "#ffff00"], borderColor: ["#ffffff", "#ff0000", "#ffffff"], borderWidth: [2, late, 2] }, { plugins: { legend: { display: false } } }), { w: 600, h: 600 });
        verdictIs(`${wanted === "refused" ? "" : "control: "}a later red border ${late} px wide over an earlier white one 2 px wide: ${wanted} (CD-130d D15)`, chart, wanted, /segments 0 and 1 of series 0 are one colour/);
        chart.destroy();
      }
      // D16: a 1 px border is counted at 0.75 of its colour: 64 from the fill is 48 as drawn (refused), 68 is 51 (described).
      for (const [tint, wanted] of [[64, "refused"], [68, "described"]]) {
        const chart = draw(doughnut({ backgroundColor: ["#ff0000", "#ff0000", "#ff0000"], borderColor: `rgb(255, ${tint}, ${tint})`, borderWidth: 1 }, { plugins: { legend: { display: false } } }), { w: 600, h: 600 });
        verdictIs(`${wanted === "refused" ? "" : "control: "}a 1 px border ${tint} from a red fill: ${wanted} (CD-130d D16)`, chart, wanted, /one colour with nothing between them/);
        chart.destroy();
      }
      // R26: two grey crosses in a radar's legend draw no fill, so their red and blue fills tell nobody anything.
      for (const [grey, wanted] of [[true, "refused"], [false, "described"]]) {
        const crossLine = (label, data, colour) => ({ label, data, borderColor: colour, backgroundColor: colour, pointBackgroundColor: colour, pointBorderColor: grey ? "rgb(102, 102, 102)" : colour, fill: false, pointStyle: "cross", pointBorderWidth: 2, pointRadius: 5 });
        const crosses = { type: "radar", data: { labels: LABELS7.slice(), datasets: [crossLine("Big", [65, 59, 90, 81, 56, 55, 40], "rgb(255, 0, 0)"), crossLine("Small", [28, 48, 40, 19, 96, 27, 100], "rgb(0, 0, 255)")] }, options: { scales: { r: { min: 0, max: 100 } }, plugins: { legend: { labels: { usePointStyle: true } } } } };
        const chart = draw(crosses, { w: 600, h: 600 });
        verdictIs(`${grey ? "" : "control: "}a radar legend of two ${grey ? "grey crosses gives no key: refused" : "crosses in red and blue is described"} (CD-130d R26)`, chart, wanted, /entries cannot be told apart/);
        chart.destroy();
      }
      // R27: a radar axis name whose top half is under a ring number's white backdrop keeps over half its pixels and under half its height.
      {
        const single = radar({ pointLabels: { padding: -58 }, ticks: { backdropColor: "#ffffff", backdropPadding: 6 } });
        single.data.datasets.length = 1;
        const chart = draw(single, { w: 600, h: 600 });
        verdictIs("a radar axis name with its top half covered is not seen (CD-130d R27)", chart, "refused", /the name of axis \d+ cannot be seen/);
        chart.destroy();
      }

      // CD-134 (owner rulings 433 and 435, register 432's seat decisions). Configs after CD-132's rows (cases132.js). One rule each, with a
      // control beside it.
      const Y100 = { y: { min: 0, max: 100 } };
      const lines = (offset, colour, top = {}, under = {}, options = {}) => ({ type: "line", data: { labels: MONTHS.slice(), datasets: [{ label: "North", data: WIGGLE.map((w) => 50 + 3 * w), borderColor: RED, backgroundColor: RED, pointRadius: 0, ...top }, { label: "South", data: WIGGLE.map((w) => 50 + 3 * w - offset), borderColor: colour, backgroundColor: colour, pointRadius: 0, ...under }] }, options: { scales: Y100, ...options } });
      // Layout pixels per data unit on this chart, so an offset can be given in pixels.
      const probe = draw(lines(0, BLUE));
      const units = 1 / Math.abs(probe.scales.y.getPixelForValue(1) - probe.scales.y.getPixelForValue(0));
      probe.destroy();
      // 433.4: one tip of a blue line 12 above an opaque red fill shows a mark at 2 of its 7 values (CD-132 G1); wholly above it, at all 7.
      for (const [above, wanted] of [[false, "refused"], [true, "described"]]) {
        const back = WIGGLE.map((w, i) => (above ? 70 + w : i === 3 ? 76 : 40 + w));
        const tip = { type: "line", data: { labels: MONTHS.slice(), datasets: [{ label: "Front", data: WIGGLE.map((w) => 60 + w), borderColor: RED, backgroundColor: RED, fill: true, pointRadius: 0 }, { label: "Back", data: back, borderColor: BLUE, backgroundColor: BLUE, pointRadius: 0 }] }, options: { scales: Y100 } };
        const chart = draw(tip);
        verdictIs(`${above ? "control: a line wholly above an opaque fill is described" : "a line of which one tip shows above an opaque fill is refused: a mark at under half its values"} (ruling 433.4, CD-132 G1)`, chart, wanted, /series 1 cannot be seen: a mark of it shows at \d+ of its \d+ values, under half/);
        chart.destroy();
      }
      // CD-166-2 (seat ruling 499-1): a filled area is a mark. Under a same-colour fill that covers 52% of it, the 48% left clear shows the series; under
      // one that covers 84%, the 16% left is under a quarter. CD-166-3 (ruling 500-1): that 16% is a band a reader sees, so nothing is told of it.
      for (const [under, clear] of [[26, 48], [42, 16]]) {
        const flat = (v) => Array.from({ length: 12 }, () => v);
        const area = (label, v, border) => ({ label, data: flat(v), borderColor: border, backgroundColor: "rgba(0, 0, 255, 0.4)", borderWidth: 2, pointRadius: 0, fill: "origin" });
        const top = { label: "Top", data: flat(50), borderColor: RED, borderWidth: 5, pointRadius: 0 };
        const chart = draw({ type: "line", data: { labels: Array.from({ length: 12 }, (_, i) => `P${i + 1}`), datasets: [top, area("Cover", under, "rgb(0, 140, 0)"), area("Back", 50, BLUE)] }, options: { scales: { y: { min: 0, max: 100 } } } });
        verdictIs(`a filled area ${clear}% clear of a fill of its own colour is seen, and nothing is told (CD-166-3, ruling 500-1)`, chart, "described", /series 2 cannot be seen/);
        chart.destroy();
      }
      // 433.5: a line behind full-width bars at 0.5 is seen through them. Control: behind opaque bars 0.9 of each category wide it shows only
      // in the gaps, half a category from every value. CD-166-3 (ruling 500-1): the line shows in those gaps past a hairline, so nothing is told of
      // it. (Opaque full-width bars are refused by describe(config).)
      for (const [fill, part, wanted] of [["rgba(220, 0, 0, 0.5)", 1, "described"], ["rgb(220, 0, 0)", 0.9, "described"]]) {
        const bars = { type: "bar", data: { labels: Array.from({ length: 12 }, (_, i) => `m${i + 1}`), datasets: [{ label: "Bars", data: Array.from({ length: 12 }, (_, i) => 50 + ((i * 7) % 20)), backgroundColor: fill, categoryPercentage: part, barPercentage: 1 }, { type: "line", label: "Line", data: Array.from({ length: 12 }, (_, i) => 30 + (i % 3)), borderColor: BLUE, backgroundColor: BLUE, pointRadius: 0 }] }, options: { scales: Y100 } };
        const chart = draw(bars);
        verdictIs(`${part === 1 ? "a line behind see-through bars, well inside them, is seen through them: described" : "a line seen in the gaps between opaque bars is seen: nothing is told"} (rulings 433.5, 500-1)`, chart, wanted, /series 1 cannot be seen/);
        chart.destroy();
      }
      // Seat decision 8: at a device pixel ratio of 1.25 the reach is 2 backing pixels (1.25 rounded up), so a blue line 1 px under a red
      // one is still a sliver of it (ruling 433.1); 4 px under, it is seen.
      for (const [px, wanted] of [[1, "refused"], [4, "described"]]) {
        const chart = draw(lines(px * units, BLUE, {}, {}, { devicePixelRatio: 1.25 }));
        verdictIs(`${wanted === "refused" ? "" : "control: "}at a device pixel ratio of 1.25 a line ${px} px below another in another colour is ${wanted} (ruling 433.1, seat decision 8)`, chart, wanted, /cannot be seen apart from series 0/);
        chart.destroy();
      }
      // 433.2: two red 3 px lines 3.2 px apart draw one band; a 3 px line 12 px under a 9 px one is clear of it.
      for (const [px, width, wanted] of [[3.2, 3, "refused"], [12, 9, "described"]]) {
        const chart = draw(lines(px * units, RED, { borderWidth: width }, { borderWidth: 3 }));
        verdictIs(`${wanted === "refused" ? "" : "control: "}a red line ${px} px under a red line ${width} px wide is ${wanted} (ruling 433.2, CD-132 G3)`, chart, wanted, /drawn in its colour/);
        chart.destroy();
      }
      // G4: two radar legend keys drawn as one green picture cannot be told apart; red and blue circles can.
      for (const picture of [true, false]) {
        const tile = document.createElement("canvas");
        tile.width = 12;
        tile.height = 12;
        tile.getContext("2d").fillStyle = "rgb(0, 140, 0)";
        tile.getContext("2d").fillRect(0, 0, 12, 12);
        const two = { type: "radar", data: { labels: LABELS7.slice(), datasets: [{ label: "Big", data: Array(7).fill(80), fill: false, borderColor: RED, backgroundColor: RED, pointStyle: "circle" }, { label: "Small", data: Array(7).fill(50), fill: false, borderColor: BLUE, backgroundColor: BLUE, pointStyle: "circle" }] }, options: { scales: { r: { min: 0, max: 100 } }, plugins: { legend: { labels: { usePointStyle: true } } } } };
        const chart = draw(two, { w: 600, h: 600 });
        // draw() copies its config, and the copy makes a canvas a plain object: the picture is set on the drawn chart, then it is updated.
        if (picture) {
          for (const dataset of chart.data.datasets) dataset.pointStyle = tile;
          chart.update();
        }
        verdictIs(`${picture ? "a radar legend of two keys drawn as one picture gives no key: refused" : "control: a radar legend of red and blue circles is described"} (seat decision G4, CD-132 G4)`, chart, picture ? "refused" : "described", /entries cannot be told apart/);
        chart.destroy();
      }
      // G5: borderWidth [1, 0, 1] in a tint 68 from a red fill: the first border has no later border over it, so only its own half shows,
      // at 34 of 255 (refused); in white it stands out (described).
      for (const [tint, wanted] of [[68, "refused"], [255, "described"]]) {
        const chart = draw(doughnut({ backgroundColor: ["#ff0000", "#ff0000", "#ff0000"], borderColor: `rgb(255, ${tint}, ${tint})`, borderWidth: [1, 0, 1] }, { plugins: { legend: { display: false } } }), { w: 600, h: 600 });
        verdictIs(`${wanted === "refused" ? "" : "control: "}borders [1, 0, 1] ${tint} from a red fill: ${wanted} (seat decision G5, CD-132 G5)`, chart, wanted, /one colour with nothing between them/);
        chart.destroy();
      }

      // CD-135 (owner ruling 437.2): the tip rule reaches a point as Chart.js draws it, radius plus half its border. Seven red rings drawn by
      // a 40 px border round a radius of 3 (CD-122d r2's a-point-border-40-clear-fill) lie 17 to 23 px from their values: described. Controls:
      // a border of 1 (described, as before), and the same rings under an opaque series drawn over them all (refused).
      const CLEAR = "rgba(0, 0, 0, 0)";
      const rings = (border, value = 60, extra = {}) => ({ label: "Dots", data: Array(7).fill(value), showLine: false, pointRadius: 3, pointBorderWidth: border, borderColor: RED, pointBorderColor: RED, pointBackgroundColor: CLEAR, backgroundColor: CLEAR, ...extra });
      const marks = { label: "Marks", data: Array(7).fill(62), showLine: false, pointRadius: 3, borderColor: BLUE, pointBorderColor: BLUE, pointBackgroundColor: BLUE, backgroundColor: CLEAR };
      const R100 = { scales: { r: { min: 0, max: 100 } } };
      for (const [border, wanted] of [[40, "described"], [1, "described"]]) {
        const chart = draw({ type: "radar", data: { labels: LABELS7.slice(), datasets: [rings(border), marks] }, options: R100 }, { w: 600, h: 600 });
        verdictIs(`${border === 40 ? "" : "control: "}radar points of radius 3 with a ${border} px border, clear inside, are ${wanted}: the reach is the point as drawn (ruling 437.2)`, chart, wanted, /series 0 cannot be seen/);
        chart.destroy();
      }
      {
        // The cover is dataset 0, so Chart.js draws it last, over the rings: an opaque green point of radius 20 with a 10 px border (out to
        // 25 px) on each ring's value. (A fill over the rings would be refused by describe(config) itself, not by the drawn call.)
        const cover = { label: "Cover", data: Array(7).fill(60), showLine: false, pointRadius: 20, pointBorderWidth: 10, borderColor: GREEN, pointBorderColor: GREEN, pointBackgroundColor: GREEN, backgroundColor: CLEAR };
        const chart = draw({ type: "radar", data: { labels: LABELS7.slice(), datasets: [cover, rings(40)] }, options: R100 }, { w: 600, h: 600 });
        verdictIs("control: the same rings under an opaque series drawn over every one are refused (ruling 437.2)", chart, "refused", /series 1 cannot be seen/);
        chart.destroy();
      }
      // 437.2 leaves thin lines as they are: a 1 px blue line with no points at 0.2 and at 0.25 opacity under a red one stays refused at
      // ratio 1 (CD-127a's z-thin-faint-line rows).
      for (const alpha of [0.2, 0.25]) {
        const chart = draw({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "North", data: [5, 6, 7], borderColor: RED, backgroundColor: RED }, { label: "South", data: [1, 2, 3], borderColor: `rgba(0, 0, 220, ${alpha})`, backgroundColor: BLUE, borderWidth: 1, pointRadius: 0 }] } });
        verdictIs(`a 1 px line with no points at ${alpha} opacity stays refused at ratio 1 (ruling 437.2 leaves thin lines as they are)`, chart, "refused", /series 1 cannot be seen/);
        chart.destroy();
      }

      // CD-136 (owner ruling 439.1): a shown pixel counts as a mark only for the value whose place is nearest it. CD-120r's f-ticks-big: values
      // 19 to 100 on a 0 to 5,000 scale, so both series lie within about 5 px of the centre and the blue one shows only as two slivers on the
      // red dot's edge. Those slivers lie within reach of four crowded values but nearest one or two: refused, at ratios 1 and 2 (where
      // CD-135's draft described it).
      for (const ratio of [1, 2]) {
        const ticks = { type: "radar", data: { labels: LABELS7.slice(), datasets: [{ label: "My First Dataset", data: [65, 59, 90, 81, 56, 55, 40], borderColor: RED, pointBackgroundColor: RED, pointBorderColor: RED, backgroundColor: CLEAR }, { label: "My Second Dataset", data: [28, 48, 40, 19, 96, 27, 100], borderColor: BLUE, pointBackgroundColor: BLUE, pointBorderColor: BLUE, backgroundColor: CLEAR }] }, options: { devicePixelRatio: ratio, scales: { r: { min: 0, max: 5000 } } } };
        const chart = draw(ticks, { w: 600, h: 600 });
        verdictIs(`a radar whose series is crushed into slivers by the centre is refused at ratio ${ratio}: a pixel is a mark for the nearest value only (ruling 439.1)`, chart, "refused", /series 1 cannot be seen: a mark of it shows at \d+ of its 7 values, under half/);
        chart.destroy();
      }
      // The tie: values Chart.js draws at one spot share what is drawn there. A radar whose red series has five (and three) values of 0, all
      // at the centre, beside a blue series clearly apart: described.
      for (const zeros of [5, 3]) {
        const red = zeros === 5 ? [0, 0, 0, 0, 0, 60, 80] : [0, 0, 0, 50, 70, 60, 40];
        const tie = { type: "radar", data: { labels: LABELS7.slice(), datasets: [{ label: "Red", data: red, borderColor: RED, pointBackgroundColor: RED, pointBorderColor: RED, backgroundColor: CLEAR }, { label: "Blue", data: [70, 50, 60, 40, 55, 65, 45], borderColor: BLUE, pointBackgroundColor: BLUE, pointBorderColor: BLUE, backgroundColor: CLEAR }] }, options: R100 };
        const chart = draw(tie, { w: 600, h: 600 });
        verdictIs(`control: a radar series with ${zeros} values of 0 at the centre is described: values drawn at one spot share it (ruling 439.1's tie)`, chart, "described", /series 0 cannot be seen/);
        chart.destroy();
      }
    }

    // CD-146 (rulings 459.1 and 459.2, K2): a filled series whose line is hidden and whose area shows; a dot the plot's edge cuts; a scatter held to the half rule.
    {
      const RED146 = "rgb(255, 0, 0)";
      const BLUE146 = "rgb(0, 0, 255)";
      const MONTHS146 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"];
      const WIGGLE146 = [0, 3, -2, 4, -3, 2, 0];
      const warnedWith = (name, config, wantedKinds, size) => {
        const chart = draw(config, size || {});
        const explained = explainChart(chart);
        check(name, explained.verdict.supported === true && JSON.stringify(kindsOf(explained)) === JSON.stringify(wantedKinds), reading(explained));
        const sentences = ((explained.verdict && explained.verdict.warnings) || []).map((w) => w.sentence);
        chart.destroy();
        return sentences;
      };
      // K1: the same values under a 12 px red line, the blue line 2 px wide with a plain fill: the line is hidden and the area shows.
      const fillOnly = {
        type: "line",
        data: {
          labels: MONTHS146.slice(),
          datasets: [
            { label: "North", data: WIGGLE146.map((w) => 50 + w), borderColor: RED146, backgroundColor: RED146, borderWidth: 12, pointRadius: 0 },
            { label: "South", data: WIGGLE146.map((w) => 50 + w), borderColor: BLUE146, backgroundColor: "rgba(0, 0, 220, 0.4)", borderWidth: 2, pointRadius: 0, fill: true },
          ],
        },
        options: { scales: { y: { min: 0, max: 100 } } },
      };
      const said = warnedWith("a filled series whose line lies under a wider one and whose fill is plain: described, with no warning (series-fill-only is removed; ruling 459.1, CD-145 K1)", fillOnly, []);
      // CD-155-2 (owner ruling 472): the thin line shows only as a fringe along the edge of the 12 px line drawn over it, under the seen floor of pixels clear of that edge, so the picture hides it; "only part" is for a line with that many clear pixels showing.
      check("series-fill-only is not said where the pixels of the line clear of the edge of the series over it are under the seen floor: no sentence at all (ruling 459.1; owner rulings 469 and 472; the kind is removed)", said.length === 0, said.join(" | "));
      // CD-155-2 (N3 and N5): what parts two neighbouring segments of one colour. A sliver the picture does not show still draws its own border,
      // and a spacing or an offset leaves a gap between the segments.
      const RED155 = "rgb(255, 0, 0)";
      const BLUE155 = "rgb(0, 0, 255)";
      const BLACK155 = "rgb(0, 0, 0)";
      const pieOf155 = (labels, data, colours, more, type) => ({ type: type || "pie", data: { labels, datasets: [{ label: "Share", data, backgroundColor: colours, borderWidth: 0, ...more }] } });
      const four155 = (more, type) => pieOf155(["Red", "Sliver", "Rose", "Blue"], [30, 0.25, 30, 39.75], [RED155, RED155, RED155, BLUE155], more, type);
      const SQUARE155 = { w: 600, h: 600 };
      const reds155 = (more, type) => pieOf155(["Red", "Rose", "Blue"], [30, 30, 40], [RED155, RED155, BLUE155], more, type);
      // CD-164-2 (register 494, ruling 494-4): the three reds are one colour group, told once from the fills by describe(config), whatever parts them in the picture; the sliver is told by the picture.
      warnedWith("a sliver the picture does not show, with a border in its own colour: the sliver is told of, and the three reds as one colour group (CD-153, M2; CD-164-2)", four155({ borderWidth: [0, 4, 0, 0], borderColor: RED155 }), ["same-colour", "segment-not-seen"], SQUARE155);
      {
        // CD-168 (T12): Boys is red behind the red Girls bars and is not seen, so the "same colour" sentence would name a series the picture does not show.
        const red = "rgb(220, 0, 0)";
        const behind = { type: "bar", data: { labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], datasets: [{ label: "Girls", data: [12, 19, 7, 15, 10], backgroundColor: red, grouped: false, barPercentage: 0.9 }, { label: "Boys", data: [6, 9, 3, 7, 5], backgroundColor: red, grouped: false, barPercentage: 0.5 }] } };
        const chart = draw(behind);
        const said = ((explainChart(chart).verdict || {}).warnings || []).map((w) => w.sentence);
        check("a red series behind a red one is told as behind it, and not also as one colour with it (CD-168, T12)", said.some((s) => s.includes("behind")) && !said.some((s) => s.includes("same colour")), said.join(" | "));
        chart.destroy();
      }
      {
        // CD-168: one row for each rule the drawn call has to keep quiet by.
        const red = "rgb(220, 0, 0)";
        const teal = "rgb(0, 120, 120)";
        const orange = "rgb(220, 110, 0)";
        const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
        const dots = [[1, 12], [2, 15], [3, 14], [4, 19], [5, 22]].map(([x, y]) => ({ x, y }));
        warnedWith("a line of best fit with no points on a scatter chart is not warned (CD-168)", { type: "scatter", data: { datasets: [{ label: "Plants", data: dots, backgroundColor: teal }, { label: "Best fit", data: [{ x: 1, y: 11 }, { x: 5, y: 23 }], borderColor: orange, showLine: true, pointRadius: 0 }] } }, []);
        warnedWith("a bar series that is all zeros is not warned (CD-168)", { type: "bar", data: { labels: days.slice(), datasets: [{ label: "Present", data: [12, 19, 7, 15, 10], backgroundColor: teal }, { label: "Absent", data: [0, 0, 0, 0, 0], backgroundColor: orange }] } }, []);
        const area = (label, data, fill) => ({ label, data, borderColor: "#666", borderWidth: 2, backgroundColor: fill });
        warnedWith("two faint fills of different colours tell the legend keys apart (CD-168)", { type: "radar", data: { labels: ["a", "b", "c", "d", "e"], datasets: [area("One", [8, 7, 9, 6, 8], "rgba(220, 0, 0, 0.15)"), area("Two", [5, 6, 4, 9, 3], "rgba(0, 0, 220, 0.15)")] } }, [], { w: 420, h: 420 });
        warnedWith("a pale series that can still be seen is not warned (CD-168)", { type: "scatter", data: { datasets: [{ label: "One", data: dots, backgroundColor: teal }, { label: "Two", data: dots.map((p) => ({ x: p.x + 0.5, y: p.y })), backgroundColor: "rgba(220, 0, 0, 0.1)", borderColor: "rgba(220, 0, 0, 0.1)" }] } }, []);
      }
      warnedWith("a sliver the picture does not show but whose black border stands out between two reds: the sliver is told of, and the three reds as one colour group (CD-155-2, N3; CD-164-2)", four155({ borderWidth: [0, 4, 0, 0], borderColor: BLACK155 }), ["same-colour", "segment-not-seen"], SQUARE155);
      warnedWith("the same on a doughnut (CD-155-2, N3; CD-164-2)", four155({ borderWidth: [0, 4, 0, 0], borderColor: BLACK155 }, "doughnut"), ["same-colour", "segment-not-seen"], SQUARE155);
      warnedWith("two reds with a spacing of 10 between them are told as one colour, once (CD-155-2, N5; CD-164-2)", reds155({ spacing: 10 }, "doughnut"), ["same-colour"], SQUARE155);
      warnedWith("two reds with the second pushed out by an offset of 20 are told as one colour, once (CD-155-2, N5; CD-164-2)", reds155({ offset: [0, 20, 0] }), ["same-colour"], SQUARE155);
      warnedWith("control: two reds with no border, no spacing and no offset are told as one colour, once (CD-155-2, N5; CD-164-2)", reds155({}), ["same-colour"], SQUARE155);
      // K2: one value in each series puts each dot on a corner of the plot, which cuts it: no warning at a device pixel ratio of 1 or of 1.5.
      const corner = (ratio) => ({
        type: "line",
        data: {
          labels: ["Jan"],
          datasets: [
            { label: "Sales", data: [10], borderColor: RED146, backgroundColor: "rgba(0, 0, 0, 0)", pointBackgroundColor: RED146, pointBorderColor: RED146 },
            { label: "Costs", data: [30], borderColor: BLUE146, backgroundColor: "rgba(0, 0, 0, 0)", pointBackgroundColor: BLUE146, pointBorderColor: BLUE146 },
          ],
        },
        options: { devicePixelRatio: ratio },
      });
      for (const ratio of [1, 1.5]) warnedWith(`a line chart with one value in each series, drawn at ratio ${ratio}: its dots lie on the plot's corners and it is described with no warning (K2)`, corner(ratio), []);
      // CD-147: a whole dot the plot's edge cuts keeps the one-pixel slack the dash cap has. One point in each of two scatter series, each with a
      // 12 px line, at ratio 1.25: Girls' dot is centred on the plot's right edge, reads 12 pixels alone and 11 on the chart against a reach of
      // 11.25, and is described with no warning.
      const wideDots = (ratio) => ({
        type: "scatter",
        data: {
          datasets: [
            { label: "Boys", data: [{ x: 1, y: 2 }], backgroundColor: RED146, borderColor: RED146, showLine: true, borderWidth: 12 },
            { label: "Girls", data: [{ x: 5, y: 6 }], backgroundColor: BLUE146, borderColor: BLUE146, showLine: true, borderWidth: 12 },
          ],
        },
        options: { devicePixelRatio: ratio },
      });
      warnedWith("a scatter chart with one point in each series, a 12 px line, drawn at ratio 1.25: its dots lie on the plot's edge and it is described with no warning (CD-147)", wideDots(1.25), []);
      // Ruling 459.2: a scatter series is warned when a mark of it shows at under half of its points (4 of 10 clear: warned; 5 of 10: not).
      const GRID146 = Array.from({ length: 10 }, (_, i) => ({ x: 1 + (i % 5) * 2, y: 2 + Math.floor(i / 5) * 4 }));
      const scatterUnder = (clear) => ({
        type: "scatter",
        data: {
          datasets: [
            { label: "Big", data: GRID146.slice(clear).map((p) => ({ x: p.x + 0.05, y: p.y })), backgroundColor: RED146, borderColor: RED146, pointRadius: 12 },
            { label: "Small", data: GRID146, backgroundColor: BLUE146, borderColor: BLUE146, pointRadius: 3 },
          ],
        },
        options: { scales: { x: { min: 0, max: 10 }, y: { min: 0, max: 8 } } },
      });
      warnedWith("a scatter series with 4 of its 10 points clear is not warned either (ruling 459.2; series-few-points is removed)", scatterUnder(4), []);
      warnedWith("a scatter series with 5 of its 10 points clear is not warned (ruling 459.2: half is enough)", scatterUnder(5), []);
    }

    // Not laid out yet, and not a chart (CD-117v section 5).
    {
      const host = document.getElementById("host");
      host.innerHTML = "";
      const box = document.createElement("div");
      box.style.cssText = "display:none;width:300px;height:300px";
      const canvas = document.createElement("canvas");
      box.appendChild(canvas);
      host.appendChild(box);
      const hidden = new Chart(canvas, { ...doughnut(), options: { animation: false } });
      check("a chart in a hidden container is not drawn", describeChart(hidden).reason === "not-drawn", show(describeChart(hidden)));
      box.style.display = "block";
      await wait(400);
      check("the same chart shown again is described", describeChart(hidden).supported, show(describeChart(hidden)));
      hidden.destroy();
      const detached = new Chart(document.createElement("canvas"), { ...doughnut(), options: { animation: false } });
      check("a chart on a canvas not in the page is not drawn", describeChart(detached).reason === "not-drawn", show(describeChart(detached)));
      detached.destroy();
      const zero = draw(doughnut(), { w: 0, h: 0 });
      check("a chart on a canvas of size 0 is not drawn", describeChart(zero).reason === "not-drawn", show(describeChart(zero)));
      zero.destroy();
      for (const input of [undefined, null, {}, document.createElement("canvas")]) check(`not a chart: ${Object.prototype.toString.call(input)}`, describeChart(input).reason === "not-a-chart", show(describeChart(input)));
    }
    // a gradient or a pattern is never, on its own, a reason to say a series does not show. A covered one is still told.
    {
      const gradient = (stops) => (context) => {
        const { ctx, chartArea } = context.chart;
        if (!chartArea) return undefined;
        const g = ctx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
        stops.forEach((colour, i) => g.addColorStop(i / (stops.length - 1), colour));
        return g;
      };
      const rainbow = gradient(["#36a2eb", "#ffcd56", "#ff6384"]);
      const one = (type, dataset) => ({ type, data: { labels: ["Mon", "Tue", "Wed"], datasets: [{ label: "Sales", data: [3, 5, 4], ...dataset }] } });
      const silent = (name, config) => {
        const chart = draw(config);
        const got = describeChart(chart);
        check(`described with no warning: ${name}`, got.supported === true && !(got.warnings || []).length, show(got));
        chart.destroy();
      };
      silent("a line in a gradient with no dots", one("line", { borderColor: rainbow, pointRadius: 0 }));
      silent("bars filled with a gradient", one("bar", { backgroundColor: rainbow }));
      silent("a filled area in a gradient", one("line", { fill: true, backgroundColor: rainbow, borderColor: rainbow }));
      silent("a line in a pale gradient with no dots", one("line", { borderColor: gradient(["rgba(54,162,235,0.2)", "rgba(255,99,132,0.2)"]), pointRadius: 0 }));
      const covered = draw({ type: "line", data: { labels: ["Mon", "Tue", "Wed"], datasets: [{ label: "Front", data: [3, 5, 4], borderColor: "#111111", borderWidth: 4 }, { label: "Back", data: [3, 5, 4], borderColor: rainbow }] } });
      const got = describeChart(covered);
      check("a gradient line under a wider solid one is still told", (got.warnings || []).some((w) => w.kind === "series-not-seen"), show(got));
      covered.destroy();
    }
    // A legend label function, or a tick function on the category axis: described where the chart drawn is the chart with no function, and
    // told or refused where it is not.
    {
      const ownOf = (type) => Chart.overrides[type]?.plugins?.legend?.labels?.generateLabels || Chart.defaults.plugins.legend.labels.generateLabels;
      const pie = (type) => type === "pie" || type === "doughnut";
      const chartOf = (type, count) => {
        if (pie(type)) return doughnut({}, {}, type);
        const series = [{ label: "North", data: [10, 30, 20], backgroundColor: "#005c84", borderColor: "#005c84" }, { label: "South", data: [25, 15, 35], backgroundColor: "#c83c28", borderColor: "#c83c28" }];
        return { type, data: { labels: DAYS.slice(), datasets: series.slice(0, count) }, options: {} };
      };
      const labelled = (config, generateLabels) => ({ ...config, options: { ...config.options, plugins: { legend: { labels: { generateLabels } } } } });
      const changed = (type, change) => (chart) => change(ownOf(type)(chart));
      const answer = (config) => {
        const chart = draw(config);
        const got = describeChart(chart);
        chart.destroy();
        return got;
      };
      const words = (got) => JSON.stringify([got.supported, got.reason, got.short, got.detailed, (got.warnings || []).map((w) => w.sentence)]);
      for (const type of ["bar", "line", "radar", "pie", "doughnut"]) {
        for (const count of pie(type) ? [1] : [1, 2]) {
          const of = `${type}, ${count} series`;
          const plain = answer(chartOf(type, count));
          for (const [name, fn] of [["Chart.js's own function", ownOf(type)], ["its entries in another order", changed(type, (items) => items.slice().reverse())]]) {
            const got = answer(labelled(chartOf(type, count), fn));
            check(`a legend function, the words of no function: ${name}, ${of}`, got.supported === true && words(got) === words(plain), `${show(got)} against ${show(plain)}`);
          }
          const uncoloured = answer(labelled(chartOf(type, count), changed(type, (items) => items.map(({ fontColor, ...item }) => item))));
          check(`a legend function with no text colour stays refused: ${of}`, uncoloured.reason === "invalid-config", show(uncoloured));
          const twice = answer(labelled(chartOf(type, count), changed(type, (items) => [...items, { ...items[0] }])));
          check(`a legend function that lists an entry twice stays refused: ${of}`, twice.reason === "invalid-config", show(twice));
        }
        const count = pie(type) ? 1 : 2;
        for (const [name, change] of [
          ["renamed", (items) => items.map((item, i) => (i === 0 ? { ...item, text: "Apples" } : item))],
          ["one entry dropped", (items) => items.slice(0, -1)],
          ["every entry dropped", () => []],
          ["one named twice and another missing", (items) => items.map((item, i) => (i === 1 ? { ...items[0] } : item))],
        ]) {
          const got = answer(labelled(chartOf(type, count), changed(type, change)));
          check(`a legend function that changes the legend is refused: ${name}, ${type}`, got.reason === "drawn-differs", show(got));
        }
      }
      for (const type of ["bar", "line"]) {
        const ticked = (callback) => ({ ...chartOf(type, 2), options: { scales: { x: { ticks: { callback } } } } });
        const plain = answer(chartOf(type, 2));
        const named = answer(ticked(function (value) { return this.getLabelForValue(value); }));
        check(`a category tick function returning the names: ${type}`, named.supported === true && words(named) === words(plain), `${show(named)} against ${show(plain)}`);
        const numbered = answer(ticked((value) => value));
        check(`a category tick function returning the index is refused: ${type}`, numbered.reason === "drawn-differs", show(numbered));
      }
    }
    // Stacked bars of several series are described from the drawing as from the config; one drawn another way than its config says is refused.
    {
      const stackedOn = (x, y) => ({ x: { stacked: x }, y: { stacked: y } });
      const rows = [["North", [10, 20, 30], "#005c84"], ["South", [5, 15, 25], "#c65300"], ["East", [8, 4, 6], "#1e823c"]];
      const stacked = (count, options = {}) => ({ type: "bar", data: { labels: ["Jan", "Feb", "Mar"], datasets: rows.slice(0, count).map(([label, data, colour]) => ({ label, data: data.slice(), backgroundColor: colour })) }, options: { scales: stackedOn(true, true), ...options } });
      const sound = {
        "two series": stacked(2),
        "three series": stacked(3),
        "horizontal bars": stacked(2, { indexAxis: "y" }),
        "a reversed value axis": stacked(2, { scales: { x: { stacked: true }, y: { stacked: true, reverse: true } } }),
        "a value axis set to start at zero": stacked(2, { scales: { x: { stacked: true }, y: { stacked: true, min: 0 } } }),
        "an order set on the datasets": (() => { const c = stacked(2); c.data.datasets[0].order = 2; c.data.datasets[1].order = 1; return c; })(),
        "one series stacked": stacked(1),
      };
      for (const [name, config] of Object.entries(sound)) {
        const expected = describe(copy(config));
        const drawnChart = draw(config);
        const got = describeChart(drawnChart);
        check(`stacked bars described from the drawing as from the config: ${name}`, expected.supported && got.supported === true && !got.warnings.length && same(got, expected) && got.detailed.includes("The bars are stacked") === !name.startsWith("one"), `${show(got)} | ${explainChart(drawnChart).differences.join("; ")}`);
        drawnChart.destroy();
      }
      // An axis that starts above 0 draws the first part of each bar short, so it is refused from the drawing too.
      for (const [name, value] of [["a min above 0", { min: 2 }], ["beginAtZero turned off", { beginAtZero: false }]]) {
        const drawnChart = draw(stacked(2, { scales: { x: { stacked: true }, y: { stacked: true, ...value } } }));
        const got = describeChart(drawnChart);
        check(`stacked bars on an axis starting above zero are refused: ${name}`, got.supported === false && got.reason === "stacked", show(got));
        drawnChart.destroy();
      }
      // What Chart.js draws differs from what the config, read now, says: each is refused.
      const refused = (name, before, change, plugins) => {
        const config = before;
        if (plugins) config.plugins = plugins;
        const drawnChart = draw(config);
        if (change) change(drawnChart);
        const explained = explainChart(drawnChart);
        check(`a stacked chart drawn another way is refused: ${name}`, explained.verdict.reason === "drawn-differs", reading(explained));
        drawnChart.destroy();
      };
      refused("the config says stacked and it is drawn unstacked", stacked(2, { scales: stackedOn(false, false) }), (c) => { c.config.options.scales.x.stacked = true; c.config.options.scales.y.stacked = true; });
      refused("the config says stacked and only the values are stacked", stacked(2, { scales: stackedOn(false, true) }), (c) => { c.config.options.scales.x.stacked = true; });
      refused("the config says unstacked and it is drawn stacked", stacked(2), (c) => { c.config.options.scales.x.stacked = false; c.config.options.scales.y.stacked = false; });
      refused("the last series is flattened by a plugin", stacked(2), null, [{ id: "flatten", beforeDatasetsDraw: (c) => { for (const bar of c.getDatasetMeta(1).data) bar.y = bar.base; } }]);
      refused("the last series' values are changed after it is drawn", stacked(2), (c) => { c.data.datasets[1].data = [0, 0, 0]; });
      refused("a later series starts from zero", stacked(2), null, [{ id: "drop", beforeDatasetsDraw: (c) => { for (const bar of c.getDatasetMeta(1).data) bar.base = c.scales.y.getPixelForValue(0); } }]);

      // Stacked lines and areas, the same way.
      const piled = (count, { fill, y = {}, options = {} } = {}) => ({ type: "line", data: { labels: ["Jan", "Feb", "Mar"], datasets: rows.slice(0, count).map(([label, data, colour]) => ({ label, data: data.slice(), borderColor: colour, backgroundColor: colour, ...(fill === undefined ? {} : { fill }) })) }, options: { scales: { y: { stacked: true, ...y } }, ...options } });
      const soundLines = {
        "two lines": piled(2),
        "three lines": piled(3),
        "lines with no points": piled(2, { options: { elements: { point: { radius: 0 } } } }),
        "lines on a reversed value axis": piled(2, { y: { reverse: true } }),
        "lines on an axis starting above zero": piled(2, { y: { min: 8 } }),
        "solid areas": piled(2, { fill: true }),
        "see-through areas": (() => { const c = piled(3, { fill: true }); c.data.datasets.forEach((d) => (d.backgroundColor += "66")); return c; })(),
        "areas filled to the series below": (() => { const c = piled(3, { fill: "-1" }); c.data.datasets[0].fill = "origin"; return c; })(),
        "areas filled as a stack": piled(3, { fill: "stack" }),
        "areas with an order set": (() => { const c = piled(2, { fill: "origin" }); c.data.datasets[0].order = 2; c.data.datasets[1].order = 1; return c; })(),
        "areas on an axis starting above zero": piled(2, { fill: "start", y: { beginAtZero: false } }),
      };
      for (const [name, config] of Object.entries(soundLines)) {
        const expected = describe(copy(config));
        const drawnChart = draw(config);
        const got = describeChart(drawnChart);
        const word = name.includes("areas") ? "The areas are stacked" : "The lines are stacked";
        check(`stacked lines described from the drawing as from the config: ${name}`, expected.supported && got.supported === true && !got.warnings.length && same(got, expected) && got.detailed.includes(word), `${show(got)} | ${explainChart(drawnChart).differences.join("; ")}`);
        drawnChart.destroy();
      }
      refused("stacked lines said and drawn unstacked", piled(2, { y: { stacked: false } }), (c) => { c.config.options.scales.y.stacked = true; });
      refused("unstacked lines said and drawn stacked", piled(2), (c) => { c.config.options.scales.y.stacked = false; });
      refused("the last line's points are moved by a plugin", piled(2), null, [{ id: "move", beforeDatasetsDraw: (c) => { for (const point of c.getDatasetMeta(1).data) point.y += 20; } }]);
      refused("the last line's values are changed after it is drawn", piled(2), (c) => { c.data.datasets[1].data = [1, 1, 1]; });
      refused("areas said and none drawn", piled(2), (c) => { c.config.data.datasets.forEach((d) => (d.fill = true)); });
    }

    // A `line` series on a scatter chart, the usual way to draw a best-fit line: described where it draws as a scatter series with a line.
    {
      const dots = () => ({ label: "Students", data: [{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 5 }, { x: 4, y: 9 }], backgroundColor: "rgb(200, 0, 0)", borderColor: "rgb(200, 0, 0)" });
      const fit = (extra = {}) => ({ type: "line", label: "Best fit", data: [{ x: 1, y: 2 }, { x: 4, y: 8 }], backgroundColor: "rgb(0, 0, 200)", borderColor: "rgb(0, 0, 200)", ...extra });
      const mixed = (datasets, options) => ({ type: "scatter", data: { datasets }, ...(options === undefined ? {} : { options }) });
      const titled = { scales: { x: { title: { display: true, text: "Hours" } }, y: { title: { display: true, text: "Marks" } } } };
      const soundMixed = {
        "a best-fit line": mixed([dots(), fit()]),
        "with no points on the line": mixed([dots(), fit({ pointRadius: 0 })]),
        "dashed, with titled axes": mixed([dots(), fit({ borderDash: [6, 4] })], titled),
        "listed first, the x scale set": mixed([fit(), dots()], { scales: { x: { type: "linear" } } }),
      };
      for (const [name, config] of Object.entries(soundMixed)) {
        const expected = describe(copy(config));
        const drawnChart = draw(config);
        const got = describeChart(drawnChart);
        check(`a line series on a scatter chart described from the drawing as from the config: ${name}`, expected.supported && got.supported === true && !got.warnings.length && same(got, expected) && got.detailed.includes("has its points joined by a line"), `${show(got)} | ${explainChart(drawnChart).differences.join("; ")}`);
        drawnChart.destroy();
      }
      const refusedMixed = (name, config, reason) => {
        const drawnChart = draw(config);
        const got = describeChart(drawnChart);
        check(`a line series on a scatter chart refused from the drawing: ${name}`, got.supported === false && got.reason === reason, show(got));
        drawnChart.destroy();
      };
      refusedMixed("its line is off", mixed([dots(), fit({ showLine: false })]), "unsupported-series-type");
      refusedMixed("a setting for line series only", mixed([dots(), fit()], { datasets: { line: { tension: 0.4 } } }), "unsupported-series-type");
      // With no x scale set, Chart.js makes the x axis a category axis for a line listed first.
      refusedMixed("listed first with no x scale", mixed([fit(), dots()]), "drawn-differs");
      refusedMixed("its points moved by a plugin", { ...mixed([dots(), fit()]), plugins: [{ id: "move", beforeDatasetsDraw: (c) => { for (const point of c.getDatasetMeta(1).data) point.y += 25; } }] }, "drawn-differs");
    }

    // A colour string the shared reader does not know, and a title given by a function.
    {
      const red = "rgb(200, 0, 0)";
      const series = (label, data, colour, extra = {}) => ({ label, data, borderColor: colour, backgroundColor: colour, ...extra });
      const two = (type, colour, extra = {}) => ({ type, data: { labels: ["Jan", "Feb", "Mar"], datasets: [series("North", [2, 9, 4], colour, { ...(type === "line" ? { pointRadius: 0 } : {}), ...extra }), series("South", [7, 3, 8], red, type === "line" ? { pointRadius: 0 } : {})] } });
      const read = (config, plugins) => { const chart = draw(plugins ? { ...config, plugins } : config); const got = describeChart(chart); chart.destroy(); return got; };

      for (const [name, type, colour] of [
        ["an oklch line", "line", "oklch(0.55 0.15 250)"],
        ["a color-mix line", "line", "color-mix(in srgb, blue 70%, black)"],
        ["a currentColor line", "line", "currentColor"],
        ["an oklch bar chart", "bar", "oklch(0.55 0.15 250)"],
        ["a line in an invented colour name", "line", "notacolour"],
        ["a bar chart in an invented colour name", "bar", "notacolour"],
      ]) {
        const got = read(two(type, colour));
        check(`a drawn series is not said to be hidden for its colour's spelling: ${name}`, got.supported && !got.warnings.length && same(got, read(two(type, "rgb(31, 119, 180)"))), show(got));
      }

      const clear = [{ id: "clear", beforeDatasetDraw: (c, args) => { if (args.index === 0) c.ctx.strokeStyle = "rgba(0, 0, 0, 0)"; } }];
      for (const [name, config, plugins] of [
        ["a see-through oklch line", two("line", "oklch(0.55 0.15 250 / 0)")],
        ["a see-through oklch bar chart", two("bar", "oklch(0.55 0.15 250 / 0)")],
        ["a transparent line", two("line", "transparent")],
        ["a hidden series in an invented colour name", two("line", "notacolour", { hidden: true })],
        ["an invented colour name after a see-through stroke", two("line", "notacolour"), clear],
      ]) {
        const got = read(config, plugins);
        check(`a series that does not show is still said not to: ${name}`, got.supported && got.warnings.some((w) => w.sentence.startsWith('The picture does not show "North"')), JSON.stringify(got.warnings || got));
      }

      const titled = (text, more = {}) => ({ type: "bar", data: { labels: ["Mon", "Tue"], datasets: [series("Sales", [3, 5], red)] }, options: { plugins: { title: { display: true, text, ...more } } } });
      for (const [name, text, string] of [
        ["a fixed string", () => "Sales by day", "Sales by day"],
        ["a string built from the data", (ctx) => `Sales of ${ctx.chart.data.datasets[0].data.length} days`, "Sales of 2 days"],
      ]) {
        const got = read(titled(text));
        check(`a title given by a function is read as drawn: ${name}`, same(got, read(titled(string))) && got.short.includes(string) && !describe(titled(text)).supported, show(got));
      }
      for (const [name, text] of [["a list", () => ["Sales", "by day"]], ["a number", () => 2024], ["nothing", () => undefined]]) {
        const got = read(titled(text));
        check(`a title function returning ${name} is still refused`, !got.supported && got.reason === "invalid-config", show(got));
      }
    }
    // Titles drawn on several lines: the words join them, and the drawn title is compared joined too.
    {
      const titled = (type, text) => ({ type, data: { labels: ["A", "B", "C"], datasets: [{ label: "Visits", data: [5, 3, 9], backgroundColor: ["#005c84", "#c1d100", "#d5007f"] }] }, options: { plugins: { title: { display: true, text } } } });
      for (const type of ["bar", "pie", "doughnut"]) {
        for (const [name, text] of [["a list", ["Visits", "by month"]], ["a line break", "Visits\nby month"]]) {
          const twin = draw(titled(type, "Visits by month"));
          const lined = draw(titled(type, text));
          const got = describeChart(lined);
          check(`a ${type} title given as ${name} is described as the one-line title is`, got.supported === true && same(got, describeChart(twin)), `${show(got)} | ${explainChart(lined).differences.join("; ")}`);
          twin.destroy();
          lined.destroy();
        }
      }
      const altered = draw(titled("bar", ["Visits", "by month"]));
      altered.config.options.plugins.title.text = ["Visits", "by week"];
      const explained = explainChart(altered);
      check("a two-line title altered after drawing is refused", explained.verdict.reason === "drawn-differs", reading(explained));
      altered.destroy();
    }
    // A window on a number category scale: the chart says which categories the picture shows, unless it shows no series.
    {
      const line = (label, extra = {}) => ({ label, data: [10, 20, 30], borderColor: "#005c84", backgroundColor: "#005c84", ...extra });
      const windowed = (datasets) => ({ type: "line", data: { labels: ["2019", "2020", "2021"], datasets }, options: { scales: { x: { type: "linear", min: 2020 } } } });
      const two = [line("North"), line("South", { borderColor: "#c65300", backgroundColor: "#c65300" })];
      const says = (name, config, off, wanted) => {
        const chart = draw(config);
        off.forEach((index) => chart.hide(index));
        const got = describeChart(chart);
        const texts = got.supported ? [got.detailed, ...(got.dataOnly ? [got.dataOnly.detailed] : [])] : [];
        check(name, texts.length > 0 && texts.every((t) => t.includes("The picture shows only") === wanted), show(got));
        chart.destroy();
      };
      says("a window with every series showing is told", windowed(two), [], true);
      says("a window with one of two series switched off is told", windowed(two), [1], true);
      says("a window with both series switched off after drawing is not told", windowed(two), [0, 1], false);
      says("a window with its only series switched off after drawing is not told", windowed([line("North")]), [0], false);
      says("a window with every series hidden in the config is not told", windowed([line("North", { hidden: true })]), [], false);
    }
    // Bubble charts: read as the scatter chart of their points, with each bubble's size.
    {
      const bubble = (data, ds = {}, options = {}) => ({ type: "bubble", data: { datasets: [{ label: "S", data, backgroundColor: "#005c84", borderColor: "#005c84", ...ds }] }, options });
      const sized = [{ x: 1, y: 1, r: 4 }, { x: 2, y: 5, r: 8 }, { x: 3, y: 2, r: 12 }];
      for (const [name, config] of [["typed r", bubble(sized)], ["_rRaw", bubble(sized.map((p, i) => ({ ...p, _rRaw: i + 1 })))], ["with showLine", bubble(sized, { showLine: true })], ["with a radius setting", bubble(sized, { radius: 30, pointRadius: 30 })]]) {
        const twin = describe(copy(config));
        const chart = draw(config);
        const got = describeChart(chart);
        check(`a bubble chart drawn is described as its config is: ${name}`, got.supported === true && twin.supported === true && TIERS.every((tier) => got[tier] === twin[tier]) && got.warnings.length === 0, `${show(got)} | ${explainChart(chart).differences.join("; ")}`);
        chart.destroy();
      }
      const altered = draw(bubble(sized));
      altered.config.data.datasets[0].data[1].r = 20;
      const explained = explainChart(altered);
      check("a bubble's radius altered after drawing is refused", explained.verdict.reason === "drawn-differs", reading(explained));
      altered.destroy();
      // Six spots of two bubbles each: over half the bubbles share a spot, and there are more spots than are listed.
      const stacked = draw(bubble([1, 2, 3, 4, 5, 6].flatMap((n) => [{ x: n, y: n, r: 4 }, { x: n, y: n, r: 8 }])));
      const many = describeChart(stacked);
      check("many bubbles on top of each other are called bubbles", many.supported === true && many.detailed.includes("Many bubbles are drawn on top of each other."), show(many));
      stacked.destroy();
    }
    // Polar area charts: read as their config is, and refused when the picture no longer shows what the words name.
    {
      const polar = (options = {}) => ({ type: "polarArea", data: { labels: ["Red", "Blue", "Green"], datasets: [{ data: [10, 40, 25], backgroundColor: ["#b3261e", "#005c84", "#2e6b34"] }] }, options });
      for (const [name, config] of [["plain", polar()], ["with a title", polar({ plugins: { title: { display: true, text: "Sales" } } })], ["with no legend", polar({ plugins: { legend: { display: false } } })]]) {
        const twin = describe(copy(config));
        const chart = draw(config);
        const got = describeChart(chart);
        check(`a polar area chart drawn is described as its config is: ${name}`, got.supported === true && twin.supported === true && TIERS.every((tier) => got[tier] === twin[tier]) && got.warnings.length === 0, `${show(got)} | ${explainChart(chart).differences.join("; ")}`);
        chart.destroy();
      }
      const largestOff = draw(polar());
      largestOff.toggleDataVisibility(1);
      largestOff.update();
      const explained = explainChart(largestOff);
      check("a polar area chart with its largest segment switched off is refused", explained.verdict.reason === "drawn-differs", reading(explained));
      largestOff.destroy();
      const datasetOff = draw(polar());
      datasetOff.hide(0);
      const off = explainChart(datasetOff);
      check("a polar area chart with its dataset switched off is refused", off.verdict.reason === "hidden-series", reading(off));
      datasetOff.destroy();
    }
    // A window on the category axis: the drawn call describes what describe(config) does, with the names the picture shows.
    {
      const windowed = (type, x) => ({ type, data: { labels: ["Jan", "Feb", "Mar", "Apr", "May"], datasets: [{ label: "S", data: [10, 20, 30, 40, 50], backgroundColor: "#005c84", borderColor: "#005c84" }] }, options: { scales: { x } } });
      for (const type of ["line", "bar"]) {
        const chart = draw(windowed(type, { min: "Mar" }));
        const got = describeChart(chart);
        check(`a ${type} chart with a window over its names is described`, got.supported === true && got.detailed.includes("The picture shows only"), `${show(got)} | ${explainChart(chart).differences.join("; ")}`);
        chart.destroy();
      }
      const unpadded = draw(windowed("bar", { min: "Mar", offset: false }));
      const refusedToo = explainChart(unpadded);
      check("bars with a window and no padding are refused as their config is", refusedToo.verdict.reason === "invalid-config", reading(refusedToo));
      unpadded.destroy();
    }
    // With the window told in words, a mark of a name left out lies outside the plot and is not also told as cut off.
    {
      const chartOf = (type, x, y = {}) => ({ type, data: { labels: ["2019", "2020", "2021", "2022", "2023"], datasets: [{ label: "S", data: [10, 20, 30, 40, 50], backgroundColor: "#005c84", borderColor: "#005c84" }] }, options: { scales: { x, y } } });
      const cut = "The picture cuts off part of \"S\" at the edge of the plot.";
      const toldCut = (got) => got.warnings.some((w) => w.sentence === cut);
      const rows = [
        ["a windowed line", chartOf("line", { min: "2021" })],
        ["windowed bars", chartOf("bar", { min: "2020", max: "2022" })],
        ["a line with a window on a number scale", chartOf("line", { type: "linear", min: 2021 })],
      ];
      for (const [name, config] of rows) {
        const chart = draw(config);
        const got = describeChart(chart);
        check(`${name} is not warned about the marks of names left out`, got.supported === true && got.detailed.includes("The picture shows only") && !toldCut(got), show(got));
        chart.destroy();
      }
      const bars = draw(chartOf("bar", { type: "linear", min: 2021 }));
      const unsaid = describeChart(bars);
      check("a chart whose words name no window keeps the warning on marks outside the plot", unsaid.supported === true && !unsaid.detailed.includes("The picture shows only") && toldCut(unsaid), show(unsaid));
      bars.destroy();
      // Drawn with a value axis end that leaves one shown value outside the plot, then the end taken off with no update. The value is
      // that of the first name shown in one chart and of the last in the other.
      for (const [name, x, end, value] of [["first", { min: "2021" }, "min", 35], ["last", { max: "2021" }, "max", 25]]) {
        const stale = draw(chartOf("line", x, { [end]: value }));
        delete stale.config.options.scales.y[end];
        const kept = describeChart(stale);
        check(`a windowed chart with the mark of the ${name} name shown outside the plot keeps the warning`, kept.supported === true && kept.detailed.includes("The picture shows only") && toldCut(kept), show(kept));
        stale.destroy();
      }
    }
    // Two value axes: each quoted axis title is checked as a single value axis's is, and named by its side, left first.
    {
      const LEFT = "Rainfall in millimetres each month";
      const RIGHT = "Sales in pounds sterling each month";
      const axis = (position, text, size, more = {}) => ({ position, title: { display: true, text, font: { size }, ...more } });
      const pair = (left, right) => ({ type: "line", data: { labels: ["Jan", "Feb", "Mar", "Apr", "May"], datasets: [{ label: "Rain", data: [12, 19, 3, 5, 2], borderColor: "#c00000", backgroundColor: "#c00000", yAxisID: "y" }, { label: "Sales", data: [200, 150, 320, 280, 400], borderColor: "#0000c0", backgroundColor: "#0000c0", yAxisID: "y1" }] }, options: { scales: { y: left, y1: right } } });
      const said = (side, text) => `The picture does not show the ${side}-hand axis title "${text}" clearly.`;
      const small = [axis("left", LEFT, 12), axis("right", RIGHT, 12)];
      const rows = [
        ["a large left-hand axis title is warned of", pair(axis("left", LEFT, 150), small[1]), [said("left", LEFT)]],
        ["a large right-hand axis title is warned of", pair(small[0], axis("right", RIGHT, 150)), [said("right", RIGHT)]],
        ["two large axis titles give both sentences, left first", pair(axis("left", LEFT, 150), axis("right", RIGHT, 150)), [said("left", LEFT), said("right", RIGHT)]],
        ["two readable axis titles give no warning", pair(...small), []],
        ["a right-hand title laid off the canvas by its padding is warned of", pair(small[0], axis("right", RIGHT, 12, { padding: { top: -6 } })), [said("right", RIGHT)]],
        ["a right-hand title only the picture shows to be off it is warned of", pair(small[0], axis("right", RIGHT, 12, { padding: { bottom: -900 } })), [said("right", RIGHT)]],
        ["a left title found by its size comes before a right title found by the picture", pair(axis("left", LEFT, 150), axis("right", RIGHT, 12, { padding: { bottom: -900 } })), [said("left", LEFT), said("right", RIGHT)]],
      ];
      for (const [name, config, want] of rows) {
        const chart = draw(config, { w: 800, h: 400 });
        const got = describeChart(chart);
        const sentences = got.supported ? (got.warnings || []).map((w) => w.sentence) : [got.reason];
        check(`two value axes: ${name}`, JSON.stringify(sentences) === JSON.stringify(want), `${sentences.join(" ")}`);
        chart.destroy();
      }
      // The left title is painted over, so only the picture check finds it; the right one is found by its size, which is asked first.
      const paintedOver = pair(small[0], axis("right", RIGHT, 150));
      paintedOver.plugins = [{ id: "cover", afterDraw: (c) => { c.ctx.save(); c.ctx.fillStyle = "#ffffff"; c.ctx.fillRect(0, 0, c.scales.y.right, c.height); c.ctx.restore(); } }];
      const covered = draw(paintedOver, { w: 800, h: 400 });
      const got = describeChart(covered);
      const titles = got.supported ? (got.warnings || []).map((w) => w.sentence).filter((s) => s.includes(" axis title ")) : [got.reason];
      check("two value axes: a left title painted over comes before a right title found by its size", JSON.stringify(titles) === JSON.stringify([said("left", LEFT), said("right", RIGHT)]), got.supported ? (got.warnings || []).map((w) => w.sentence).join(" ") : got.reason);
      covered.destroy();
    }
    // A negative padding can shrink an axis's box past its title while the text stays where Chart.js draws it: the title is looked for there.
    {
      // A line through the middle of the plot, so that a title drawn inside the plot is clear of the marks.
      const axisTitle = (axis, position, padding, title = {}, indexAxis = "x") => {
        const scales = { [indexAxis === "x" ? "y" : "x"]: { min: 0, max: 20 } };
        scales[axis] = { ...scales[axis], position, title: { display: true, text: "Units sold", padding, ...title } };
        return { type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [8, 9, 8], borderColor: rgb(200, 0, 0), backgroundColor: rgb(200, 0, 0) }] }, options: { indexAxis, scales } };
      };
      const lines = { text: ["Units sold", "in each week"], font: { size: 24 } };
      const toldTitle = (got) => (got.warnings || []).some((w) => w.kind === "title-not-seen");
      const rows = [
        ["a left y title with a bottom padding of -60", axisTitle("y", "left", { bottom: -60 })],
        ["a right y title with a bottom padding of -60", axisTitle("y", "right", { bottom: -60 })],
        ["a top x title with a bottom padding of -60", axisTitle("x", "top", { bottom: -60 })],
        ["a bottom x title with a top padding of -60", axisTitle("x", "bottom", { top: -60 })],
        ["a two-line left y title with a bottom padding of -90", axisTitle("y", "left", { bottom: -90 }, lines)],
        ["a two-line right y title with a bottom padding of -90", axisTitle("y", "right", { bottom: -90 }, lines)],
        ["a two-line top x title with a bottom padding of -90", axisTitle("x", "top", { bottom: -90 }, lines)],
        ["a two-line bottom x title with a top padding of -90", axisTitle("x", "bottom", { top: -90 }, lines)],
        ["a horizontal line chart's left title with a bottom padding of -60", axisTitle("y", "left", { bottom: -60 }, {}, "y")],
        ["a left y title with a padding of y -60 alone", axisTitle("y", "left", { y: -60 })],
        ["a bottom x title with a padding of y -60 alone", axisTitle("x", "bottom", { y: -60 })],
      ];
      for (const [name, config] of rows) {
        const chart = draw(config);
        const got = describeChart(chart);
        check(`describeChart tells no title-not-seen for ${name}, which the picture shows`, got.supported === true && !toldTitle(got), `${show(got)} | ${explainChart(chart).differences.join("; ")}`);
        chart.destroy();
      }
      // The same padding with the title painted over after it is drawn: it is still told.
      const paintOver = { id: "paintOver", afterDraw: (chart) => { const { ctx, scales } = chart; ctx.save(); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, scales.y.top, scales.y.left + 30, scales.y.height); ctx.restore(); } };
      const painted = draw({ ...axisTitle("y", "left", { bottom: -60 }), plugins: [paintOver] });
      const over = describeChart(painted);
      check("describeChart still tells title-not-seen for a left y title painted over", over.supported === true && toldTitle(over), `${show(over)} | ${explainChart(painted).differences.join("; ")}`);
      painted.destroy();
      // Bars drawn over a title that sits inside the plot: it is still told.
      const under = draw(bar1({ scales: { x: { position: "top", title: { display: true, text: "Units sold", padding: { bottom: -60 } } } } }));
      const barred = describeChart(under);
      check("describeChart still tells title-not-seen for a top x title under the bars", barred.supported === true && toldTitle(barred), `${show(barred)} | ${explainChart(under).differences.join("; ")}`);
      under.destroy();
    }
    // A warning about how a series is drawn is not given for a series that is switched off: each kind with both series on, then with one off.
    {
      const BLUE = "#005c84";
      const RED = "#c83c28";
      const GREEN = "#1e823c";
      const A = [40, 55, 70, 62, 48];
      const B = [20, 30, 25, 35, 28];
      const set = (label, data, colour, more = {}) => ({ label, data, backgroundColor: colour, borderColor: colour, ...more });
      const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
      const chartOf = (type, sets, options = {}) => ({ type, data: { labels: WEEK.slice(), datasets: sets }, options });
      const pair = (type, first = {}, second = {}, options = {}, colours = [BLUE, RED]) => chartOf(type, [set("Students", A, colours[0], first), set("Staff", B, colours[1], second)], options);
      const points = (values) => values.map((y, i) => ({ x: (i + 1) * 10, y }));
      const scatter = (second) => ({ type: "scatter", data: { datasets: [set("Students", points(A), BLUE), set("Staff", points(B), RED, second)] }, options: {} });
      const segments = [BLUE, RED, GREEN, "#963c96", "#e69600"];
      const ring = (type, extra, colours = segments) => ({ type, data: { labels: WEEK.slice(), datasets: [{ label: "Students", data: A, backgroundColor: colours, ...extra }] }, options: {} });
      const off = (name) => `The picture does not show ${name}, because it is switched off.`;
      const behind = 'The picture draws the bars of "Staff" behind the bars of "Students".';
      // [kind, config, the sentence with everything on, the series switched off, the sentences then]
      const rows = [
        ["bars-behind", chartOf("bar", [set("Students", B, BLUE, { grouped: false }), set("Staff", A, RED, { grouped: false })]), behind, 1, [off('"Staff"')]],
        ["series-same-place", chartOf("bar", [set("Students", A, BLUE, { grouped: false }), set("Staff", A, RED, { grouped: false })]), 'The picture hides "Staff" behind "Students": it draws both in the same place.', 1, [off('"Staff"')]],
        ["same-colour", pair("bar", {}, {}, {}, [BLUE, BLUE]), 'The picture draws "Students" and "Staff" in the same colour.', 1, [off('"Staff"')]],
        ["same-colour cut to the two that show", chartOf("bar", [set("Students", A, BLUE), set("Staff", B, BLUE), set("Visitors", B, BLUE)]), 'The picture draws "Students", "Staff" and "Visitors" in the same colour.', 0, ['The picture draws "Staff" and "Visitors" in the same colour.', off('"Students"')]],
        ["marks-not-seen", pair("line", {}, { showLine: false, pointRadius: [0, 4, 4, 4, 4] }), 'The picture does not show some points of "Staff".', 1, [off('"Staff"')]],
        ["line-not-seen", scatter({ showLine: true, borderWidth: 0 }), 'The picture does not show the line that joins the points of "Staff".', 1, [off('"Staff"')]],
        ["line-filled", scatter({ showLine: true, fill: true }), 'The picture fills the area under the line of "Staff", which the description does not mention.', 1, [off('"Staff"')]],
        ["oversized", pair("line", { borderWidth: 500 }), 'The picture gives so much room to the line of "Students" that it may cover part of the chart.', 0, null],
        ["marks-outside", ring("pie", { clip: -60 }), "The picture cuts off part of the pie at the edge of the plot.", 0, null],
        ["segments-straight", ring("doughnut", { circular: false }), "The picture draws the segments with straight edges, so their sizes are hard to judge.", 0, [off("the doughnut")]],
        ["ring-fills-not-seen", ring("doughnut", { borderColor: BLUE }, "rgba(0,0,0,0)"), "The picture draws the doughnut's segments as outlines only.", 0, [off("the doughnut")]],
        ["same-colour, a pie", ring("pie", {}, [BLUE, BLUE, RED, GREEN, "#963c96"]), 'The picture draws "Monday" and "Tuesday" in the same colour.', 0, [off("the pie")]],
      ];
      for (const [kind, config, warned, series, then] of rows) {
        const said = (hide) => {
          const chart = draw(config);
          if (hide) {
            chart.setDatasetVisibility(series, false);
            chart.update();
          }
          const got = describeChart(chart);
          chart.destroy();
          return got.supported ? (got.warnings || []).map((w) => w.sentence) : [got.reason];
        };
        const on = said(false);
        check(`switched off: ${kind} is told with every series on`, on.includes(warned), on.join(" "));
        const now = said(true);
        check(`switched off: ${kind} is not told of a series that is off`, !now.includes(warned) && (then === null || JSON.stringify(now) === JSON.stringify(then)), now.join(" "));
      }
    }
    return results;
  };
})();
