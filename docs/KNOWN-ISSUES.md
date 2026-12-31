# Known issues

These are the limits we know about, in two lists: one for the Chart.js descriptions and one for the Mermaid descriptions. The [README](../README.md) names the ones you are most likely to meet.

## Known issues in the Chart.js descriptions

These are behaviours we know about and have chosen to leave for now. Each entry has three parts:

- what you see
- a small input that shows it
- why it stays

We checked each example on version 0.1, with Chart.js 4.5.1.

Three terms help:

- The index scale is the one that carries the category names, usually the x-axis.
- A window is a `min` or `max` that hides some of the categories.
- A double is the number format JavaScript uses for every number.

### Cases an ordinary chart can meet

Ordinary decimal values, two solid areas or a pie value of 0 are enough to meet these.

#### Two curved solid areas with the back one hidden get no warning

**What you see.** A line chart fills the area under two curved lines with solid colour. The area drawn on top covers the other one, apart from a dot at each edge of the plot. Neither call says so.

**Example.** `{ type: "line", data: { labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], datasets: [{ label: "Enrolled", data: [30, 32, 35, 33, 36], fill: true, borderColor: "#1f77b4", backgroundColor: "#1f77b4", tension: 0.4 }, { label: "Completed", data: [20, 31, 22, 32, 30], fill: true, borderColor: "#ff7f0e", backgroundColor: "#ff7f0e", tension: 0.4 }] } }`. The picture shows "Enrolled" only, and two orange half-dots for "Completed". Both calls read "A line chart over five days. The "Enrolled" series shows the highest overall values." and give no warning. The words still give every value of both series.

**Why it stays.** `describe(config)` does not work out where a curve runs, so it says nothing about curved areas. We have not found a safe way for `describeChart` to say it either. A see-through fill (`backgroundColor` with some transparency) shows both series.

#### A radar series mostly under another's solid fill gets no warning

**What you see.** A radar chart fills two series with solid colour. The one drawn on top covers most of the other. Neither call says so.

**Example.** `{ type: "radar", data: { labels: ["English", "Maths", "Science", "Art", "PE", "French", "History", "Music", "Drama", "Latin"], datasets: [{ label: "Girls", data: [90, 90, 90, 90, 90, 90, 90, 20, 90, 90], fill: true, borderColor: "#1f77b4", backgroundColor: "#1f77b4" }, { label: "Boys", data: [60, 60, 60, 60, 60, 60, 60, 60, 60, 60], fill: true, borderColor: "#ff7f0e", backgroundColor: "#ff7f0e" }] }, options: { scales: { r: { min: 0, max: 100 } } } }`. "Boys" shows only around "Music". Its other nine points are under "Girls". Neither call gives a warning. The words still give every value of both series.

**Why it stays.** Part of "Boys" can be seen. A warning for the hidden part needs a new sentence and a check on every value. We have not built that. A see-through fill shows both series.

#### A pie value of 0 is told as a segment the picture does not show

**What you see.** A pie chart has a value of 0. `describeChart` says the picture does not show that segment. `describe(config)` does not.

**Example.** `{ type: "pie", data: { labels: ["Bus", "Car", "Walk", "Bike"], datasets: [{ label: "Visits", data: [12, 0, 5, 3], backgroundColor: ["#005c84", "#c65300", "#2e7d32", "#6a1b9a"] }] } }`. `describeChart` says "The picture does not show the "Car" segment." The words give "Car: 0 (0.0%)".

**Why it stays.** The sentence is true, because a value of 0 has no slice to draw. It may not be news to the reader. Leaving it out needs a separate rule for 0, and we have not added one.

#### A percentage that differs by a point from the one the printed average gives

**What you see.** The sentence that gives the highest or lowest value works its percentage from the exact average. The average line prints one more decimal when the two would disagree. That one decimal is not always enough.

**Example.** A bar chart of `[0.6, 0.4, 0.1]` reads "64% above the average." beside "Average value: 0.367." Worked from 0.367, the figure is 63%.

**Why it stays.** The percentage is right. In 2,000 made-up lists, 43 still differed and none by 5 points or more. More decimals are harder to hear.

#### A median exactly a twentieth of the range from a shorter figure can print one more decimal

**What you see.** The median is correct, but it can carry one decimal more than the rounding rule needs.

**Example.** `[-12.2, -12.8, -12.9, -12.4, -12.9, -13, -12.6, -12.6, -12.7, -12]` reads "Median value: -12.65." The rounding rule would print -12.7. `[0.21, 0.19, 0.2, 0.11, 0.12, 0.16]` reads "Median value: 0.175" where the rounding rule would print 0.18.

**Why it stays.** The printed figure is the exact median, so nothing is wrong. It is only longer than it needs to be at an exact tie.

### Numbers very close together or very large

These need values that differ only in the last digits, or whole numbers from 2^53 up.

#### An average printed as an end of the range

**What you see.** Values can sit a few places apart in the last digit. The average can then print as the lowest or highest value. The exact mean lies between them.

**Example.** `[2, 2.0000000000000004]` reads "Values range from 2 to 2.0000000000000004 with an average of 2." The exact mean is 2.0000000000000002. Seven values of 2.71828182846 and one of 2.7182818284599986 read "with an average of 2.71828182846". That is the top end, although the mean is an eighth of the range below it.

**Why it stays.** A fix has to judge the average on exact digits. The search for a figure then goes beyond 17 figures. We measured it and chose not to build it yet. Values this close together are rare in real data.

#### A median half way between two adjacent doubles prints as one of them

**What you see.** The exact median can lie half way between two values. The median line then names one of them.

**Example.** Four values of 5 and four values of 5.000000000000001 read "Median value: 5." The exact median is 5.0000000000000005.

**Why it stays.** The exact-digit work that would cure the average above would cure this too. It stays for the same reason.

#### From 2^53 up, an average can print as an end

**What you see.** Take whole numbers at or above 2^53. The average can print as the highest value although the exact mean is slightly below it.

**Example.** Seven values of 1e18 and one value three doubles below read "Values range from 999999999999999600 to 1000000000000000000 with an average of 1000000000000000000."

**Why it stays.** A printed end is the shortest digits of its double, not the double's exact value. No figure is both near the exact mean and between the two printed ends, so no change in digits can name it.

### Settings on the index scale and the value scale

These depend on how the scales are set.

