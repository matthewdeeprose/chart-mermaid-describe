// Four small Chart.js charts, and the code that describes them.
// The page and Node both load this file, so both get the same configs
// and the same words.

(function (root) {
  "use strict";

  // Three lines, told apart by colour, line style and point shape.
  // Each colour has at least 3:1 contrast against the white chart.
  const SERIES_STYLES = [
    { colour: "#0b5cad", dash: [], point: "circle" },
    { colour: "#b3360a", dash: [10, 5], point: "triangle" },
    { colour: "#2f6b1f", dash: [2, 4], point: "rect" },
  ];

  // Segment colours for the doughnut. A white border keeps neighbours apart.
  const SEGMENT_COLOURS = ["#0b5cad", "#b3360a", "#2f6b1f", "#6b2f8a"];

  const TEXT_COLOUR = "#1a1a1a";
  const GRID_COLOUR = "#767676";
  const BACKGROUND_COLOUR = "#ffffff";

  // The same settings for every chart's title and legend.
  const titleOptions = (text) => ({
    display: true,
    text,
    color: TEXT_COLOUR,
    font: { size: 18 },
  });
  const legendOptions = () => ({
    display: true,
    labels: { color: TEXT_COLOUR, font: { size: 14 }, boxWidth: 48 },
  });
  const axisOptions = (title) => ({
    title: { display: true, text: title, color: TEXT_COLOUR },
    ticks: { color: TEXT_COLOUR, font: { size: 14 } },
    grid: { color: GRID_COLOUR },
  });

  // No animation for people who ask their system for less motion.
  const reducedMotionAnimation = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? false
      : undefined;

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  const VISITS = [
    { label: "Main library", data: [820, 910, 1040, 980, 760, 640] },
    { label: "Science library", data: [510, 560, 690, 720, 480, 390] },
    { label: "Law library", data: [260, 300, 340, 310, 220, 180] },
  ];

  const config = {
    type: "line",
    data: {
      labels: MONTHS,
      datasets: VISITS.map((series, i) => {
        const style = SERIES_STYLES[i];
        return {
          label: series.label,
          data: series.data,
          borderColor: style.colour,
          backgroundColor: style.colour,
          borderWidth: 3,
          borderDash: style.dash,
          pointStyle: style.point,
          pointRadius: 6,
          pointHoverRadius: 8,
          tension: 0,
        };
      }),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: reducedMotionAnimation(),
      plugins: {
        title: titleOptions("Library visits per month"),
        legend: legendOptions(),
      },
      scales: {
        x: axisOptions("Month"),
        y: { beginAtZero: true, ...axisOptions("Visits") },
      },
    },
  };

  const doughnutConfig = {
    type: "doughnut",
    data: {
      labels: ["Bus", "Walk", "Cycle", "Car"],
      datasets: [
        {
          label: "Students",
          data: [45, 30, 15, 10],
          backgroundColor: SEGMENT_COLOURS,
          borderColor: BACKGROUND_COLOUR,
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: reducedMotionAnimation(),
      plugins: {
        title: titleOptions("How students travel to campus"),
        legend: legendOptions(),
      },
    },
  };

  const SKILL_SCORES = [
    { label: "Start of course", data: [2, 3, 1, 2, 3] },
    { label: "End of course", data: [4, 4, 3, 4, 5] },
  ];

  const radarConfig = {
    type: "radar",
    data: {
      labels: ["Reading", "Writing", "Data", "Speaking", "Teamwork"],
      datasets: SKILL_SCORES.map((series, i) => {
        const style = SERIES_STYLES[i];
        return {
          label: series.label,
          data: series.data,
          borderColor: style.colour,
          // The same colour, mostly see-through, for the area.
          backgroundColor: style.colour + "1a",
          borderWidth: 3,
          borderDash: style.dash,
          pointStyle: style.point,
          pointBackgroundColor: style.colour,
          pointRadius: 5,
        };
      }),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: reducedMotionAnimation(),
      plugins: {
        title: titleOptions("Confidence in five skills, out of 5"),
        legend: legendOptions(),
      },
      scales: {
        r: {
          min: 0,
          max: 5,
          ticks: { color: TEXT_COLOUR, stepSize: 1 },
          grid: { color: GRID_COLOUR },
          angleLines: { color: GRID_COLOUR },
          pointLabels: { color: TEXT_COLOUR, font: { size: 14 } },
        },
      },
    },
  };

  const STUDY_POINTS = [
    { x: 2, y: 41 },
    { x: 3, y: 48 },
    { x: 4, y: 46 },
    { x: 5, y: 58 },
    { x: 6, y: 55 },
    { x: 7, y: 66 },
    { x: 8, y: 63 },
    { x: 9, y: 74 },
  ];

  // The two ends of the straight line that fits the points best (least squares).
  function bestFitEnds(points) {
    const mean = (key) => points.reduce((sum, p) => sum + p[key], 0) / points.length;
    const meanX = mean("x");
    const meanY = mean("y");
    const slope =
      points.reduce((sum, p) => sum + (p.x - meanX) * (p.y - meanY), 0) /
      points.reduce((sum, p) => sum + (p.x - meanX) ** 2, 0);
    const at = (x) => ({ x, y: Math.round((meanY + slope * (x - meanX)) * 10) / 10 });
    const xs = points.map((p) => p.x);
    return [at(Math.min(...xs)), at(Math.max(...xs))];
  }

  const scatterConfig = {
    type: "scatter",
    data: {
      datasets: [
        {
          label: "Students",
          data: STUDY_POINTS,
          borderColor: SERIES_STYLES[0].colour,
          backgroundColor: SERIES_STYLES[0].colour,
          pointRadius: 6,
        },
        {
          label: "Line of best fit",
          data: bestFitEnds(STUDY_POINTS),
          borderColor: SERIES_STYLES[1].colour,
          backgroundColor: SERIES_STYLES[1].colour,
          borderWidth: 3,
          borderDash: SERIES_STYLES[1].dash,
          showLine: true,
          pointRadius: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      // describeChart reads the finished picture, so this chart does not animate.
      animation: false,
      plugins: {
        title: titleOptions("Study hours and test score"),
        legend: legendOptions(),
      },
      scales: {
        x: axisOptions("Hours of study"),
        y: axisOptions("Score"),
      },
    },
  };

  // Put one result on the page: the canvas label and the two descriptions.
  function show(prefix, result) {
    if (!result.supported) {
      console.error("chart-describe could not describe this chart:", prefix, result.reason);
      return false;
    }
    document.getElementById(prefix + "chart").setAttribute("aria-label", result.short);
    document.getElementById(prefix + "short").innerHTML = result.shortHTML;
    document.getElementById(prefix + "detailed").innerHTML = result.detailed;
    return true;
  }

  // Fill the page. Runs only in a browser.
  function start() {
    // Three charts are described from their config, before Chart.js draws them.
    const fromConfig = [
      ["", config],
      ["doughnut-", doughnutConfig],
      ["radar-", radarConfig],
    ];
    for (const [prefix, chartConfig] of fromConfig) {
      if (show(prefix, root.ChartDescribeChartJs.describe(chartConfig))) {
        new root.Chart(document.getElementById(prefix + "chart"), chartConfig);
      }
    }

    // The scatter chart is drawn first, then described from the chart itself.
    const chart = new root.Chart(document.getElementById("scatter-chart"), scatterConfig);
    show("scatter-", root.ChartDescribeChartJs.describeChart(chart));
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", start);
  }

  const exported = {
    config,
    doughnutConfig,
    radarConfig,
    scatterConfig,
    SERIES_STYLES,
    TEXT_COLOUR,
    GRID_COLOUR,
  };
  root.ChartDescribeExample = exported;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
