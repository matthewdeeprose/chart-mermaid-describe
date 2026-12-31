# chart-mermaid-describe

chart-mermaid-describe writes plain-language descriptions of Chart.js charts and Mermaid diagrams, for people who cannot see them. It reads the code you give Chart.js or Mermaid, and gives you a written description.

To see it work, open [examples/demo.html](examples/demo.html) in a browser. It has a Chart.js demo and a Mermaid demo. Both example pages are described under [Try the examples](#try-the-examples).

## What it works with

For Chart.js:

- Pass a bar, line, pie, doughnut, polar area, radar, scatter or bubble config to one call, `ChartDescribeChartJs.describe(config)`.
- You get the words back. See [Describe a Chart.js chart](#describe-a-chartjs-chart).

For Mermaid:

- Draw the diagram, then pass it to one call, `MermaidAccessibility.getDiagramDescriptions`.
- It describes 28 kinds: 25 diagram types and three charts (pie, radar and xychart). See [Mermaid diagrams](#mermaid-diagrams).

With no Chart.js and no Mermaid, pass your own data to one of the four chart builders. They cover bar and line charts (together called xychart), pie charts, radar charts, and scatter and bubble charts.

## What to know first

- The same chart always gets the same words.
- It does not use AI, and it sends nothing over the network.
- The library has no build step. The chart files need nothing else. The Mermaid modules need Mermaid on the page, because they read the diagram Mermaid has drawn.
- **Status.** Version 0.1. The wording is settled enough to test against. For the five chart kinds, the tests pin it. For the Mermaid diagram types, 1,540 reference pairs record it, and `npm test` does not run them. Expect it to change as more people read the descriptions. Tell us what helps by opening an issue at [github.com/matthewdeeprose/chart-mermaid-describe/issues](https://github.com/matthewdeeprose/chart-mermaid-describe/issues).

Read [docs/STANDARD.md](docs/STANDARD.md) to see the wording rules for the five chart kinds (pie, polar area, radar, bar and line, and scatter) and the sentences added when a picture hides something. A Mermaid pie, radar or xychart follows the same rules. The 25 Mermaid diagram types have no page like it yet. Their known limits are in [docs/KNOWN-ISSUES.md](docs/KNOWN-ISSUES.md).

## What it does not do

- From Chart.js, it describes bar, line, pie, doughnut, polar area, radar, scatter and bubble charts. It refuses every other Chart.js type, and some charts of those types too, such as stacked charts that mix bars and lines. See [When the Chart.js call says no](#when-the-chartjs-call-says-no).
- For a Chart.js radar chart, it names the scale's ends only where the config sets them, and never the number of rings. Chart.js works those out when it draws the chart, and the library reads the config alone.
- From Mermaid, it describes 28 kinds: 25 diagram types and three charts. When it has no module for a Mermaid type, it writes no description and says so.
- It writes in English. It has no setting for another language.
- It writes the words. You place them in your page and connect them to the chart.
- In a chart, it does not describe colours, line styles or point shapes. In a Mermaid flowchart it does not describe link styles, and in a sequence diagram it does not describe colours.
- It has known issues. The ones you are most likely to meet are listed under [Known issues](#known-issues).

## Try the examples

[examples/demo.html](examples/demo.html) has both demos. Mermaid has a pie chart, a flowchart, a line chart, a Gantt chart and a sequence diagram. Chart.js has a bar chart and a pie chart. You can edit the values, and the descriptions update as you type.

- Open the file in a browser. It works from a local file and from a web server. We opened it both ways in a headless browser, and both showed the charts and their descriptions.
- You need a network connection. The page loads Chart.js 4.5.1 and Mermaid 11.17.2 from the jsDelivr CDN.

[examples/chartjs.html](examples/chartjs.html) is a smaller page. It draws four Chart.js charts (line, doughnut, radar, and scatter with a line of best fit) and shows the short and the detailed description of each. The scatter chart is described with `describeChart`, from the chart as drawn. The three lines of the line chart differ by colour, line style and point shape.

- Open the file in a browser. It works from a local file and from a web server.
- You need a network connection. The page loads Chart.js 4.5.1 from the jsDelivr CDN.
- The config and the wiring are in [examples/chartjs-example.js](examples/chartjs-example.js).

[chart-describe.css](chart-describe.css) is a stylesheet for the descriptions. It styles them under a `.chart-describe` wrapper, so it cannot touch the rest of your page. It has light, dark and forced-colours rules, and colours you can change with custom properties. The stylesheet and the CSS class keep the library's first name, `chart-describe`.

## Get the files

Clone or download this repository. The library is the `src/` folder. There is nothing to install and nothing to build.

Do not look for it on npm. `package.json` is marked `private`, so it cannot be published there.

## Use it in a browser

For charts, load these files with script tags, in this order:

```html
<script src="src/text.js"></script>
<script src="src/model.js"></script>
<script src="src/render.js"></script>
<script src="src/charts-shared.js"></script>
<script src="src/charts-xychart.js"></script>
<script src="src/charts-pie.js"></script>
<script src="src/charts-radar.js"></script>
<script src="src/charts-points.js"></script>
<script src="src/charts.js"></script>
<script src="src/chartjs-read.js"></script>
<script src="src/chartjs-cartesian.js"></script>
<script src="src/chartjs-proportion.js"></script>
<script src="src/chartjs-radial.js"></script>
<script src="src/chartjs-points.js"></script>
<script src="src/chartjs.js"></script>
<script src="src/chartjs-drawn-pixels.js"></script>
<script src="src/chartjs-drawn-keys.js"></script>
<script src="src/chartjs-drawn.js"></script>
```

Each file adds one object to `window`, such as `window.ChartDescribeCharts`. The last four files are optional. `chartjs.js` reads a Chart.js config for you, and it supports bar, line, pie, doughnut, polar area, radar, scatter and bubble charts. `chartjs-drawn.js` describes a chart your page has drawn. `chartjs-drawn-pixels.js` is the part of it that redraws the chart to check what can be seen, and `chartjs-drawn-keys.js` the part that checks its titles and legend (a page that loads `chartjs-drawn.js` needs all three, in this order). A page that describes no scatter or bubble chart can leave out `charts-points.js` and `chartjs-points.js`.

Mermaid diagrams need more files: Mermaid itself, the 7 files of the Mermaid engine, the chart files, and the type modules. [test/mermaid/standalone.html](test/mermaid/standalone.html) lists them in order.

You need a current version of Chrome, Edge, Firefox or Safari. Older browsers fail, because the library uses a newer JavaScript feature (regular expression lookbehind).

## Use it in Node

Load the files in the same order with `require`. Each file also puts its object on `globalThis`, because the files find each other there.

```js
for (const file of [
  "text", "model", "render", "charts-shared",
  "charts-xychart", "charts-pie", "charts-radar", "charts", "chartjs",
]) {
  require(`./src/${file}.js`);
}

const {
  ChartDescribeCharts,
  ChartDescribeChartJs,
  ChartDescribeModel,
  ChartDescribeRender,
} = globalThis;
```

This is for the chart files. The Mermaid modules need a page, because they read the diagram Mermaid has drawn there.

## Describe a Chart.js chart

Pass the same config you give Chart.js, before you give it to Chart.js:

```js
const result = ChartDescribeChartJs.describe(config);

if (result.supported) {
  canvas.setAttribute("aria-label", result.short);
  panel.innerHTML = result.detailed;
} else {
  console.warn(result.reason);
}
```

The result holds:

- `supported`: `true` when the library can describe the chart.
- `short`: the short description, as plain text.
- `shortHTML`: the short description, as HTML.
- `detailed`: the detailed description, as HTML.
- `reason`: why the library refused, when `supported` is `false`.
- `warnings`, `warningsHTML` and `dataOnly`: only when the config draws part of the chart where a reader cannot see it. See below.

A config that draws a series or segment where nobody can see it is still described, from its data, with a warning for each such thing (the data is always described, and the picture check only warns). The warnings have the same shape as `describeChart`'s (see "Warnings" under `describeChart`), and `short`, `shortHTML` and `detailed` carry their text. The kinds `describe(config)` makes are:

- `series-not-seen` ("The picture does not show "Boys"."): a series none of which a reader can see. [When a series is told "does not show"](#when-a-series-is-told-does-not-show), below, says when.
- `marks-not-seen` ("The picture does not show some bars of "Boys".", or "some points of"): a series with some bars or points a reader can see and some they cannot. The words still give every value, so the reader is told the picture does not draw them all.
- `bars-behind` ("The picture draws the bars of "B" behind the bars of "A".") and `series-same-place` ("The picture hides "A" behind "B": it draws both in the same place."): a bar series drawn behind another that is at least as wide (`grouped: false`). It is `series-same-place` only when its bars share the other series' centre and width and none of its values reaches past the other's, so no part of it shows. Two bar series whose places cannot be compared (one width in pixels and one in shares of a category) are described with no warning.
- `segment-not-seen` ("The picture does not show the "Blue" segment."): a pie or doughnut segment whose fill is below 0.05 opacity, whatever its border.
- `ring-fills-not-seen` ("The picture draws the doughnut's segments as outlines only."): a doughnut whose every fill is below 0.05 opacity. It is said once, and not segment by segment.
- `bars-overlap` ("The picture draws the bars for "Mon" and "Tue" over each other."): bars wide enough (`barPercentage`, `categoryPercentage`) to reach into the next category. It names the first two categories. A bar thickness given by a function cannot be read, and is described with no warning.
- `ring-thin` ("The picture draws the ring too thin to show its colours."): told by `describeChart` alone, from the ring's own pixels, where a ring's coloured band is closed. `describe(config)` does not say it for an inner border (`borderAlign: "inner"`): a wide ring with one shows its colours plainly.
- `segments-straight`: a pie or doughnut with a `circular` of `false`. A `spacing` or `offset` over 20 pixels (or a list holding one), a `borderWidth` over 4 and a `clip` with a negative edge above -5 are described with no warning from the settings. A negative `clip` edge of -5 or beyond is `marks-outside` ("The picture cuts off part of the pie at the edge of the plot."). A `clip` edge over 1e38 pixels is `series-not-seen`. Where such an option is set at more than one place, the value that wins in Chart.js's order is the one told.
- `same-colour` ("The picture draws "A", "B" and "C" in the same colour."): two or more series of one kind (bar, line, scatter or radar), or two or more segments of a pie or doughnut, wherever they sit, drawn in colours a reader cannot tell apart. Colours match when their opacity is equal and no red, green or blue channel differs by more than 2. Every part a series draws is compared, each only where it is drawn: for a line, scatter or radar series the line, the fill and the border of its points (a point of 1 pixel radius or more) and its filled area (at any opacity above 0); for a bar the fill and the border; for a segment the fill, and the border where it is wider than 0 and not clear. A segment of value 0 draws nothing and is not compared. Two series match only when they draw the same parts and every part is close. In config order a series joins the first group in which it is close to every member, so there are no chains. A series or segment that draws no part, that has a list or a function for a colour or width, a colour the library cannot read or a `fill` object, is not compared, and nothing is said of it. `describeChart` also leaves out of a group every member it says the picture does not show, drops a group of fewer than two, and does not add `legend-keys-alike` for a radar where every pair of keys that look alike is already in a group. It is one sentence for each group, naming every member (two are "A" and "B"); a pie or doughnut whose every segment is one colour says "The picture draws every segment in the same colour."

- `line-not-seen` ("The picture does not show the line that joins the points of "S"."): a scatter series the words say is joined whose line the config draws with nothing to see: a width of 0 (one a fraction of a pixel wide is drawn, thin), a colour under 0.05 opacity, or a dash that draws nothing a reader can see. `line-filled`: a joined scatter series with a filled area a reader can see (`fill` set, the fill colour at 0.05 opacity or more, two or more points, the filler plugin not switched off). Where the line shows it says "The picture fills the area under the line of "S", which the description does not mention."; where no line shows it says "The picture fills an area for "S" and draws no line, which the description does not mention." (the warning then has `line: false`) in place of `line-not-seen`. A fill under 0.05 opacity is not told of.
- `axis-names-not-seen` ("The picture does not show the names of the axes."): a radar whose axis names the config does not draw (the scale or its `pointLabels` turned off, text under 6 pixels or a colour under 0.2 opacity), or covers (a backdrop in the colour of the names; a backdrop padded over 25 pixels or an angle line over 20 pixels wide no longer counts, because every name showed). One sentence, whatever the cause. A `callback` that rewrites the names, `centerPointLabels` and `pointLabels: null` still refuse the chart.
- `title-not-seen` ("The picture does not show the title "Sales by day" clearly.", or "The picture does not show the x-axis title "Day" clearly."): a chart title or an axis title drawn with a `padding` that is negative on the side that moves the text by at least the text's own size for a chart title, and at least half of it for an axis title (the top side for a title at the top, left or right and for an axis on the left or right; the bottom side for a title or an axis at the bottom), or a negative `layout.padding` of at least that size on the side the title sits on (the title's `position`, `top` by default; the x axis at the bottom and the y axis at the left, or its own `position`). A smaller negative padding is described with no warning: the title is whole. `describeChart` counts how much of the text the picture shows. The title stays in the words. A negative layout padding on a side no title sits on is described with no warning, and a title that is not drawn is not warned of.
- A line chart with two or more lines, one of them 20 pixels wide or more, is told as `oversized` ("The picture gives so much room to the line of "Sales" that it may cover part of the chart."); `describeChart` reads the width Chart.js resolved, page-wide defaults included. Any other part of any chart given more room than its limit (the padding of the layout, the title or the subtitle over 25 pixels; title or subtitle text over 30 pixels; legend text over 100 pixels, a legend box over 100 pixels wide, legend label padding over 50; and on each scale turned on, tick text over 100 pixels, a `ticks.count` over 1000, grid lines over 20 pixels and an axis title over 100 pixels) is described with NO warning, by either call. Where a size does cover or cut something, the pixel checks find it. A size that cannot be read still refuses the chart.
- `chart-too-small`: "The picture is drawn too blurred to read its text." for a `devicePixelRatio` below 0.3 (a ratio of 0.49 draws a plain chart a little soft); "The picture is too small to read." where `describeChart` finds the plot or the pie too small. And `series-not-seen` again, for each series that sets a `clip` edge over 1e38 pixels on a bar, line, radar or scatter chart. Below a ratio of 0.5 `describeChart` checks no title.

#### When a series is told "does not show"

The rule behind it: a series is said to be hidden only where it surely is. Where the library is unsure, it describes the data and says nothing. A mark (a bar, a line, a point, an area or a segment) under 0.05 opacity is not seen; a paler one than usual, from 0.05 up, is. Text needs 0.2.

`describe(config)` tells it of:

- a series that draws nothing, not one of its marks being seen: every mark under 0.05 opacity, a line, border or bar 0 wide (one a fraction of a pixel wide is drawn, thin, and gets no warning), a point under 1 pixel in radius, a point under 2 pixels in radius whose fill and border are both below 0.5 opacity, a clear bar with `borderSkipped: true`, a cross, star, dash or line point style with no border, or a line dashed so that under 1 pixel in every 20 of it is drawn, or with no dash a pixel long, and no points or area that show.
- a series wholly under another series' solid fill (a fill counts only at opacity 1), where neither line is stepped or curved (`stepped`, a `tension` above 0, a `cubicInterpolationMode`) and the back series' points and line cannot reach past the front's edge; or under bars that leave no gap between categories.
- a radar series with nothing to see or under another's solid fill (a radar series is filled by default when its `backgroundColor` is set), with the same limits as a line's: neither series is curved, and the back series' points and line cannot reach past the front's edge.
- a scatter series with no mark a reader could see and no joined line or filled area that shows, or every point under points of half strength or more drawn after it at the same place. A cover under half strength never hides a point, alone or joined with others.
- a pie or doughnut Chart.js draws nothing of (a `weight` of 0 or below, null or text, or a `clip` edge over 1e38 pixels: "The picture does not show the doughnut."; `describeChart` refuses a `weight` of -1 with `drawn-differs`).
- a bar series wholly behind a bar series that alone covers it, as `series-same-place` (only where every front bar is solid; behind see-through bars the bars show through, and nothing is said) or `bars-behind`.

One hidden mark does not hide a series. Where some bars, or some points of a series with no line or area that shows, can be seen and some cannot, the sentence is "The picture does not show some bars of "Boys"." (or "some points of"), of kind `marks-not-seen`, in both calls. A bar of value 0 draws no bar, so it is not counted as hidden, and a mark the settings cannot answer for is not counted either. A series told "does not show" is not also told this.

A series whose filled area a reader can see is shown whatever its line and points do, and a scatter series whose joined line or filled area shows is shown whatever its points do, so a line of best fit with no dots is shown.

A polar area chart can get `segment-not-seen`, `same-colour`, `segments-straight` and `item-switched-off`, as a pie does. A segment whose coloured outline shows gets no `segment-not-seen`, and a value of 0 gets none.

`describeChart` adds what the picture itself shows. It tells a series only when not one of its marks shows at least a quarter of the pixels that mark moves drawn alone, and fewer than the 3.7 pixel floor of its pixels, filled area included, stand clear of the edge of every series drawn over it. Where `describe(config)` says a series lies under something, `describeChart` drops that warning only where the pixels of the series clear of the edges over it are at least that floor and also at least a tenth of what its line and points draw on their own. So a scrap of a few pixels at the corner of an axis does not show a series. A bar series whose every bar is under one pixel long because of its value (a series of zeros) gets no warning: a bar chart shows 0 by drawing no bar.

Where the config cannot say what the picture draws (a colour or a size given by a function, a colour the library cannot read such as `hwb()` or `lab()`, a point radius or line width over 20 pixels on a bar or line chart, a `segment` style on a line), the chart is described with no warning, because nothing is known about the picture. `describeChart` can see more: it reads a colour such as `oklch()`, `color-mix()` or `currentColor` from a canvas, and judges a colour string no canvas reads from the pixels drawn. `describeChart(chart)` starts its list from `describe(config)`'s warnings and adds the picture's own after them, and a series or segment named by both is told once.

The call never throws. See [Safe output](#safe-output) before you put any of these in your page.

Call `describe(config)` before `new Chart(canvas, config)`, or on a copy of the config. Chart.js writes its own settings into the config it is given, such as a tick `callback` on every axis, and `describe(config)` then reads them as yours: a chart with an axis `min` or `max` is refused, and a few configs are described as a picture Chart.js did not draw. Once the page has drawn the chart, use `describeChart(chart)` (below), which takes Chart.js's own settings out again.

The words describe the chart's own settings. The page's colour, Chart.js defaults set for the whole page and plugins are outside what the library reads, and it assumes that a plugin does not hide or change the chart's marks.

A polar area chart is described in its own words. Every segment has the same angle, and a segment reaches further from the centre when its value is larger. So the words give the largest and smallest values and a table of every value, with no total and no share. The chart needs one dataset, two or more categories and no value below 0. It must also pass the checks a pie passes, so it can be refused with `multi-dataset-pie`, `hidden-series`, `invalid-config`, `unsupported-pie-option` and the pie's other reasons. `describeChart` refuses it with `drawn-differs` when a reader has switched off the segment with the largest or smallest value.

### Describe a chart your page has drawn

If your page draws the chart, pass the chart itself instead of its config:

```js
// Chart.js animates a new chart by default, and a chart still animating is refused, so turn the animation off...
const chart = new Chart(canvas, { ...config, options: { ...config.options, animation: false } });
const result = ChartDescribeChartJs.describeChart(chart);
// ...or keep the animation and call from onComplete: options: { animation: { onComplete: () => describeChart(chart) } }
```

Once the chart is drawn it describes it: the words of `describe(config)`, and, where the picture shows less than the words say, a sentence for each thing the picture hides, blurs, cuts off or shrinks. Load `src/chartjs-drawn-pixels.js`, `src/chartjs-drawn-keys.js` and then `src/chartjs-drawn.js` after `chartjs.js` to use it.

**The result.** `supported`, `short`, `shortHTML` and `detailed` are as `describe(config)` gives them, and two more keys are always there: `warnings`, an array that is empty when the picture hides nothing, and `warningsHTML`, an empty string then. When the picture hides something:

- `short` and `shortHTML` end with the warnings' own sentences. One warning gives its sentence. Two or three give each sentence, in the order of `warnings`, separated by a space. Four or more give "The picture has four things that may be hard to see or tell apart. The detailed description lists them.", with the count in words from four to nine and in digits from 10; `detailed` lists every warning. A page that reads only `supported` and `short` meets the warnings in `short`.
- `detailed` opens with a section headed "Hard to see in the picture" that lists every warning, then gives the data words unchanged.
- `warnings` holds one object for each thing: its `kind` (such as `series-not-seen`, `series-switched-off` or `legend-keys-alike`), what it names (`series`, `other`, `item`, `mark`, `axis` or `thing`), its `sentence` and its `sentenceHTML`. One thing gets one sentence, the first check to speak of it, and a warning about the whole is not told again part by part: the names of the axes are not told again name by name, a ring too thin to show its colours is not told again segment by segment. `warningsHTML` is the section that opens `detailed`.
- `dataOnly` is `{ short, shortHTML, detailed }`: the data words with no warning text, for a page that shows the warnings in a place of its own. It is there only when there is a warning.

An author's name is escaped in every HTML string, as it is in the words. A chart whose picture hides nothing gets `describe(config)`'s words to the character, with `warnings: []` and `warningsHTML: ""`. `explainChart(chart)` also returns `warnings`, and `words`: what `describe(config)` gave.

It reads what Chart.js laid out the last time it drew the chart, and checks the words against it: the values Chart.js read, where each mark ends up and where its scale puts its value, the colours, sizes and dashes each mark is drawn with, the real ends, direction and type of each scale, the category and axis names drawn, the legend's entries, the title, and how much room the plot has. Then it checks the picture, and asks how much of each thing shows, not only whether some of it does. It draws the chart again with one thing left out at a time (each series, each pie or doughnut segment, each legend entry's text, each radar axis name, the chart title and each axis title) and counts how many pixels of the canvas change. A change is a pixel that moves by 51 of 255 or more in a colour channel (12 for a series or segment drawn wholly under 0.2 opacity), laid over white and over black, against both the canvas as your page holds it and a plain redraw of the chart. It also draws each thing alone, with every other series and segment, the legend, the titles and the scales left out, and counts what it changes then.

Where a rule below says a thing is not seen, cannot be told apart or is hidden, the call describes the chart as `describe(config)` would and adds a warning for that thing. What it still refuses is listed after the rules.

- A **series** (bar, line, scatter or radar) or a pie or doughnut **segment** is seen when leaving it out changes at least 3.7 shown square pixels, **and** at least 10% of what it changes when drawn alone. A series with a fill is held to its line and points: the share is taken on what its line and points change, alone and on the chart, with the fill left out. Its filled area is asked by itself: what the series changes beyond its line and points, on the chart, against what it changes beyond them when drawn alone. Where the line and points fail and the area keeps the same share, its fill is what shows, and the call says nothing of it. A fill that draws nothing (a clear colour) has no area to show. A line's own colour against the fills laid over it decides whether it is seen: under three fills of 0.4 opacity a teal line changes too few pixels and is not seen, where a yellow one in the same place is seen. A series of which only specks show under another series, a fill, a grid or a plugin's paint is not seen. Two series that draw exactly the same pixels are one picture, and the second is not seen: the picture hides it behind the first. Falling short of these shares is not enough for a reader to be told that the picture does not show a series: see [When a series is told "does not show"](#when-a-series-is-told-does-not-show).
- A series is not seen apart from a series drawn over it when every pixel of it that shows lies within one shown pixel of the edge of that series' line and points: a line a fraction of a pixel from another shows only as a fringe on it. A line seen through another series' see-through bars or points, well inside them, is seen. A point of a series that lies under points of a series drawn over it is judged by how strong those points are together, not by its pixels. Every point drawn over it whose circle overlaps the point's circle is a cover, and so is a series the warnings say the picture does not show, where it draws anything at all. Each cover is read first, whatever its point style. A round point is one cover: it holds the point by its whole drawn circle, and its strength is read part by part over the point: the fill's opacity where only the fill paints, the fill and the border joined where the border paints over the fill (the inner half of the border), and the border's alone on the outer half. Where the border is wider than twice the point's radius, the border is a ring that leaves the middle of the point bare, as the browser draws it, and the bare middle covers nothing. A part under half strength never hides a point, alone or joined with others. Of the stronger parts, those that hold at least nine tenths of the point's circle (a cover moved half a pixel is nearly the same cover), and strokes that cover at least half of it (read on a grid of 64 by 64 samples across the point), judge it together. A cross, a turned cross, a line or a dash is its strokes, as wide as its border and as long as its radius, at its border's opacity. Any other style (a star, a triangle or a rectangle) of half strength or more is judged by its pixels, and so is a point that no stronger part holds enough of. A point seen through faint covers, or past strokes, counts as showing a mark where at least the seen floor of its own pixels show within its circle. A series with more than half of its points hidden is not told of: the call says nothing of a series that shows in part. A point Chart.js does not draw (a radius under 0.1) is no cover. A line series whose point is hidden this way still shows a mark of its line at that value where its own colour shows on the line just outside the covers' circles (within 3 pixels of each cover's drawn radius), so a line seen from end to end between dots drawn on its values gets no warning. The shown pixel is counted in whole device pixels, rounded up.
- A line, radar or scatter series is seen only when at least half of its values show a mark, and a bar series only when at least half of its bars do. A line's mark is a pixel of its own line or points that shows, clear of the edge of every series drawn over it, within its point as Chart.js draws it (its radius plus half its border, at least 3 pixels) plus its line's width of the value's place, so a ring drawn by a wide border round a small point is a mark. The pixel counts only as part of a group of shown pixels, touching one another, that is as long as the value's reach (a dashed line's own shortest dash less one device pixel, where that is shorter), so a speck is no mark; in a series with no line, or with one value, the group need only be as long as the point's own mark there when the series is drawn alone, less one pixel, so a point 2 pixels across or a `dash` point style is a mark. A dot that the plot's edge cuts (a point on the end of a scale the author set) is a mark only where the pixels of it that show are at least half of its own pixels there: a strip one pixel wide along the edge is not a mark. A dot of radius 3 or less cut to the plot's corner may pass with no warning at 100% zoom, where it has too few pixels to tell a strip from the dot. A dot cut to the plot's corner and bitten by a dot drawn over it can still be told the picture shows fewer than half of the points at some screen zooms (110% among them), though most of the dot shows. A scatter series that draws no joining line (`showLine` false, the default) has its point's reach. A pixel is a mark only for the value whose place is nearest it, so values crowded a few pixels apart cannot share one sliver; values drawn at one spot (a radar's values of 0 at its centre) share what is drawn there. A bar shows through a group of its own pixels inside its rectangle that is at least 3 shown pixels long on its longest side (Chart.js's default point radius), clear of the edges of every series drawn over it; a bar under one shown pixel along its value axis (a value of 0, or none) is not counted. A single tip above another series, or specks in the gaps of a dash or between bars, show at one value or none. Where a thin line runs beside a line drawn over it and its far edge lies at least 1.3 shown pixels beyond that line's edge, it is read before the edge is cut away, so a line that shows as a clear band beside another counts at that value.
- In the colour of a line drawn over it, a line or radar series is told apart at a value only where the two lie, measured across the line and not upright (a steep line is closer than the upright gap says), at least that line's width plus one shown pixel apart, and it is not seen when fewer than half of its values are told apart: closer than that, the two draw one band.
- What the picture shows depends on the screen zoom (the device pixel ratio), so a few charts get a warning at one zoom and none at another.
- A **legend entry's text**, a **radar axis name** and a **title** are seen when leaving them out changes the 3.7 pixels, at least half of what they change alone, and at least half of their height: half of the rows of pixels the text draws alone must each keep half their pixels. An axis name not seen on a radar gets a warning (`axis-name-not-seen`), and so does a legend with an entry not seen (`legend-not-seen`); on a bar or line chart an entry not seen leaves the legend sentence out of the words instead, and a title not seen stays in the words with a `title-not-seen` warning.
- A series not seen gets a warning that names it (`series-not-seen` or `series-same-place`, by what the picture shows of it); [When a series is told "does not show"](#when-a-series-is-told-does-not-show) says when. The kinds `series-only-parts`, `series-few-points`, `series-fill-only`, `series-thin-edge`, `series-one-band` and `segments-one-colour` are never in `warnings`, and no sentence for them is in `short` or `detailed`. The rules above work out how much of a series shows, and say nothing of a part. A radar whose legend entries cannot be told apart gets the warning `legend-keys-alike`: a `boxWidth` of 0, or two entries whose keys are drawn alike, as `chart.legend.legendItems` gives them: the same fill (two fills of one opacity within 2 of 255 in every channel, other fills within 51 of 255 laid over white and black) and the same border where its `lineWidth` draws one, within 51 of 255. Every entry must differ from every other. With `usePointStyle`, a cross, star, line or dash point style draws no fill, so only its stroke tells it apart; a point style that is an image or a canvas is one picture, so two such keys are alike, even when the two pictures differ (a red square and a blue square), because the call does not read a picture's colours; and a point style of `false` draws no key. A plain box whose border is at least as wide as the box is that border alone.

That is how it sees what a fill, a bar, a point, a line, a grid, a border or a plugin paints over a series, whatever Chart.js painted it with. It puts the canvas's pixels back exactly when it has finished.

- When the drawing matches the config, you get the same words as `describe(config)`.
- When a chart title or an axis title is not drawn, is drawn too small, too faint or squeezed too narrow to read, or is painted over so that under half of it shows, the words keep it and add a `title-not-seen` warning that the picture does not show it clearly. A scatter axis title that is drawn and painted over so that under half of it shows keeps its own warning, that the picture shows less than half of the title (`title-part-seen`).
- When a bar or line chart has one series and its legend cannot be seen, the short description does not say the series' name, as for a chart with its legend turned off. Bar, line, pie, doughnut and scatter words name every series or segment from the config, legend or no legend.
- When the picture only shows less than the words say, the chart is described and each thing it hides, blurs, cuts off or shrinks gets a warning: a series, segment, mark, name, legend or title not seen; a line, point or bar cut off at the edge of the plot; bars of two categories drawn over each other; a plot or radius too small to read; a line 20 pixels wide or more on a chart with two or more lines, which may cover part of the chart; a hole or ring too thin; axis names not shown or drawn over each other; a legend whose keys look alike; page paint over the picture; and a picture the call could not check (a canvas it cannot read). Which kind each is, and its sentence, is in `warnings`.
- Where a series shows in part, the call says nothing of it: a series of which one mark or more still shows a quarter of itself, fewer than half of its points, only a thin edge beside another series, only its filled area, or two series in one colour close together, get no warning for that. (Series drawn in exactly one colour are told by `same-colour`, from the colours in the config and not from how close the series lie.) The data of each is still described in full.
- A series Chart.js is not drawing (a legend click, `chart.hide()` or `setDatasetVisibility`, or `hidden: true` on the dataset in the config) is described, and each one that is switched off gets a `series-switched-off` warning while it is off; `describe(config)` describes a config with `hidden: true` too, with the same sentence, except where the reason `hidden-series` below applies.
- A pie's or doughnut's one dataset is called "the pie" or "the doughnut" in that sentence, and a pie or doughnut segment switched off gets `item-switched-off`; an item switched off on a line or scatter chart, which Chart.js ignores, gets no warning, and a bar category or radar axis switched off is refused as before.
- A scatter chart with both axis titles painted over gets one warning for each axis. A series with one drawn value draws no line segment, so its line's width is not added to the reach of its mark. A dot on the plot's edge is judged by the whole dot Chart.js draws. Where Chart.js chose the end of a scale itself it draws the dot whole, across the axis line, so each series' pixels are read over the plot grown on each side by what Chart.js lets a series draw past it; where the author set the end (`min` or `max`), Chart.js cuts the dot at the plot's edge, and the part inside is all there is to judge. Only the pixels are read over that wider area: a value's place is still looked for in the plot, and how far a pixel inside the plot lies from the edge of another series is still measured on the plot alone. So a line chart with one value in each series is not warned of for a dot on the plot's corner. A point 2 pixels across (radius 1, no border) can still fall under the 3.7 pixel floor at some screen zooms (150% and 200% among them, and not 100% or 125%), and is then told the picture does not show it.
- When the picture shows something else than the words, it refuses with the reason `drawn-differs`: another value, series, type, name, scale or direction than the words, a chart that is still animating or was stopped part way, a mark drawn away from its value, a legend that names a series differently, or two names a reader cannot tell apart. `explainChart(chart)`, in `src/chartjs-drawn.js` (`window.ChartDescribeChartJsDrawn`), gives the same answer with a list of what differs, and its warnings.

Call it after Chart.js has drawn the chart and its animation has finished, or with `animation: false`. A chart that is still animating is refused with `drawn-differs`, because the canvas holds one frame of it and the words describe where it ends; wait for the animation's `onComplete` and call again. If your page changes the config later, call `chart.update()` first and describe the chart after that. A config changed without `chart.update()` is not what the canvas shows, so it is refused with `drawn-differs` wherever Chart.js's layout shows the change. Some changes leave no trace in the layout, such as a colour, a backdrop or an angle line changed with no update, so call `chart.update()` and do not rely on the refusal. A series hidden by a click on its legend entry, or by `chart.hide()` or `setDatasetVisibility`, is described with all its data, and its warning says so: "The picture does not show "Costs", because it is switched off." (kind `series-switched-off`, with `series` its number). It is not `hidden-series`: that reason is for a config that hides a series itself. A pie or doughnut segment switched off with `toggleDataVisibility` (what a legend click calls) is described with all its data, plus one warning of kind `item-switched-off` ("The picture does not show the "Blue" segment, because it is switched off."): after `chart.update()` Chart.js draws that segment with no sweep, and the call reads nothing else of its arc. A chart whose animation was stopped part way (`chart.stop()`) is refused, and so is one whose animation loops. A long animation is described once it has finished.

Because it reads the canvas back, it has side effects a page can see.

- **Page paint.** A canvas the page has painted on after Chart.js drew it (a watermark, a label of your own) is described with the warning `page-paint` ("Something other than the chart is painted on the picture, so it may hide part of the chart."), because the call cannot tell your paint from the chart's, and your pixels are put back exactly. The call stops its picture checks there: it says nothing of which series the paint covers. It gives the warning when at least the floor of pixels differ from what Chart.js draws by 51 of 255 or more in a colour channel: a fainter mark (a watermark at 0.15 or 0.19 opacity, which moves a pixel by under 51) gets no warning. A pixel of a series, segment or name counts only where it changes against both the canvas as your page holds it and a plain redraw of the chart. So a faint veil your page paints over a faint series (a white wash at 0.5 over a light grey line) takes that series under the call's own line and warns that the picture does not show it, and a faint wash over the whole chart (black at 0.05 to 0.19) does not lift a series nobody can see into one the picture shows.
- **Tainted.** A canvas tainted by a cross-origin image, whose pixels cannot be read, is described with the warning that the picture could not be checked (`picture-not-checked`), and nothing is drawn.
- **Redraws and your draw hooks.** The chart is drawn again for the picture, for each series, pie or doughnut segment, legend entry, axis name and title left out, and again for each of those drawn alone, so every plugin's draw hooks (`beforeDraw`, `afterDraw`, `beforeDatasetDraw` and the rest) run again each time: a plugin that counts draws will see more. Each redraw is the chart with one thing missing (or with only one thing there), and the call puts the canvas back with `putImageData`, which runs no hook. **A page that keeps something from a draw hook, such as a copy of the canvas for printing or export taken in `afterDraw`, can be left holding a copy of a redraw: a chart with one series or one name missing.** After the call, call `chart.draw()` or `chart.update()` once, so your hook runs on the finished chart, or take the copy from your own code and not from a hook. The canvas itself is right.
- **A call from a draw hook.** A call to `describeChart` for a chart while another call is redrawing that chart, which is what a hook that calls it does, is refused with the reason `already-checking`, and the first call goes on. Call it from `onComplete`, or from your own code after the chart is drawn, and not from a draw hook.
- **Time, and the page waits.** The call is synchronous, so the page does not respond while it runs, and there is no cap on it. It redraws once per series, segment, name and title, and once more for each drawn alone, and each redraw costs the canvas's pixels (a canvas of twice the device pixel ratio has four times as many). Measured in headless Chromium on one machine with nothing else running, as the median of five calls on a 600 by 400 canvas at a device pixel ratio of 1: about 15 milliseconds for one series, 47 for five, 165 for twenty bars, 170 for twenty lines, 369 for forty lines, 43 for a scatter chart of 2,000 points, 55 for a pie of 12 segments and 149 for a pie of 40. On a 1,200 by 800 canvas, twenty bars take 0.69 seconds, forty lines 1.4 seconds and a pie of 40 segments 0.69 seconds. A doughnut takes about 0.1 seconds for 12 segments at a ratio of 1, and at a ratio of 2 about 0.4 seconds for 12, 2.1 seconds for 60 and 3.6 seconds for 100; 200 segments did not finish a call in 30 seconds. A canvas of twice the device pixel ratio has four times the pixels, and a call costs about three to four times as long. A series with a fill costs one more redraw (its line and points drawn alone), and a title, name or legend entry two more each. The same calls made late in a long-lived page took as long as in a fresh page. A slower machine or a busy page takes longer.
- Chromium may log a "willReadFrequently" console warning once the canvas has been read back several times, and the call cannot set that attribute on a context Chart.js created.

If the chart has not been laid out yet, for example because it is in a hidden part of the page, it refuses with `not-drawn`. Call it again once the chart is shown. Anything that is not a Chart.js chart gets `not-a-chart`. A page that has not loaded `src/chartjs-drawn.js`, or has loaded it without `src/chartjs-drawn-pixels.js` or `src/chartjs-drawn-keys.js`, gets `builder-error`.

It reads Chart.js defaults set for the whole page (`Chart.defaults`), because they are part of what the page drew. A default that hides a legend leaves it out of a bar or line chart's words (a radar keeps "A legend names the series." and gets the legend warning), a default that hides a title keeps it with a `title-not-seen` warning, and a default that changes what the words would say, such as a reversed or logarithmic axis, a line joining scatter points, radar axis names or a legend filter, refuses the chart. A size or padding over a limit is not a warning in either call (see above); where a default over a limit covers or cuts something, `describeChart` finds it from the pixels. So on such a page `describe(config)` and `describeChart(chart)` can give different words for one config.

Its size tests (10 pixels for a plot or radius, 2 for a ring or hole, 1 for a rim, a line or a border, and the text floor) and its 3.7 pixel floor for what can be seen are read at the size your page shows the canvas: the smaller of the shown width over the width Chart.js laid out and the shown height over the height, so a 300-pixel chart that your CSS shows 15 pixels wide, or 15 pixels high, is tested as 15 pixels, and a `devicePixelRatio` below 1 counts against them too. It cannot tell that your page hides the canvas or makes it clear (`display: none`, `opacity: 0`, `visibility: hidden`): that is yours to check.

When points of a scatter chart are drawn within half a pixel of one another, the words say so: a spot is the points within half a pixel of its first point. When over half of the chart's points are in shared spots and there are more than five spots, the words say once that many points are drawn on top of each other, in place of the list: "Many points are drawn on top of each other." That sentence comes first and holds even where the points sharing a spot are the same points `describe(config)` would list. At five spots or fewer, the words list them ("Some points share a spot, so they are drawn on top of each other: two at x 1, y 1."), and where the picture shares spots the values do not (two values within half a pixel of each other) the list names the spots as drawn. When the points that share a spot are the same points `describe(config)` would list and there are five spots or fewer, the words are `describe(config)`'s, list and all.

It needs a browser. In Node, keep using `describe(config)`.

It was tested with Chart.js 4.5.1. It reads some values that Chart.js does not publish as part of its interface, such as the legend's entry boxes, the title as it was last drawn, the radar's axis names as drawn, a bar's own `inflateAmount` and the options of a dataset's controller, so test it again before you use a later Chart.js. They are listed in `UNPUBLISHED_READINGS` in `src/chartjs-drawn.js`. The redraws use what Chart.js publishes (`chart.draw()`, a series' `meta.visible`, a pie's `meta.data`, `chart.boxes` and a scale's `drawGrid`, `drawTitle` and `drawLabels`), two of a scale's drawing methods it does not (`drawBackground` and `drawBorder`, put on the scale object for one redraw and taken off), the fill plugin's `meta.$filler` (set to nothing for one redraw, so a series' line and points are drawn alone without its fill, and put back), and the canvas's own methods.

### When the Chart.js call says no

The Chart.js call refuses a chart when it cannot describe it truthfully. It gives you `supported: false` and a `reason`, and it writes no description. Check `supported` each time. When it is `false`, give your reader another way to get the data.

These are the reasons:

- `no-config`: there is no config, or it has no `data`.
- `no-data`: the chart has no series, or a series with no values.
- `unsupported-type-doughnut`: a pie or doughnut sets a `cutout` whose picture the words cannot know: a size in pixels (how big a hole that is depends on the canvas), a percentage above 0 and below 5 (a dot of a hole, which looks like a pie), a percentage above 95 (the ring is too thin to hold a segment colour, and from 99% Chart.js fills no segment), a ring thinner than 5% of the chart's radius once `radius` is taken into account, a value that is not a number or a percentage, or a `cutout` set by a getter or setter. A percentage from 5 to 95 is a doughnut, and 0 or below is a pie.
- `unsupported-pie-option`: a pie or doughnut sets an option the words cannot trust. The values the words accept are `rotation` from -1,000,000 to 1,000,000 degrees; `radius` as a percentage from 10% to 100%; and a `layout.padding` of 0 or more (its upper limit is the one every chart has, below); the options `weight`, `spacing`, `offset`, `borderWidth`, `circular` and `clip` are accepted too, and an out-of-range value of one of them that only changes what the picture shows (a `weight` of 0 or below, null or text; a `spacing` or `offset` over 20 pixels, or a `borderWidth` over 4, alone or in a list; a `circular` of `false`; a `clip` with a negative edge or one over 1e38) is described, with a warning for a `weight` that draws nothing, a `circular` of `false` and a `clip` over 1e38, and with none for the rest (see above). Any other value of those six, including a negative number, text where a number goes and `NaN`, is refused. A ring whose `backgroundColor` is under 0.05 opacity is not refused: it is described with a warning (see above). Every place Chart.js reads the option is checked for a value the words cannot trust, not only the one that wins, and an option set by a getter or setter is refused without running it; a warning is made only from the value that wins in Chart.js's order. `describeChart` applies the same limits to the values Chart.js resolved, a page-wide default included.
- `unsupported-type-polarArea`: a polar area chart the words cannot describe. It has fewer than two categories, has a missing value or a value below 0, sets an `angle` for its segments, or has an `r` scale that is reversed, is not linear, or has a `min` or `max` that leaves a value outside it.
- `unsupported-type-bubble`: a bubble chart whose bubble sizes cannot all be told, or with a series of another type. Each bubble needs an `r` that is a number above 0.
- `unsupported-type`: the chart is any other type that is not bar, line, pie, doughnut, polar area, radar, scatter or bubble.
- `unsupported-type-scatter`, `unsupported-type-radar`: in `REASONS` for pages that test for them, and never returned, because scatter and radar charts are described.
- `unsupported-series-type`: a series has its own `type` that is not bar or line, or, in a pie or doughnut, not the chart's own type, or, in a radar, not radar, or, in a scatter chart, not scatter (except a `line` series that draws as a scatter series with `showLine: true`).
- `multi-line-title`: the chart title is a list that is empty or holds something other than text, or an axis title of a scatter chart runs over more than one line. A chart title given as lines of text is read as the lines joined by a space.
- `hidden-series`: a series starts switched off (`hidden: true`, or any other value Chart.js reads as true, such as `1` or `"yes"`) and `describe(config)` cannot be sure that the words would be true of the picture. That is when every series is off, the chart is stacked, a pie or polar area chart's dataset is off, the series that still show could not be described on their own (as when one side of a two-axis chart has nothing left), or switching the series off could change another warning or a count of points that share a spot.
- `stacked`: the bars or lines are stacked. Four kinds of stacked chart are described. A bar or line chart with one series is described as if it were not stacked. Bars of two or more series, stacked on both axes, are described as stacked, with the highest and lowest total, when every value is 0 or more, no value is missing, no dataset sets `stack`, there is one value axis, the value axis is not logarithmic and does not start above 0 (it sets no `min` above 0, and does not turn `beginAtZero` off without a `min` or `suggestedMin` of 0 or less), and the category axis sets no `min` or `max`. Lines of two or more series, stacked on the value axis, are described as stacked lines where no series is filled, and as stacked areas where every series is filled (`fill` is `true`, `"origin"`, `"start"`, `"stack"`, or `"-1"` where the dataset before is the series below), with the highest and lowest total. The same conditions on values, datasets and axes apply, except that the value axis may start above 0. Also, the chart is not horizontal, no series sets `stepped` or `spanGaps` or turns `showLine` off, and an area chart has no reversed value axis, keeps the filler plugin's own `drawTime` and fills each area in a colour that can be seen.
- `named-stack-groups`: a dataset sets `stack`.
- `multiple-value-axes`: the chart has more than one value axis, and it is not the one two-axis chart that is described: an upright chart of bars, lines or both, with two to four series whose names differ, and exactly two linear value scales, one on the left and one on the right. Neither scale may set `min`, `max`, `suggestedMin`, `suggestedMax`, `reverse`, `stacked`, `stack`, `stackWeight` or `display: false`; `options.scales` holds no third scale, `options.scale` sets nothing about a value scale, and the category axis is not reversed or cut to a window. A scale with the id `y` whose title is laid off the canvas is also refused.
- `time-scale`: the category axis is a time axis, or a `timeseries` axis whose dates are out of order or repeated.
- `point-data`: the data of a bar or line chart is a list of points, such as `{ x, y }`.
- `range-data`: the data holds `[low, high]` pairs that are not the floating bars this library describes (`docs/STANDARD.md`, "Floating bars"). For example, a series that is not bars, a row that is not a pair of two numbers, more than four series, stacked bars, floating bars on two value axes, or a value axis that sets an end, is reversed or is logarithmic.
- `object-data`: the data is an object of named values, not a list.
- `missing-labels`: the category names are missing or empty.
- `non-string-label`: a category name is not text.
- `null-values`: a whole scatter row is `null`, a value is `null` past the last label (or axis name), or a radar, pie or doughnut list with a `null` is not the same length as its labels. Any other missing value is described (see [A chart with a missing value](#a-chart-with-a-missing-value)).
- `non-numeric-values`: a value is not a finite number.
- `multi-dataset-pie`: a pie or doughnut has more than one dataset, which Chart.js draws as rings.
- `pie-length-mismatch`: a pie has a different number of names and values.
- `partial-circle`: a pie or doughnut does not draw a whole circle (`circumference` is not 360). Chart.js reads `circumference` from the dataset, from the dataset's own `datasets.<type>` entry, from `options.datasets.<type>` and from `options`, and the first that is set decides. `null` is a value that draws no arc, so it is refused too.
- `non-finite-total`: the values add up to more than a number can hold.
- `invalid-config`: the config is malformed, or it sets something that would make the words differ from the picture, such as a window on the category scale that leaves a category out where the words cannot say which categories the picture shows (`docs/STANDARD.md`, "A window on a category scale"), `parsing: false` on a bar or line chart with plain numbers, `options.plugins: null`, a radar value outside the scale's `min` or `max`, or a bar or line value past a set end of the value axis where the words cannot say truly what the picture leaves out (`docs/STANDARD.md`, "A value axis that leaves values out"). Where they can, the chart is described and says which values the picture does not show. A radar series that is not drawn, and radar axis names that are not drawn, are described with a warning.
- `builder-error`: the config passed the checks, but writing the words failed. A radar also gets this reason on a page that has not loaded `chartjs-radial.js`, and `describeChart` gets it on a page that has not loaded `chartjs-drawn.js`.

`describeChart(chart)` gives every reason above, and four more of its own:

- `already-checking`: another call is redrawing this chart now, as happens when a plugin's draw hook calls `describeChart`. The first call goes on; call from `onComplete` or from your own code instead.
- `not-a-chart`: what it was given is not a Chart.js chart.
- `not-drawn`: the chart is not laid out yet: it has no chart area or no size, its canvas is not in the page, or a series has no elements yet.
- `drawn-differs`: the chart Chart.js drew shows something else than the words say, or the call cannot tell. That is: a config the page changed without `chart.update()` (a category added with no update among them); another value, series, type, scale, direction, name or title than the words (a legend that reads another name than the words, a category drawn as another name, a reversed or logarithmic axis the words do not say, ends the words do not name, a radar's ring labels, first axis or axis angles away from their places); a chart still animating, an animation stopped part way or that loops, and a mark drawn away from its value; a pie or doughnut segment that ends with another hole or sweep, a doughnut drawn as a ring where the words name a pie, and a segment with a list for a fill or a fill that cannot be read; a series that draws a line the words do not mention, or a filled area they do not describe; radar axis names drawn between the axes or at another size, and a radar with no scale; a legend drawn where the words say there is none, and two names a reader cannot tell apart (series, segments, categories and axis names, a number and its text included); and a scatter axis title drawn that the words do not name. A chart whose picture only shows less than the words say is not refused: it is described with a warning for each thing it hides (a plot or radius under 10 pixels, a segment under 1 pixel along its rim, a mark or line a reader cannot see, a series, segment or name that leaving out of a redraw changes too little, two series that draw the same pixels, bars of different categories drawn over each other, a legend whose keys look alike, a wide line on a chart with several, a canvas the page painted on, and a canvas that cannot be read). `explainChart(chart)` says which, and gives every warning.

`invalid-config` also covers a bar, line or pie chart whose picture would not match the words. A series or segment the config draws where nobody can see it, a series under another's fill, bars that overlap, a bar series behind another, a doughnut of outlines, a pie or doughnut option that only changes what is shown, a scatter line that is not drawn or is filled, radar axis names that are not drawn or are covered, a title or axis title laid off the canvas by a negative padding, a `devicePixelRatio` below 0.3 and a `clip` over 1e38 pixels, are not refused: they are described with a warning (see above). The library refuses a chart with:

- a tick `callback` on the category axis of a bar or line chart, which can draw other names than the ones the words use. `describeChart` reads the names the chart drew instead: it allows one on a category axis whose names it can compare with the words, and returns `drawn-differs` where they differ.
- a pie or doughnut whose values are all zero. Segments that all have one colour with no border between them are described, with a `same-colour` warning.
- a pie or doughnut that sets any `scales`, or a polar area chart that sets a scale other than `r`.
- a radar whose `z` on `grid` or `ticks` is a function or not a number. Grid lines or ring numbers drawn over the series (`z` above 0) are not refused.
- a text size or colour the library cannot read (a title, a legend, tick text or an axis title), such as `hwb()`, `lab()`, `color()`, `calc()`, or a value from a function. A bar, line or pie colour it cannot read is not refused: the chart is described with no warning. (`describeChart` refuses a pie with a fill no canvas reads, as `drawn-differs`.)
- an option that makes Chart.js throw, such as `layout: null` or a scale's `ticks: null`.
- a size that cannot be read: a padding, text size, legend box width, legend label padding, tick count or grid line width that is a function or not a number. A size that can be read and is over its limit is not refused: the chart is described with no warning (see above). A point radius or line width over 20 on a bar or line chart is not refused either: the chart is described with no warning.
- an animation given by a function, with a `delay` or `duration` that is not a finite number, with an end value (`to`) or that loops (`loop: true`), each also under `transitions.default`, or a `devicePixelRatio` that is a function, text or negative. A ratio below 0.3 is described with a warning (see above).
- a title, subtitle or axis title whose text is a function. `describeChart` reads a chart title given by a function where Chart.js drew a string, and describes the chart as if that string were written as the title. `describe(config)` cannot see it and refuses.
- a scale hook function such as `afterDataLimits`, a `ticks.count` that is not a number, or a tick `callback` or `format` beside a `min` or `max` on the value axis.
- a series label that is a list.
- a legend that may be drawn with its own `generateLabels`, which can name the series as something else. `describeChart` allows one where every entry it draws is, apart from its text, the entry Chart.js's own function gives (the same colours, key and state), with no series listed twice. It then compares the text with the words, and returns `drawn-differs` where an entry reads otherwise or a name is left out.
- a bar with a negative `clip`, or a `minBarLength` or an `inflateAmount` over 1 pixel either way, which paint a bar away from its value or cut it.
- a bar or line value outside a `min` or `max` the author set.
- a pie or doughnut `rotation` or `radius` the words cannot place, a `weight` that is not a number, a `spacing`, `offset` or `borderWidth` that is negative, text or not a number, a `circular` other than `true` or `false`, a `clip` that is not `false`, `null`, a number or edges, a `layout.padding` the library cannot read or that is negative, and any of these options set by a getter or setter.
- radar axis names rewritten by a `callback`, drawn half a step from their axes (`centerPointLabels`), or set to `null`.
- two series, or two pie segments, whose names differ only in letter case, spaces or characters a page draws as nothing, such as "Control" and "control".

A page-wide Chart.js default that makes a title or an axis title not drawn, drawn under 6 pixels or below 0.2 opacity, or placed at a `position` Chart.js does not lay out (anything but `top`, `bottom`, `left` or `right`) leaves that title in the words and adds a `title-not-seen` warning for it ("The picture does not show the title "Sales by day" clearly.", or "The picture does not show the x-axis title "Day" clearly."). A title the config itself sets under 6 pixels, below 0.2 opacity or at such a `position` is left out of the words with no warning, as `describe(config)` leaves it out. A title that is `display: false` in the config is not in the words, so it is not warned of. An axis title needs `display: true`, as it does in Chart.js. A legend that Chart.js does not draw, or draws in such text, changes only the radar's words ("There is no legend." when it is turned off; a radar legend drawn too small or faint is described with the warning "The picture does not show the legend.") and, for a bar or line chart with one series, whether the short description names that series.

A scatter chart is refused, with one of the reasons above, when its picture would not match the words: a point Chart.js does not draw (zero or below on a logarithmic axis, or outside a `min` or `max` the author set; a row with no x or y is not a point and is described as such), a series hidden by any `hidden` value that is not false, a `min` and `max` that meet, a `showLine` given as a function, numbers with no x, a stacked axis, a second axis, a dataset of another type (a `line` series is described where it draws the same picture as a scatter series with `showLine: true`), or `parsing` set at any level. An axis title drawn in a transparent colour is left out, and the words then say that axis has no title. A tick label function is allowed. A series is named whether or not the legend is drawn. The words give facts only: the points, the series, what each axis shows, the lowest and highest x and y values, and every point in a table. They never say how the two measures relate.

## Mermaid diagrams

chart-mermaid-describe describes 25 types of Mermaid diagram.

- Each type has its own module in `src/mermaid/`, named `mermaid-accessibility-<type>.js`.
- A module gives a short and a detailed description for each diagram. Both follow what Mermaid draws.
- The manifest `MERMAID-EXPORT.json` names the Mermaid version these files were exported against: 11.17.2.
- The modules are ready for Mermaid 13's flowchart and sankey diagrams, though 11.17.2 is still the tested version, and on 13 the page must also load DOMPurify.

The 25 types are:

- architecture
- block
- c4
- class
- cynefin
- er
- flowchart
- gantt
- git
- info
- ishikawa
- kanban
- mindmap
- packet
- quadrant
- requirement
- sankey
- sequence
- state
- timeline
- treemap
- treeview
- user-journey
- venn
- wardley

The folder also holds modules for the Mermaid forms of the three chart kinds above (`pie`, `radar` and `xychart`). That makes 28 modules in all: the 25 types and the three charts.

For a Mermaid pie, radar or xychart, call `getDiagramDescriptions` as for any other type. Its module reads the data and passes it to the builder for you. Call a builder yourself only when you hold the data and have no Mermaid diagram. See the worked examples below.

### How to call a module

Start with the type name. Do not type it yourself. Ask the library:

```js
const diagramType = window.MermaidDiagramDetection.detectDiagramType(code);
```

The names it gives are those the modules declare, such as `flowchart`, `stateDiagram`, `userJourney` and `pieChart`. Some differ from the file-name forms in the list above: `state` is `stateDiagram`, `user-journey` is `userJourney` and `pie` is `pieChart`. A wrong name gives a fallback sentence, not a description.

Then draw the diagram, and pass the drawn SVG element, the source and the type name to `window.MermaidAccessibility.getDiagramDescriptions(svgElement, code, diagramType)`. You get back a promise of `{ short, shortHTML, detailed }`.

Here is the whole call, as one function:

```js
mermaid.initialize({ startOnLoad: false });

let counter = 0;

async function describeDiagram(code, holder) {
  // Use a new id for every call.
  const id = "diagram" + ++counter;
  let svg;

  try {
    ({ svg } = await mermaid.render(id, code));
  } catch (error) {
    // A failed render leaves a stray element in the page. Remove it.
    for (const stray of [id, "d" + id]) document.getElementById(stray)?.remove();
    throw error;
  }

  holder.innerHTML = svg;

  // Let the library find the type name. Do not type it yourself.
  const diagramType = MermaidDiagramDetection.detectDiagramType(code);

  return MermaidAccessibility.getDiagramDescriptions(
    holder.querySelector("svg"),
    code,
    diagramType,
  );
}
```

Four points about it:

- `mermaid.render` rejects when the source has a mistake, so catch the error.
- A failed render leaves one element behind, with the id `d` plus the id you gave. The function removes it.
- Call `getDiagramDescriptions` only after the render has worked. On a half-written diagram it can still describe the half it can read, although Mermaid drew nothing.
- Pass the type name from `detectDiagramType`.

Put the words in your page like this:

```js
const words = await describeDiagram(code, holder);

shortElement.innerHTML = words.shortHTML;

if (words.detailedIsAuthorText) {
  detailedElement.textContent = words.detailed;
} else {
  detailedElement.innerHTML = words.detailed;
}
```

The safety rule: when the author wrote `accTitle:` or `accDescr:`, the library does not escape that text. Show `shortHTML` with `innerHTML`, never `short`. Show `detailed` with `textContent` whenever `detailedIsAuthorText` is true. Never pass author text to `innerHTML`.

Load the files in the order `test/mermaid/standalone.html` lists them.

### When there is no Mermaid description

A Mermaid result has no `supported` field.

- When the library has no module for the type, `short` ends "No generated description is available for this diagram type."
- When a module fails, `short` ends "A description could not be generated for this diagram."
- In both cases, `detailed` has the heading "Description not available".

The result carries no flag for these cases. When the author wrote `accTitle:` or `accDescr:`, that text replaces the message.

### The standalone page

[test/mermaid/standalone.html](test/mermaid/standalone.html) shows which files to load, and in what order. It loads:

- Mermaid 11.17.2 from the jsDelivr CDN
- the 7 files of the Mermaid engine
- the 8 chart files
- the 28 type modules (the 25 types and the three charts)

The page has no input box and no button, and it describes nothing by itself. You need a network connection for Mermaid.

### How the Mermaid part is tested

`npm test` does not test the Mermaid modules. It runs the chart tests: the four builders and the Chart.js reader. A Mermaid pie, radar or xychart uses the same builders, so its wording is tested. The way its module reads the Mermaid source is not. This library holds no runner for the fixture pairs.

The 1,540 fixture pairs in `test/mermaid/fixtures/` are reference pairs, in 159 folders. Each pair has two files:

- a diagram source (`.mmd`)
- the description the engine gave for it (`.expected.json`)

`npm test` does not run them.

## What you get back

For a chart, you ask for a description in two steps:

1. Build a model from the chart's facts, with a builder such as `buildPieModel`. The model holds the words and marks which ones the chart's author wrote.
2. Turn the model into the form you need, with `renderText`, `renderMarkdown` or `renderHtml`.

The Chart.js call above does both steps for you. So does the module for a Mermaid pie, radar or xychart. The 25 Mermaid diagram modules use no model. They give you the words directly.

### The short and detailed descriptions

Every chart and every diagram gets two descriptions:

- **Short.** One or two sentences. Use it as an `aria-label` or a caption.
- **Detailed.** Headed sections. For a chart: how the chart is built, the main facts, and every value in a table. For a Mermaid diagram, the sections fit the type of diagram.

## Describe a chart from your own data: worked examples

Use a builder when you hold the data and have no Chart.js config and no Mermaid diagram. The worked examples use the calls from the steps above.

### A pie chart

Describe a pie chart:

```js
const model = ChartDescribeCharts.buildPieModel("Browser share", [
  { name: "Firefox", value: 40 },
  { name: "Chrome", value: 60 },
]);

// The short description, as plain text
ChartDescribeModel.flatten(model.short);

// The short description, as HTML
ChartDescribeRender.renderHtml(model, ChartDescribeRender.PROFILES.lines).shortHTML;
```

Both calls give this sentence. In HTML, the quotation marks come out as `&quot;`.

> A pie chart titled "Browser share" showing the distribution of two categories. Chrome is the largest segment at 60.0%, representing over half of the total.

`buildPieModel` sorts the array you pass in, so pass a copy if you need the original order.

For a doughnut chart, pass a third argument, `{ chartWord: "doughnut" }`. The sentence then opens "A doughnut chart", and nothing else in it changes. The only words it takes are `"pie"` and `"doughnut"`; any other word throws a `TypeError`.

### A bar chart

A bar chart works the same way. You pass `buildXychartModel` a chart in this shape:

```js
const model = ChartDescribeCharts.buildXychartModel({
  type: "xychart",
  title: "Sales",
  accTitle: "",
  accDescr: "",
  orientation: "vertical",
  xAxis: { kind: "band", title: null, categories: ["jan", "feb", "mar"] },
  yAxis: null,
  series: [{ kind: "bar", name: null, values: [40, 60, 80] }],
});

ChartDescribeModel.flatten(model.short);
```

> A bar chart titled "Sales" for three months. Values range from 40 to 80 with an average of 60.

The library saw that the labels are month names, so it says "three months". With labels it does not recognise, such as `north`, `south` and `east`, it says "three categories".

A line or bar chart read from a Chart.js config also says where its series have the same value, in the detailed description only:

> "Girls" and "Boys" have the same value at "Tue" and "Thu".

It says `have the same values throughout.` where series match all along. It names up to four labels, and counts them from five: `at seven of the 10 days`. The values must be exactly equal, and three or more series are told only where they match all along. From your own data, pass `{ saysSameValues: true }` as the second argument of `buildXychartModel`. The full rule is in [docs/STANDARD.md](docs/STANDARD.md).

### A chart with a missing value

A line or bar chart can have gaps: a `null` or an `undefined` where a label has no value. The description uses the values there are, says which places have none, and shows "no value" in the table:

> The "Visits" series has no value for "Wed".

With five or more gaps in a series, it counts them: `has no value for five of the 10 categories`. Where series have gaps in different places, their averages are not compared.

Radar, pie, doughnut and scatter charts can have gaps too:

> No value on "English".
>
> Car has no value, so each share is a share of the other three.
>
> One more row has no y value, so it is not a point.

A scatter row that is `null` as a whole is refused. A chart with no values at all is refused with `no-data`. The full rule is in [docs/STANDARD.md](docs/STANDARD.md).

### A radar chart

For a radar chart, call `buildRadarModel`. It takes the title, the axes, the curves and some options. The best way to see the shape is in `test/goldens/`. That folder holds six files: `pie.json`, `doughnut.json`, `points.json`, `radar.json`, `chartjs-radar.json` and `xychart.json`. Each file holds many entries. Each entry records an input and the exact words the library gave for it. The inputs are stored in the test's own format, so you cannot paste them straight into code.

## Plain text, Markdown and HTML

This section is about charts. For a Mermaid diagram, `getDiagramDescriptions` gives `short` as plain text, and `shortHTML` and `detailed` as HTML. It gives no Markdown.

Every model turns into plain text and Markdown. Each call gives you `{ short, detailed }`:

```js
ChartDescribeRender.renderText(model);
ChartDescribeRender.renderMarkdown(model);
```

`renderHtml` gives you `{ shortHTML, detailed }`. The short HTML is named `shortHTML`, so you cannot mix it up with the plain `short`.

`renderHtml` needs a profile. A profile says how to lay out the HTML and which class names to use.

- Use the built-in profile, `ChartDescribeRender.PROFILES.lines`, unless your page needs its own class names. It writes plain headings, paragraphs, lists and tables.
- A page that wants its own class names can pass its own profile.
- `chartjs.js` shows one for pie charts: `composePie` writes the pie detailed description with section wrappers and class names.

### What a detailed description looks like

This is `renderMarkdown(model).detailed` for the pie chart above:

```markdown
#### Chart Construction

This pie chart titled "**Browser share**" shows the distribution of categories.

The chart shows two categories:

* Chrome
* Firefox

#### Key Insights

* **Chrome is the largest segment at 60.0%, representing over half of the total.**
* Total: 100
* Largest segment: Chrome (60, 60.0%)
* Smallest segment: Firefox (40, 40.0%)

#### Complete Data Points

* Chrome: 60 (60.0%)
* Firefox: 40 (40.0%)
```

## Safe output

For a chart from a Chart.js config or from your own data, the library escapes the author's words in its HTML and Markdown outputs. A title such as `<script>` comes out safe.

- `shortHTML` and `detailed` are escaped for HTML. You can set them with `innerHTML`.
- The Markdown output is escaped for Markdown.
- `short` is plain text and is not escaped. Set it with `textContent`, or as an attribute such as `aria-label`. Never set it with `innerHTML`.

Mermaid is different. When a diagram carries its own `accTitle:` or `accDescr:`, the library gives that text back as the author typed it. See [the first row of the Mermaid known issues for all types](docs/KNOWN-ISSUES.md#all-types).

## Tests

```
npm test
```

This runs Node's built-in test runner. There is nothing to install.

- The test files are named in `scripts.test` in `package.json`. Add a new test file to that list.
- Each of the 772 goldens in `test/goldens/` is a chart input with the exact output the library gave for it. If any word changes, a test fails.
- Further tests check that markup in a title or a label cannot get through.

The drawn-chart call (`describeChart`) needs a browser, so `npm test` checks only what it can do in Node. Its own tests draw charts in a headless browser:

```
node test/drawn/run-drawn.mjs --chartjs <path to chart.umd.js 4.5.1> --playwright <folder that has Playwright>
```

The library does not install Playwright. Point `--playwright` at a folder that already has it.

## Why it describes charts and diagrams in words

We give you a written description, not an interactive chart or another alternative. A screen reader reads written words without any new controls to learn, and the words still work in print and in a document you share.

The descriptions follow the practice educators recommend for describing diagrams. The detailed description uses the structure that screen reader users and many neurodivergent readers value: headings to move between sections, lists for the facts, and a data table wherever the data allows one.

Our Mermaid descriptions follow the same principles, and apply them in the way each type of diagram needs. A Gantt chart and a mindmap, for example, are described in different ways.

Many descriptions have a Key Insights section. It gives you, at a glance, what a sighted reader takes from the picture in its first 10 to 20 seconds. For a chart, that is the largest and smallest values and the total.

## How it differs from other tools

Other projects also help people who cannot see a chart. We know of these three, and we describe them as we understand them:

- **chart2text** writes summaries of charts with trained language models. chart-mermaid-describe uses fixed rules, so its output is the same every time, and you can read the rule behind any sentence.
- **Olli** builds a tree that a screen reader user can move through, from a chart specification. chart-mermaid-describe makes no interface. It writes words, and you place them in your own page.
- **Apple's `AXChartDescriptor`** lets an app describe a chart to VoiceOver on Apple devices. chart-mermaid-describe works on the web and in Node, and it can write HTML and Markdown.

chart-mermaid-describe covers five kinds of chart (bar and line, pie and doughnut, polar area, radar, and scatter and bubble), fewer than a general chart tool would. It also describes 25 types of Mermaid diagram, such as flowcharts, Gantt charts and sequence diagrams.

## Known issues

Most known issues in the chart descriptions need an unusual chart. These are the ones an ordinary chart can meet:

- A percentage from the average can differ by a point or two from the one you would work out from the printed average.
- A median can print with one more decimal than the rounding rule needs.
- Two curved solid areas, with the back one hidden, get no warning that it cannot be seen.

The Mermaid descriptions have their own list, by diagram type. Rows marked "Rare" need an unusual diagram. Other rows can affect an ordinary diagram. For example:

- **Flowchart.** A link label that is not a condition still reads as one: `-->|go on|` reads "If go on", and a label that starts with "if" reads "If if approved".
- **State diagram.** The description sorts states into completion, error and operational groups by the words in their names. It can misfile a state: `Published` reads as operational, and `Fail2Ban` or `NotDone` can land in the wrong group.
- For Mermaid, when a diagram carries its own `accTitle:` or `accDescr:`, the library uses that text as typed and does not escape it. See [the first row for all types](docs/KNOWN-ISSUES.md#all-types).

The full lists are in [docs/KNOWN-ISSUES.md](docs/KNOWN-ISSUES.md). Each Chart.js entry has an example.

## Licence

MIT. See [LICENSE](LICENSE).