#### Some charts whose categories run backwards are not told so

**What you see.** A bar or line chart with `reverse: true` on its index scale says "The x-axis is reversed." It does not say so where:

- `reverse` is written as anything but `true`, such as `"yes"`, `"false"` or `1`. Chart.js draws the chart backwards for all three.
- a horizontal chart has a number scale (`type: "linear"`, for example) as its index scale. Chart.js draws that scale from the bottom up, so without `reverse` the first category is at the bottom and nothing says so. With `reverse: true` the first category is at the top, the usual place.
- an upright chart has a number scale whose category names are not numbers that rise.
- a dataset is moved to another index scale.

**Why it stays.** Nothing the description says is untrue.

#### Text category names on a linear or logarithmic index scale

**What you see.** The index scale can be set to a linear or logarithmic type. The library still describes the text names as categories. Chart.js parses each name as a number, so it has no place to put a bar.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { x: { type: "linear" } } }`. The library reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 parses the five names to NaN on a linear scale and to null on a logarithmic one.

**Why it stays.** Text names on a number scale are a mistake in the chart's own settings, and the chart shows it. A refusal needs a check on the scale's type for every bar and line chart. We have not added it.

#### A window on a linear or logarithmic index scale is often not mentioned

**What you see.** Years and other numbers written as text can sit on a linear or logarithmic index scale, and a `min` or `max` there hides some of them. The library describes every category, and works the lowest value and the change over time from all of them. A line or area chart with a `linear` scale also says which categories the picture shows. No other chart does. It is left out where:

- the chart has a bar dataset, or the scale sets `offset` or `grace`;
- the scale is logarithmic, or the window is set on `options.scale`;
- no category is inside the window, or the categories inside it are not one unbroken run;
- an end is set exactly on the only category shown, or `min` equals `max`;
- a hidden category is closer to the window than one twentieth of its width. With categories one apart, a window wider than about 20 is never mentioned;
- a point's radius and border together reach more than 12 pixels;
- a dataset has no value at some category, has a value of 0 or less on a logarithmic value scale, or is moved to another index scale;
- one end is unset and the scale sets `suggestedMin` or `suggestedMax` for it, `beginAtZero`, or `ticks.stepSize`, `count`, `maxTicksLimit` or `precision`;
- by `describeChart`, every series is switched off.

**Where it can be wrong.** The library checks the paragraph against charts drawn at 800 by 400 and at 320 by 200 pixels. On a smaller chart, part of a point outside the window can show at the edge.

**Example.** A bar chart has `labels: ["2019", "2020", "2021", "2022", "2023"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { x: { type: "linear", min: 2021 } } }`. Chart.js 4.5.1 shows 2021 to 2023. The library describes all five years and does not mention the window. `describeChart` warns "The picture cuts off part of "S" at the edge of the plot."

**Why it stays.** Chart.js pads the scale of a bar chart and draws a category just outside the window. How far it pads depends on the size of the chart, which a config does not hold.

#### A `timeseries` chart is described only when its dates are in order

**What you see.** Chart.js places the points of a `timeseries` axis by date, not in the order you write the labels. The library describes such a chart only when the dates rise in the order written and none is repeated. It then tells the dates as the labels are written. Otherwise it refuses the chart with the reason `time-scale`. It reads labels as dates when every one is an ISO date or date-time string, every one is a number, or every one is a `Date`. Numbers and `Date` objects that do rise are still refused, with the reason `non-string-label`. Other labels are read as category names, although a date adapter can draw them somewhere else.

**Example.** A line chart has `labels: ["2026-03-01", "2026-01-01", "2026-05-01", "2026-02-01", "2026-04-01"]` and `options: { scales: { x: { type: "timeseries" } } }`. The library refuses it. A chart with labels `["Jan", "Feb", "Mar", "Apr"]` on the same axis is described, and Chart.js 4.5.1 with `chartjs-adapter-date-fns` 3.0.0 draws all four points at one place.

**Why it stays.** The library has no date adapter, so it cannot tell how one would read other text.

#### An `indexAxis` other than "x" or "y" is read as "x"

**What you see.** `indexAxis` can hold another value, such as "Y" in capitals. The library then describes the chart as one drawn with its categories along the x-axis. Chart.js throws for such a chart on its own. Beside a dataset with a valid axis, it draws the other dataset with its values read as positions, not as the numbers you gave.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { indexAxis: "Y" }`. The library reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 throws `Cannot read properties of undefined (reading 'axis')`. Now give one dataset `indexAxis: "x"` and the other `indexAxis: "z"`. The library reads "A bar chart for five categories. The "S" series shows the highest overall values." Chart.js 4.5.1 draws the second dataset's values of 5 to 45 as the positions 0 to 4.

**Why it stays.** A value other than "x" or "y" is a mistake in the chart's own settings, and on its own the chart does not draw. A refusal needs a check on the value in every place Chart.js reads it. We have not added it.

#### A value scale set to `type: "category"` is described by its values, where Chart.js draws positions

**What you see.** The scale that carries the values is the vertical scale of a vertical bar or line chart. You can set it to the category type. Chart.js then places each value at its position in the list, as 0, 1, 2 and so on. The bars or the line follow those positions, not the values. The library describes the values.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { y: { type: "category" } } }`. The library reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 reads the five values as 0, 1, 2, 3 and 4.

**Why it stays.** A category scale for the values is a mistake in the chart's own settings, and the chart shows it. A refusal needs a check on the type of the value scale for every bar and line chart. We have not added it.

#### A value only just past a set end can show at the edge

**What you see.** The description says the picture does not show values under 25. A value of 24.9 on an axis from 25 to 50 still shows the cut-off top of its point on the bottom edge, and a bar of 24.999999999 shows as a hairline.

**Why it stays.** Chart.js draws a point whose centre is within its own radius and border of the plot. How many pixels that is in values depends on the size of the chart, which a config does not hold.

#### A series switched off counts as something left to see

**What you see.** `describeChart` describes a chart whose only values inside the set ends belong to a series that is switched off. Its sentence about the set end is true, and it also warns that the series is switched off.

### A list given its own `map` method

Only an array that has lost or replaced its `map` method triggers these. Ordinary arrays never do.

#### A pie whose data or labels have lost their `map` method describes a chart where Chart.js throws

**What you see.** A pie chart can have a `data` array or a `labels` array with a null prototype. The library describes it. Chart.js 4.5.1 throws when it draws the same chart: `t.data.map is not a function` for `data`, and `e.labels.map is not a function` for `labels`. A `data` array throws only when no colours are set. A `labels` array throws whether colours are set or not.

**Example.** `{ type: "pie", data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: Object.setPrototypeOf([4, 1, 1], null) }] } }` reads "A pie chart showing the distribution of three categories. A is the largest segment at 66.7%, representing over half of the total." Put the null prototype on the names instead and you get the same sentence: `{ type: "pie", data: { labels: Object.setPrototypeOf(["A", "B", "C"], null), datasets: [{ label: "S", data: [4, 1, 1] }] } }`.

**Why it stays.** Only an array that has lost its `map` method triggers it. Ordinary arrays never do. For `data`, a refusal that matches Chart.js exactly needs a check on Chart.js's colour settings. We have not added that check, or a check for `labels`.

#### A `datasets` array with its own `map` is refused

**What you see.** The library refuses the chart as `hidden-series`. Chart.js draws it.

**Example.** A bar chart has a `datasets` array with its own `map` function that returns a different series. The library refuses it with the reason `hidden-series`. Chart.js draws the real dataset.

**Why it stays.** The library builds its series by calling `datasets.map`. The replaced `map` returns objects that carry no `shown` flag. A fix means reading `datasets` by index, as `labels` are now read. We have not made that change.

#### A list of category names on the scale with its own `map` names other categories than Chart.js draws

**What you see.** You can set the category names on the scale (`options.scales.x.labels`). If that list has its own `map` function, the library names the elements of the list. Chart.js copies the list with `map` and draws whatever `map` returns.

**Example.** A bar chart has `data: { labels: ["A", "B", "C", "D", "E"], datasets: [{ label: "S", data: [10, 20, 30, 40, 50] }] }`. Its `options.scales.x` is `{ type: "category", labels }`. The `labels` list is `["P", "Q", "R", "S", "T"]` with its own `map` that returns `["X", "Y", "Z", "U", "V"]`. The library reads "The highest value, 50 at "T", is 67% above the average." Chart.js 4.5.1 draws the categories X, Y, Z, U and V.

**Why it stays.** Nobody replaces `map` on an option array in ordinary use. A refusal needs a check that the list's `map` is the built-in one. That check would also refuse some lists Chart.js draws as written. We have not added it.

### Settings on `options.scale` (the singular spelling)

`options.scale` is meant for a radial scale. These three entries are about setting it on a bar or line chart.

#### A bar or line chart with a category list on `options.scale` is refused

**What you see.** You can set the names of the categories on `options.scale` (the singular spelling). Chart.js uses them for the category scale of a bar or line chart, before the names in the data. The library does not read them, so it gives no description for that chart. A chart whose scale entry (`options.scales.x`) carries its own list is refused too. Chart.js uses the entry's list there, not the one on `options.scale`.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scale: { labels: ["P", "Q", "R", "S", "T"] } }`. The library refuses it with the reason `invalid-config`. Chart.js 4.5.1 names the categories P, Q, R, S and T, where the data says A to E. Add `scales: { x: { type: "category", labels: ["V", "W", "X", "Y", "Z"] } }` and the library still refuses it, while Chart.js names the categories V, W, X, Y and Z.

**Why it stays.** `options.scale` is meant for a radial scale. Chart.js falls back to it for a bar's scale only when a scale entry leaves a setting unset. Reading the list the way Chart.js does would mean following that fallback and the entry's own list. Few people write this for a bar chart, and a refusal is safer than a description with the wrong names.

#### A window set on `options.scale` still describes every category

**What you see.** You can set `min` or `max` on `options.scale` (the singular spelling) of a bar or line chart. Chart.js then shows only the categories between them. The library describes every category. A window set on `options.scales.x` (the plural spelling) that leaves a category out is read: the chart says which categories the picture shows, or is refused where it cannot.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scale: { min: 1, max: 3 } }`. The library reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 shows the window 1 to 3, which is the categories B, C and D. The same window on the plural spelling, `options: { scales: { x: { min: 1, max: 3 } } }`, is refused with the reason `invalid-config`.

**Why it stays.** Few people set a window on `options.scale` for a bar chart. A refusal here would have to tell that case apart from charts whose own scale entries carry a window. We have not built that change.

#### `stacked` on `options.scale` stacks in Chart.js and is described as unstacked

**What you see.** You can set `stacked` on `options.scale` (the singular spelling) of a bar or line chart with more than one dataset. Chart.js stacks the datasets. The library describes them as separate series. `stacked` on `options.scales.x` or `options.scales.y` (the plural spelling) is read: bars stacked on both axes are described as stacked unless the value axis is logarithmic or starts above 0, or the category axis sets `min` or `max`. Lines and areas stacked on `options.scales.y` are also read as stacked, on the conditions the README gives. Most other stacked charts of two or more series are refused.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, a dataset "S" of `[10, 20, 30, 40, 50]`, a dataset "T" of `[5, 15, 25, 35, 45]` and `options: { scale: { stacked: true } }`. The library reads "A bar chart for five categories. The "S" series shows the highest overall values." Chart.js 4.5.1 stacks the two datasets. The value scale runs from 0 to 100, where the same chart without `stacked` runs from 0 to 50. With `options: { scales: { x: { stacked: true }, y: { stacked: true } } }` the library says the bars are stacked, with "S" at the bottom and "T" on top, and gives the highest and lowest total.

**Why it stays.** Few people set `stacked` on the singular spelling. A refusal means following the way Chart.js falls back to `options.scale`, as the two entries above describe. We have not added it.

### What the picture warnings can miss, or say wrongly

These need an unusual chart. They are about the warnings that say what a picture does not show (see the [README](../README.md#when-a-series-is-told-does-not-show)). The data words stay complete and true in every one.

In the examples, `describe(config)` reads the config, and `describeChart(chart)` reads the chart after Chart.js has drawn it. We ran each at screen ratios of 1, 1.25, 1.5 and 2, on a chart 600 by 400 pixels.

#### Two scatter series on exactly the same points may be told only at some screen ratios

**What you see.** One series hides the other completely. `describeChart` says so at screen ratios 1.25, 1.5 and 2, but not at 1. `describe(config)` never says so.

**Example.** `{ type: "scatter", data: { datasets: [{ label: "Girls", data, backgroundColor: "#1f77b4" }, { label: "Boys", data, backgroundColor: "#ff7f0e" }] } }`, where `data` is the points `{ x: i + 1, y }` for `y` in `[3, 4, 5, 6, 3, 4, 5, 6]` (give each series its own copy). The picture shows blue dots only. At ratio 1 there is no warning. At 1.25 and above, `describeChart` says "The picture does not show "Boys"."

**Why it stays.** The check reads the hidden point at the outer edge of its border, where the front point's faint border lets it through at some ratios.

#### Two lines in one colour are not told as the same colour when only one has dots

**What you see.** Two red lines, one with point markers and one without, can be hard to tell apart. Neither call says they share a colour.

**Example.** `{ type: "line", data: { labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], datasets: [{ label: "Girls", data: [12, 19, 7, 15, 10], borderColor: "red", backgroundColor: "red" }, { label: "Boys", data: [8, 11, 14, 9, 16], borderColor: "red", backgroundColor: "red", pointRadius: 0 }] } }`. There is no warning.

**Why it stays.** Two series are called the same colour only when they draw the same parts. A line with dots and a line without do not.

#### Radar keys that differ in border width are told as the same

**What you see.** Two radar series in one colour have different border widths. Their legend keys differ in width too. `describeChart` still says the keys look the same.

**Example.** Two radar series, "Car" and "Van", with the same `data: [80, 60, 70, 50, 40]`, `borderColor: "rgb(0, 0, 220)"` and `backgroundColor: "rgba(0, 0, 255, 0.4)"`. "Car" has `borderWidth: 6` and `pointRadius: 6`, "Van" has `borderWidth: 2` and `pointRadius: 2`. `describeChart` says "The picture's legend gives the series keys that look the same, so it does not show which is which. The picture does not show "Van"." The second sentence is true. The first is not: one key has a thick border and one a thin border.

**Why it stays.** The legend check does not compare border widths. Two series that differ only in this are hard to tell apart in the chart itself.

#### A radar under a very wide white grid gets no warning

**What you see.** A grid drawn over the series, wide and white, hides nearly all of them. Neither call says so.

**Example.** A radar chart with two series of `[7, 5, 8, 6, 9]` and `[6, 8, 5, 7, 6]` and `options: { scales: { r: { grid: { z: 1, color: "#fff", lineWidth: 20 } } } }`. Only a few marks near the centre show. There is no warning.

**Why it stays.** It needs a grid set to draw over the data, very wide, in the background colour.

#### A pie with a `weight` of -1 gets two different answers

**What you see.** `describe(config)` describes it and says the picture does not show the pie. `describeChart` refuses it.

**Example.** `{ type: "pie", data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: [4, 1, 1], weight: -1 }] } }`. `describe(config)` ends "The picture does not show the pie." `describeChart` returns `supported: false` with the reason `drawn-differs`.

**Why it stays.** A `weight` below 0 is a mistake in the chart's own settings, and neither answer says anything untrue.

#### Several see-through series on the same spots are told as not shown

**What you see.** Three series with see-through points sit on the same spots as a fourth, and are drawn over it. `describeChart` says the picture does not show each of the three, although their colour can be seen mixed into the dots.

**Example.** A scatter chart with ten points at `{ x: 1..10, y: 5 }` in four series, each with `pointRadius: 3` and `pointBorderWidth: 0`: "Boys", "Men" and "Dogs" in `rgba(220, 0, 0, 0.45)`, then "Girls" in `rgb(0, 0, 220)`. `describeChart` says "The picture does not show "Boys". The picture does not show "Men". The picture does not show "Dogs"." `describe(config)` says only that the three share a colour.

**Why it stays.** The check leaves one series out at a time. With the other two still there, the picture changes very little, so each is judged not to show.

#### An inner see-through radar area can be told as not shown

**What you see.** Radar areas sit inside one another, all see-through. `describeChart` can say the picture does not show the inner one, although it can be seen.

**Example.** Three radar series "S1", "S2" and "S3" on seven axes, with every value 90, 65 and 40, `borderWidth: 1`, `pointRadius: 0`, fills at 0.5 opacity in blue, orange and green, and `options: { scales: { r: { min: 0, max: 100 } } }`. `describeChart` says "The picture does not show "S3"." The inner green area is visible.

**Why it stays.** The check measures how much a series changes the picture, and an area seen through two others falls under its threshold. We have not changed the threshold.

#### A radar area under a nearly solid one is told as not shown

**What you see.** A nearly solid radar area is drawn over a smaller one. `describeChart` says the picture does not show the small one, although its shape shows as a darker patch.

**Example.** Five axes and `options: { scales: { r: { min: 0, max: 100 } } }`. "Big" has every value 90, `borderColor: "rgb(220, 0, 0)"` and `backgroundColor: "rgba(220, 0, 0, 0.9)"`. "Small" has every value 50, `borderColor: "rgb(0, 0, 0)"`, `backgroundColor: "rgba(0, 0, 0, 0.9)"` and `pointRadius: 0`. `describeChart` says "The picture does not show "Small"."

**Why it stays.** The same threshold as above.

#### A line with no dots does not draw a value that has a gap on both sides

**What you see.** A line chart has `pointRadius: 0` and some missing values. A value with a gap on both sides has no line to either neighbour and no dot, so the picture does not show it. The same is true of a first or last value next to a gap. The words still give it. Neither call warns about a single value. `describeChart` warns only when the whole series is not shown.

**Example.** `{ type: "line", data: { labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], datasets: [{ label: "Visits", data: [4, 7, null, 9, null, 5], borderColor: "#1f77b4", pointRadius: 0 }] } }`. The picture shows the line from 4 to 7, and shows neither 9 nor 5. The words give both, and neither call gives a warning. With the labels "Mon" to "Fri" and `data: [4, null, 9, null, 5]`, nothing is drawn at all. `describeChart` says "The picture does not show "Visits"." and `describe(config)` gives no warning. With a `pointRadius` of 3, the usual size, both pictures show every value.

**Why it stays.** The warnings are about whole series. A warning for a single value needs a new sentence and a check on every value. We have not built that.

#### One bar, or a scatter chart's line, painted in a wholly clear gradient gets no warning

**What you see.** One bar of a series, or the line that joins a scatter series' points, is painted with a gradient or a pattern that is clear everywhere. The picture does not show it. `describeChart` gives no warning. A whole series painted that way is still told as not shown.

**Example.** `{ type: "bar", data: { labels: ["a", "b", "c", "d", "e"], datasets: [{ label: "A", data: [10, 30, 20, 40, 25], backgroundColor: ["#36a2eb", "#36a2eb", clear, "#36a2eb", "#36a2eb"] }] } }`, where `clear` is a canvas gradient whose two stops are both `rgba(0, 0, 0, 0)`. The third bar is missing from the picture, and there is no warning. With `"rgba(0, 0, 0, 0)"` in place of `clear`, `describeChart` says some bars of "A" are not shown.

**Why it stays.** A gradient's colours cannot be read back, so the library judges it from the picture, and that check looks at a whole series. It never calls a plainly drawn series hidden because of its gradient.

#### An axis title on the right or at the bottom can be told as not shown when it shows

**What you see.** A title on a right or bottom axis has a negative padding on both sides. It can stay on the picture, and both calls still say the picture does not show it.

**Example.** A bar chart with `options: { scales: { y: { position: "right", title: { display: true, text: "Sales in pounds", font: { size: 24 }, padding: -60 } } } }`. The title shows. Both calls say "The picture does not show the y-axis title "Sales in pounds" clearly."

**Why it stays.** How far the axis moves depends on the width or height of its numbers, which only a drawn chart has. A wider rule also stopped warning about titles that had gone.

#### Two value axes: `describe(config)` does not warn of a right-hand title laid off the canvas

**What you see.** `describe(config)` asks this of the scale ids `x` and `y` only, so a right-hand title laid off the canvas gets no warning from it. The drawn call does warn.

#### A negative padding on an axis title can remove the axis numbers, with no warning

**What you see.** The numbers on the value axis are drawn off the picture. Neither call says so. The words still give every value.

**Example.** A bar chart with `options: { scales: { y: { title: { display: true, text: "Sales in pounds", padding: { bottom: -60 } } } } }`. The title shows and the numbers do not.

**Why it stays.** A warning about missing numbers needs a new sentence, which we have not written.

#### A title partly off the picture can be under half shown with no warning

**What you see.** The edge of the picture cuts most of a title off. Neither call says so.

**Example.** A bar chart 800 by 400 with `options: { layout: { padding: { left: -20 } }, scales: { y: { title: { display: true, text: "Sales in pounds", font: { size: 24 } } } } }`. Under half of the title shows.

**Why it stays.** The check compares what shows with the text drawn alone on the same canvas, so the part cut off by the edge is not counted against it.

#### `describe(config)` reads an axis title's padding under Chart.js's own defaults

**What you see.** A page changes `Chart.defaults.scale.title.padding`, and a `padding.y` on one chart then moves its title off the picture. `describe(config)` does not warn. `describeChart` does.

**Example.** A page sets `Chart.defaults.scale.title.padding = 4`. A bar chart has `options: { scales: { y: { title: { display: true, text: "Sales in pounds", padding: { y: -60 } } } } }`. The title does not show. `describeChart` says "The picture does not show the y-axis title "Sales in pounds" clearly." and `describe(config)` gives no warning.

**Why it stays.** `describe(config)` has only the config, so it reads it as Chart.js would with its defaults unchanged. Call `describeChart` where a page changes them.

#### A title about half covered by a bar can go unwarned

**What you see.** A bar is drawn over about half of an axis title, which is then hard to read. Neither call says so.

**Example.** A bar chart 320 by 200, with the labels "January" to "April", `data: [12, 19, 7, 15]`, `backgroundColor: "#888888"` and `options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: "Sales in pounds", color: "#000000", align: "start", padding: { bottom: -100 } } } } }`. About 48% of the title shows.

**Why it stays.** A rule strict enough to warn here also warned of titles that are plainly readable.

#### The short description can name a series that is switched off

**What you see.** A chart's largest series starts switched off. The short description says it shows the highest overall values, then says the picture does not show it. `describe(config)` and `describeChart` both do this.

#### A switched-off bar series too short to see

**What you see.** Every bar of a switched-off series would be under a pixel long. `describeChart` says nothing about it. `describe(config)` says the picture does not show it, because it is switched off.

**Example.** Bars of 500, 600 and 700, and a switched-off series of 2, 2 and 2.

#### `describeChart` can say a switched-off series is not shown without saying why

**What you see.** A series is switched off, and it would also be hard to see if it were on: it is clear, or lies under another series. `describeChart` says "The picture does not show "Staff"." and leaves out "because it is switched off."

**Example.** Bars of "Students" and "Staff", where "Staff" has a clear fill and border and is switched off.

#### A bar series behind another is not told when the series in front of both is switched off

**What you see.** Three bar series are drawn over one another and the front one is switched off. `describeChart` can stay silent about the back series being behind the middle one.

**Example.** Three bar series with `grouped: false`: "Students" in front, "Staff" behind it and "Visitors" at the back. With "Students" switched off, nothing is said of "Visitors" behind "Staff".

### Polar area charts

#### Some polar area charts are not described

**What you see.** Both calls refuse a polar area chart with two or more datasets, a reversed `r` scale, a value outside the scale's `min` or `max`, a negative or missing value, a set `angle`, or only one category.

**Example.** `{ type: "polarArea", data: { labels: ["A", "B"], datasets: [{ data: [1, 2] }, { data: [2, 1] }] } }` is refused with `multi-dataset-pie`.

**Why it stays.** The description says that every segment has the same angle and that a segment reaches further when its value is larger. In these charts that is not so, or there is nothing to compare, or one dataset can hide another.

### Scatter charts

#### Some `type: "line"` series on a scatter chart are still refused

A line series on a scatter chart is described when it draws the same picture as a scatter series with showLine: true. It is refused when it is listed first and you set no x scale, when its line is switched off, or when you set options for one series type only (options.datasets.line or options.datasets.scatter). describe(config) gives the reason unsupported-series-type; describeChart(chart) can give drawn-differs instead.

### Bubble charts

#### Some bubble charts are still refused

A bubble chart is refused, with the reason unsupported-type-bubble, when a bubble has no size, a size of 0 or below, or a size set by a function. It is also refused when only some bubbles carry a `_rRaw` size, when the drawn radii do not follow the `_rRaw` sizes, or when a series has another type.

#### A bubble hidden under another is not reported

A bubble wholly under a later one can leave no mark on the picture, and no warning says so. The data table still lists it. In a test of 304 random bubble charts, 22 charts had at least one such bubble.

#### The shape of the marks is not told

A bubble chart that draws its marks as squares or another shape is still described with the word "bubbles".

## Known issues in the Mermaid descriptions

We compared each description with the picture Mermaid draws, type by type, and fixed every sentence we found to be false on an ordinary diagram. The limits below remain. Some of them can mislead. Two labels help you read them:

- "Rare" marks a case that needs an unusual diagram.
- "Cause in Mermaid" marks a limit that comes from how Mermaid itself reads or draws the diagram.

### All types

- When a diagram carries the author's own `accTitle:` or `accDescr:`, the library uses that text as the description, as the author typed it, and does not escape it. `short` can then hold the `accTitle:` text and `detailed` the `accDescr:` text, with any HTML the author wrote. The return object flags each case with `shortIsAuthorText: true` or `detailedIsAuthorText: true`. `shortHTML` is always escaped. To stay safe, show `shortHTML` with `innerHTML`, or `short` with `textContent`. Show `detailed` with `textContent` whenever `detailedIsAuthorText` is true. Never pass author text to `innerHTML`.
- When an author's label contains quotation marks, the description puts its own quotation marks around it, so a listener cannot tell where the label ends (`"Say "hi" now"`).
- When an author's label already ends in a full stop, the description can add a second one (`"Done.".`).
- When two things in a diagram have the same name, the description names both the same way and does not say which is which.
- Where several items tie for "most" or "longest", the description names them all, however many there are.
- A `#` after a space in a frontmatter `title:` starts a YAML comment. Mermaid draws only the text before it, and the description follows the picture. For example, `title: Order #5` reads "Order". To keep the `#`, put the title in quotes.
- These types draw a frontmatter `title:` but do not read it: flowchart, sequence, user journey, gantt, quadrant, entity relationship, class, git graph, xychart and radar.
- Rare: in the frontmatter title reader used by state, requirement, packet, treemap, venn, treeView, wardley and cynefin, some forms read differently from the picture. A title with no space after the colon (`title:Cost`) is read although Mermaid draws no title. A YAML anchor or tag (`&x`, `!!str`) is read as part of the title. `title: 0` and `title: false` are read although Mermaid draws no title (cause partly in Mermaid). A title made only of a braille blank is read as a title.
- Rare. Cause in Mermaid: `title: a < b > c` is drawn by Mermaid as `a &lt; b &gt; c`. The description gives the characters the author typed, except on requirement diagrams, which read the title as drawn.
- An `accTitle:` line replaces the short description on every type that accepts it. On kanban, ishikawa and mindmap diagrams, Mermaid also draws that line as a column or a node, so the detailed description counts it as one.
- When a drawn diagram's describer fails, the fallback message suggests `accTitle` and `accDescr`. On block and venn diagrams these are parse errors, and on kanban, ishikawa and mindmap diagrams Mermaid draws them as nodes or columns. Rare: only a diagram that draws but whose describer fails reaches this message.
- The tests ran on a standalone page that loads only the public files. Parts of the full toolkit, such as theming, full screen and the copy and download buttons, were not tested there.

### XY chart

#### On Mermaid older than 11.17.2, an `accDescr { … }` block can stop the page responding

**What you see.** An XY chart carries its description in the block form of `accDescr`. With an older Mermaid, asking for the description never returns, and the page stops responding. The library used to refuse such a diagram, and no longer does.

**Example.** `xychart-beta`, then `accDescr {` on one line, `Sales rose each month.` on the next and `}` on a third, then `x-axis [jan, feb, mar]` and `bar [40, 60, 80]`. With Mermaid 11.6.0 there was no answer after 30 seconds. With Mermaid 11.17.2 the description arrived in under 100 milliseconds.

**Why it stays.** The fault is in Mermaid, and 11.17.2 fixed it. Use Mermaid 11.17.2, or write the one-line form, `accDescr: Sales rose each month.`, which answers on both.

### Flowchart

- When some steps sit inside a group and some do not, the short description can say "N steps in one group" for all of them. The overview gives the right picture.
- When two plain arrows leave a group, the description reads them as two "Go to" lines and does not say that the flow splits.
- A link label that is not a condition still reads as one: `-->|go on|` reads "If go on", and a label that starts with "if" reads "If if approved".
- Where a split inside a split rejoins at one step, the join sentence names only some of the paths that meet there.
- Markdown emphasis in a label or group title (`**bold**`, `_italic_`) is read with its markers.
- One group whose steps fall into two separate flows is read under two headings, and nothing says they are the same group.
- A node made into a link with `click ... href` is not said to be a link, and its address is not given.
- Rare: an invisible link (`~~~`) or a link hidden with `linkStyle` can still be told as a connection or a loop. A step list whose names hold commas is not quoted, so "Smith, J" sounds like two names.
- Rare: a loop or a split that passes through an empty group is said step by step, not named as a loop or a rejoin.
- Rare: several arrows to one target each count as a separate way.
- Rare: a loop on a step can switch off its "splits" sentence.
- Rare: a link from a group to itself is not said.
- Rare: a step whose only way on is a loop to itself is listed as an end.
- Rare: in "including one decision point, one of which is not connected", the "one of which" can be heard as the decision point.
- Rare: a decision whose "No" branch loops to itself is not called a decision.
- Rare: steps joined only by open links are called "threads".
- Rare: a group nested in another is said as its sibling.
- Rare: an unlabelled exit beside a labelled one is not said to be the "otherwise". A step labelled `1` is said as "1.".

### State

- The description sorts states into completion, error and operational groups by the words in their names. It can misfile a state: `Published` reads as operational, and `Fail2Ban` or `NotDone` can land in the wrong group.
- The "Main flow" line can repeat a loop many times, stop before the end of a long chain, or follow only one of several exits.
- Fork and join pseudo-states are counted as states. Two regions of a composite separated by `--` are not mentioned. Notes and state descriptions (`s1 : text`) are not read.
- A self-transition can be told as the way on, or as a return to the start. A composite's own inner start, end and cycle are not tied to the composite.
- A number inside a transition label can be read as a clause ("when the 2 jobs").
- Rare: a composite that holds only bare states is counted as one state. A quoted name containing `:::` is cut. A composite whose `{` sits on the next line is miscounted. A doubled start arrow lists the start state twice.

### Gantt

Some limits below show only in some time zones, because Mermaid draws some bars from UTC while the description keeps the author's dates. A chart written with dates only, with no clock times and no `excludes`, avoids most of them.

- Cause in Mermaid: under `excludes weekends`, a duration in hours that runs into a weekend is read from Mermaid's data, which skips the weekend, while Mermaid draws the bar for the elapsed hours. A 40-hour task from Friday 20:00 reads as ending on Monday at 12:00, while its bar ends on Sunday at 12:00.
- Cause in Mermaid: under a `dateFormat` with a time, a bare date is read as the author's midnight, while Mermaid draws it from midnight UTC. A task chained after a whole-day task carries the same offset into its clock time.
- Cause in Mermaid: under `dateFormat X`, Mermaid reads the number as milliseconds, and the description gives the date Mermaid holds.
- Rare: under `dateFormat X`, a duration written as a bare number (`3600`) can give an end before the start.
- A task that runs `until` a task starting at the same moment reads "lasting one calendar day", while Mermaid draws no bar.
- A task chained after a task that does not exist reads from today's date.
- These limits also remain:
  - The takeaway names only the first critical task.
  - A repeated section name is counted as a new section.
  - A `vert` marker is read as a task.
  - `weekend friday` is not reflected in the dates.
  - `includes` is dropped.
  - Undated tasks count in the short description.
  - A list of names keeps a serial comma.
  - Tag-like text in a title is altered before it is read.
- Rare: a zero-length task reads "lasting 0 days". A typed time that a clock change skips or repeats reads a different time. Upper-case units (`2D`, `3H`, `1W`), which Mermaid does not read, give "one calendar day". A date-only end under a timed start reads "09:00 to 09:00". Fractional `M` and `y` durations drop the fraction. A night shift that ends on an excluded day is not checked against its bar.

### C4

- A boundary that Mermaid draws with nothing in it has no outline, only its name, but the description says "The picture draws one boundary".
- A drawn boundary inside another reads as two empty sibling boundaries.
- In a deployment diagram, some sentences say "boundary" where the diagram's word is "deployment node".
- "One of them external" is said even when there is only one. A deployment node with no technology reads "using "node"", which is the word the picture prints. "Four elements in four boundaries" does not say how the boundaries nest.
- Rare: when an alias is reused, so that Mermaid draws less than the code holds, the sentence about what is not drawn can start with a numeral, name only the first reused alias, or fail to name a lost element. An element written before a boundary with the same alias is listed though it is not drawn.
- Cause in Mermaid: Mermaid throws an error for a relationship into a part it does not draw, and for a global boundary with any relationship. `Boundary("", ...)` can stop Mermaid's parser from returning. Two empty boundaries are drawn on top of each other.

### Timeline

- A timeline whose first and last labels are the same reads "from 2020 to 2020" or "from Mar to Mar".
- Months written as `Sept`, in lower case, or in other languages are not recognised, so the periods are read "in the order listed" with no date span.
- A `#` inside a period label (`C# : released`) is read in full, while Mermaid draws `C` and drops the period's events.
- Rare: a period written with no events is not counted. A stray `%{ ... }` line, or a `}` inside an `accDescr { }` block, draws a label that the description does not read.

### Mindmap

- "Sub-topics" means two different things in one section: all the concepts below a branch in one sentence, and the direct children in another. So the figures can seem to disagree.
- A root with no branches reads "0 main branches" and "relatively balanced". A root alone reads "1 concepts organised into 1 levels".
- A markdown-string node is said to use "the markdown shape". Ties in "deepest path" or "most sub-topics" name only one branch.
- Rare: a `%%` comment after an icon line, or after a `:::` with no class name, is read as a node and raises the counts. An icon or a class with a comment written on a node's own line gives the node a different name from the picture.
- Rare: `accTitle:` written inside a node's brackets, or followed by a comment, is taken as the title with the bracket or comment included.

### User journey

- Mermaid draws a task for any line with a colon and a character after it, but the description counts only tasks whose score it can read as a number. Mermaid draws a neutral face where it cannot read a score (`slow`, `3/5`, or a score followed by an entity code), and a sad face, score 0, where the score is blank. Some forms draw a real face that the description does not read as a score: `.5`, `5.`, `1e1`, `0x3`, `+3` and a negative score. Every such task is drawn and not counted.
- Because of that, "most steps" counts only scored tasks. A section whose tasks have no readable score is listed with nothing under it. When no task has a readable score, the description says "0 tasks" and lists empty sections. The actors of an unscored task are not listed.
- Rare: a task line with a colon in its name (`Step 1: part 2: 3: Me`) is read differently from the picture. A score typed `03` is read as "03".
- The "highest" and "lowest" score sentences use the chart's own range, so in a chart scored only 1 and 2, "2" is called the highest. In a tie for "most steps", only one section is named.
- An entity code such as `#35;` in a name is read as typed, while the picture prints the character.
- Rare: a task or a title written on the `journey` line itself is not read.
- Rare: a frontmatter line that starts with `journey` is mistaken for the header.
- Rare: an empty `section` after the tasks is counted.
- Rare: a journey with no tasks leaves its headings empty.
- Rare: an actor named like a JavaScript property (`constructor`) can be missed or added.

### Sequence

- Participant icons other than `actor` (database, queue, control, entity, boundary) are not mentioned.
- Rare: a second `autonumber`, or one after the last message, reads "Only some messages are numbered" although every message is numbered. An `autonumber` in a diagram with no messages still gets a numbering sentence.
- Rare: a declared participant that no message touches is named in the short description. Notes in a diagram with no messages are not mentioned.
- A one-participant diagram reads "between one participant". "Which becomes active" after a decorated arrow does not say which participant becomes active. Unlabelled nested loops read "The loop ends. The loop ends." A participant exchanging with itself reads "A and A exchange".

### Quadrant

- Quoted axis and quadrant labels get a second pair of quotation marks, although Mermaid draws them without quotes.
- When every quadrant ties for the most points, all four are named. The short description names a quadrant by its label without its position, so two quadrants with one label, or a label that is a number, cannot be told apart.
- Tag-like text in a title is altered before it is read.
- Rare: statements joined with `;` on one line keep only the first. Markdown-string labels keep their backticks.

### Class

- A namespace lists its classes by id, not by their labels.
- Enumeration values are called attributes.
- Lollipop interface circles are not counted.
- A return type written with a leading colon reads "returns : void". The list of unrelated classes drops a class's generic type.
- Rare: a bracket label with two tildes (`~5 to ~10`) is read as a generic. A two-headed dependency reads "are linked". A self-association with multiplicities repeats its clause. Unusual multiplicity words are spoken as written. A label holding `&` and a tag gains a space before its colon.
- Rare. Cause partly in Mermaid: nested generics (`Map~K, List~int~~`) are garbled by Mermaid, and the description garbles them too.

### Entity relationship

- A self-relationship reads its reverse clause in the same words as the forward one (by design).
- Rare: an entity whose label matches another entity's name reads as one entity related to itself. A key repeated in a column (`PK, PK`) is read twice.

### Sankey

- Rare: a very small or negative value is read as 0, so two flows can read 0 and 0 beside a total that is not 0.
- Rare: a very large value is read in exponent form, and digits past what a double holds change.
- Rare: a doubled quotation mark inside a quoted name is read with the outer quotes kept.

### Git graph

- A commit written with `msg:` only is read by its message, while the picture draws an automatic id.
- Rare: a comment above `gitGraph` that spells `mainBranchName` renames the main branch in the words but not in the picture.
- Rare: an empty tag reads `Tagged ""`. Branches named `and` or `or` read like list words. A branch named "unlabelled branch 1" reads like the description's own words for a blank branch. A sentence about 10 or more empty branches starts with digits.

### Block

- "To the right" under a block that spans several columns can mean a block in the row below, under its right half.
- Cause in Mermaid: a block arrow with two directions (`<["x"]>(right, down)`) reads "an arrow pointing right and down", while Mermaid draws a triangle with no head.
- A repeated direction reads "up and up".

### Requirement

- A count joined to a relationship verb reads "two satisfies" or "10 traces".
- Rare: Font Awesome icon text (`fa:fa-car Car`) is read as written, while the picture draws an icon and the word.
- Rare: a name that looks like the description's own words ("unlabelled requirement 2") is told apart only by quotation marks. A requirement not drawn because an element shares its name is disclosed, but the reason is not given.

### Kanban

- A one-column board reads "one card in one column", then names the column.
- Rare: Font Awesome icon text in a column or card is read as written.
- Rare. Cause in Mermaid: when a ticket holds a `$` pattern, the description's link uses the ticket as typed, while Mermaid's link differs. A `mailto:` ticket base gives no link in the description.
- Rare: a priority typed with an entity code reads as "not drawn". A label that looks like the description's own words can be mistaken for them.

### Packet

- Several fields with one name read as one name repeated in "Widest field" and "Narrowest field".
- A field wider than one row is listed once on each row it covers.
- Rare: an empty name beside a field named like the description's "Unnamed field 2" is told apart only by quotation marks. Text-direction control characters in a name are read as written.

### Treemap

- The short description counts an item or group with value 0, which the picture draws with no area. The detailed description discloses it. When the only group has value 0, "Largest group" names it with no disclosure.
- Two items or groups with one name read as one, so one item can sound both largest and smallest.
- Rare: values are read as typed, while a `valueFormat` such as `.0%` makes the picture show percentages. A share that falls exactly on a half can round down.

### TreeView

- TreeView diagrams draw no title, but the short description names a frontmatter `title:` as if it were drawn.
- Two files with one name in different folders read as `"index.js" and "index.js"` in "Deepest level".
- Rare: a folder name with a trailing space is read with the space, as Mermaid draws it.

### Venn

- The short description counts a set of size 0, which Mermaid does not draw.
- Rare: a set or union declared twice is listed twice, and an item can be listed under both copies. A repeated id in an item's set list is read twice.

### Ishikawa

- "Most causes" counts causes under one category, but it can sound like the total.
- A very long effect makes the short description very long.
- Rare: a label that is only a quotation mark reads `"""`.
- Cause in Mermaid: Mermaid draws `A & B <br/> C` as `A &amp; B C`. The description reads `A & B C`.

### Wardley

- An `evolve` to the component's own position reads as a move.
- A heading "Components" is followed by a table with the caption "Components", so a screen reader says the word twice.
- "Spans its variants from evolution 20 to evolution 20" is said when all variants sit at one point.
- "Two more links are written in the code, not drawn" is said when no drawn link is counted.
- A very long title makes the short description very long.
- Rare: an evolved anchor reads "One component evolves". A pipeline variant with its parent's name, or two pipelines each with a variant of one name, read the same name twice.

### Cynefin

- The short description and the Summary count every item written in a domain. Mermaid draws at most three items in Confusion, and many items in one domain can spill into a neighbouring region. The overview discloses items that are not drawn.
- A very long title makes the short description very long. When all five domains tie for "most items", all five are named.
- An arrow from a domain to itself is not narrated, and Mermaid draws none.

### Architecture

- In a diagram with a junction, only the junction's own connections are listed. Direct connections between services are counted but not listed, and their labels are lost.
- An edge label is not read on a path through a junction. A line break (`<br/>`) inside an edge label is read as the tag.
- A connection between two services in groups (`{group}`) is counted but not listed.
- A service with no title is named by its id, while the picture draws only its icon.
- Some summary sentences are not supported by the picture:
  - A chain of junctions is called "hub-and-spoke".
  - Junctions count toward a "centralised pattern".
  - One arrow is called "a clear directional flow".
  - A tie names one "most common service type".
  - Services with no icons are said to be "represented by icons".
  - Three nested groups are called "a complex hierarchical organisation".
  - A service outside an empty group is said to be "organised into 1 group".
- Side wording such as "from the top to the bottom" can be heard as a direction of travel. Icon names are given in several forms, some with slashes. A junction whose only connections are to other junctions has an empty list. Arrowheads on junction edges are not read.
- Rare: a service connected to itself reads "A connects with A". Markdown in an edge label is read with its markers, and an entity code in an edge label is read as typed. Mermaid prints `&#35;` for one such code (cause in Mermaid).

### Wording we may change

These are choices of wording, not mistakes. We may change them.

- State: every state diagram is called "a lifecycle", and small counts are written in digits ("3 states").
- Wardley: a plain link is said as "is joined to". "Depends on" may suit Wardley maps better.
- Info: the short description says "Mermaid" twice.
- Architecture: small counts are written in digits.
