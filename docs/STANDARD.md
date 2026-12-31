# The wording standard

This page says what chart-describe writes, and why each rule exists. Every rule names the function that carries it. If a rule here and the code ever disagree, the code is right and this page needs fixing.

Every chart gets two descriptions:

- **The short description.** One or two sentences. It fits an `aria-label` or a figure caption.
- **The detailed description.** Headed sections. It gives the structure of the chart, the main facts, and every value.

The library does not check how long a short description is. The builders keep it short by design. For example, `buildTakeawayRuns` in `charts-xychart.js` leaves out the list of series names in the short form, because that list has no length limit.

## Rules for every chart

1. **The chart's author wrote their words. The library never changes them.** A title, a label or a series name goes into the description as the author typed it. The library does not change its case. This rule is carried by `author` in `model.js`, and by `capitalise` in `charts-shared.js`, which raises the first letter of the library's own words only.

2. **Author text is escaped once, at the last step.** The model holds the raw text. `renderHtml` in `render.js` escapes it through `escapeAuthor`, which calls `escapeHtml` in `text.js`. That function replaces `&`, `<`, `>`, `"` and `'`. The plain short description is never escaped, because a screen reader would read an entity out loud.

3. **Markdown gets its own escaping.** `renderMarkdown` in `render.js` puts a backslash before characters that Markdown would read as formatting, through `escapeMarkdownAuthor`. The text `<script>` becomes `\<script>`.

4. **Small counts are words, and big counts are digits.** Zero to nine are written as words. From 10, the library writes digits. This is `narrationNumber` in `text.js`.

5. **Lists use a comma before the last "and".** "A, B, and C." Two items read "A and B". This is `formatList` in `text.js`. Radar uses its own `joinRunsNoSerial` in `charts-radar.js`, which writes "A, B and C" with no comma before the "and".

6. **A value is never left silent.** Where a chart has no value, the description says so in words. The xychart table writes "no value" (`buildTableModel` in `charts-xychart.js`).

## Pie charts

The pie rules live in `charts-pie.js`. The builder is `buildPieModel`. It also serves doughnut charts.

**The short description.** It opens "A pie chart", or "A doughnut chart" when the caller passes `{ chartWord: "doughnut" }` (`chartWordFrom`), adds the title if there is one, and says how many categories there are. The Chart.js reader picks the word from the picture, not the config's type (`chartWordOf` in `chartjs-proportion.js`): a ring is a doughnut and a whole disc is a pie, so a pie with a `cutout` of "50%" reads "A doughnut chart" and a doughnut with a `cutout` of 0 reads "A pie chart". A cutout in pixels, above 0 and below 5%, above 95%, or of 100% or more, is refused (`unsupported-type-doughnut`), and so is a ring thinner than 5% of the radius. The cutout is read from the dataset, its own `datasets.<type>` entry, `options.datasets.<type>` and `options`, once, and a getter is never run. An option that hides, cuts, moves or closes a segment does not in itself refuse the chart (`pieOptionsFor`). A `rotation`, `spacing`, `offset` or `borderWidth`, a `radius` of 10% or more and a `layout.padding` of 0 or more are described. Where the picture then loses something (a `weight` of 0, a `circular` of `false`, a `clip` that cuts into the pie, a fill under 0.05 opacity), the chart is still described, with a warning (see "When the picture hides something"). A value the words cannot trust is still refused (`unsupported-pie-option`), for example a `radius` under 10%, a `rotation` beyond a million degrees, or a negative `spacing` or `layout.padding`. The README lists the values the words accept. The chart word is the only difference; "This doughnut chart" opens Chart Construction in the same way. Then it adds one sentence that names the largest segment. `largestSentence` writes that sentence. The detailed description reuses the same function, so the two cannot disagree.

**The detailed description.** It has these sections, in this order:

1. Chart Construction: what the chart is, and the list of categories.
2. Key Insights: the largest segment, the total, the largest and the smallest.
3. Complete Data Points: every segment with its value and share.
4. Distribution Pattern: only when there are three or more segments and the total is above zero (`generatePatternSection`). It gives the average segment size. With more than four segments it also gives the share of the smaller half.

**Sorting.** `buildPieModel` sorts the segments by value, largest first. It sorts the array you pass in, so give it a copy.

**Percentages.** `formatPercentage` writes one decimal place. A share above zero that would print as 0.0% reads "less than 0.1%".

**Over half, a third, a quarter.** `proportionPhrase` tests the exact fraction. It writes "exactly half" only when the share is within a tiny tolerance of a half. Above that, it writes "over half". The same rule applies to thirds and quarters. A smaller share gets no phrase.

**Ties.** `readTies` finds equal values at the top and bottom. When two or more segments share the top value, `largestSentence` writes "X and Y are the joint largest segments, at 40.0% each." Where the members' own rows print different shares, the sentence gives each member's share in the order of the names and says no "each": "B and A are the largest segments, about equal, at 48.9% and 48.8%." (`namedTieShareRuns`, which reuses the runs of the Key Insights line). A tie too long to name every member, and the sentence that names none ("All 16 segments are about equal, at 6.2% to 6.3% each."), keep the range of printed shares. When every segment is equal, it writes "Both segments are equal" for two segments, or "All four segments are equal" for four. In that case the Key Insights list leaves out the largest and smallest lines, because they would contradict it.

**What "equal" means.** Two values are equal only when they print as the same digits, which two doubles do only when they are the same double. A pair that differs at all, 0.30000000000000004 beside 0.3 for example, reads "about equal" and each value is listed as it prints. This replaces the earlier rule that read two values as equal when they agreed to fifteen significant digits.

**A single segment.** One segment is not a tie. `readTies` does not call it "all equal".

**A zero total.** `largestSentence` writes "Every value is zero, so no segment is larger than another." The data list then shows values without shares, and the Key Insights list leaves out the largest and smallest lines.

**No segments.** The Key Insights list holds only the total. The Construction section describes the layout of a pie chart in general.

**Noise in the total.** Decimal sums carry tiny errors. `cleanTotal` keeps twelve significant digits, so a total of 0.3 does not print as 0.30000000000000004.

## Polar area charts

The builder is `buildPolarModel` in `charts-pie.js`. The segments stay in the chart's own order. The short description names the chart, its title and the number of categories, then the largest value and the smallest, naming every category that ties: "A polar area chart with five categories. "Orange" has the largest value, 40. "Red" has the smallest, 10." When every value is equal it says "Every category has the same value, 20." Values are written as given. The detailed description has Chart Construction, Key Insights and a Data Table. Chart Construction says "Every segment has the same angle. A segment reaches further from the centre when its value is larger." It states no total, share or ranking of segments, because a polar area chart draws none. Names are joined with no comma before "and".

## Radar charts

The radar rules live in `charts-radar.js`. The builder is `buildRadarModel`.

**The short description.** One sentence: "A radar chart titled "…" with three axes and one series." `buildShortRuns` is the only function that writes it.

**The detailed description.** These sections, in this order:

1. Overview: what the chart plots, the axes in clockwise order starting at the top, the scale, and the grid (`buildOpeningSentence`, `buildAxesSentence`, `buildScaleSentence`, `buildGridSentence`).
2. Series: one numbered item for each series (`buildSeriesItem`).
3. Comparison: only when two or more series are plotted (`comparisonItems`).
4. Data Table: only when at least one series is in the table (`buildDataTable`).

**Each series item.** A plotted series gets its label, its average (only when the chart has a range), and one sentence that names its highest and lowest axes. Under it, one item gives the value on each axis. `roundedMean` rounds a half away from zero, and it copes with decimal sums that fall just short of a half.

**Ties.** `extremesSentence` finds the highest and lowest. When several axes share a value, it names every one of them. When every value is equal, it writes "The same value on every axis."

**Empty labels.** A label that is empty or only spaces becomes "unlabelled axis 2" or "unlabelled series 1", with its position. This is `proseName` for prose and `cellName` for table headers. No cell is ever empty.

**Mismatched series.** A series with a different number of values from the axes is not plotted. Its item says so, gives the reason, and lists its values in the order written (`buildSeriesItem`). It has no column in the table.

**Values outside the scale.** When the author sets a scale, `clampedSentence` says how many values sit above the maximum or below the minimum, and where the picture draws them.

**A radar read from a Chart.js config.** Chart.js works out a radar's scale and grid when it draws the chart, so a config does not hold them. Facts that carry `configForm` (made by `toRadarFacts` in `chartjs-radial.js`) take a different Overview. The axes sentence says "clockwise from the top" only when Chart.js draws the first axis at the top; a chart turned by `startAngle` reads "in clockwise order". The scale sentence (`buildConfigScaleSentence`) names only the ends the author set, and where each is drawn ("at the centre", "at the outer edge"), and says when the scale is reversed. No ring count is given, and the last paragraph names the legend alone (`buildConfigLegendSentence`). Every series is plotted. A value outside a set end is refused before the builder runs, because Chart.js draws it across the centre or outside the grid. `suggestedMin`, `suggestedMax` and `beginAtZero` are not set ends, and a scale the author did not set is not spoken of. A chart is also refused, before the builder runs, when its axis names would not be the ones the words give (`pointLabels` set to null, a `callback`, `centerPointLabels`; `namesState`), when the legend's entries can be changed or cannot be read (a filter, `generateLabels`, text below 6 px or see-through) or would show no name for a series, when a scale hook could move an end, and when the values span more than Chart.js draws in place (`setsSomethingTheWordsCannotMatch`). A chart whose axis names are only not drawn (the scale or its `pointLabels` turned off, text below 6 px or see-through), or with a series that draws no ink, is described, with a warning. The legend is "There is no legend." for every form Chart.js draws none (`legend: false` or `null`, `plugins: false`, a `display` of 0, null or ""). A series with no label in a chart with no legend reads "Unlabelled series 1", with no note that it is named in the code. Facts with no `configForm`, such as Mermaid's, take the rules above unchanged.

**Comparison.** `buildPairSentence` compares two series. The earlier series is always the subject. It names each axis once, as higher, lower or equal. `comparisonItems` lists at most six pairs, which is the `MAX_LISTED_PAIRS` constant. Beyond six, one last item says how many pairs it left out, and points to the data table.

## Bar and line charts (xychart)

The xychart rules live in `charts-xychart.js`. The builder is `buildXychartModel`. It describes bar charts, line charts and charts that mix both.

**The short description.** The opening sentence plus one takeaway sentence. `buildShortOpeningRuns` writes the opening: the chart type, the title, what the y-axis shows, and how many categories there are. `buildTakeawayRuns` writes the takeaway, with the short form of the numbers.

**A y-axis title that is a series' name.** Both openings say what the chart shows: the y-axis title, or the one series' name that stands in for it. A tool that titles the axis after its first series would have a chart of several series say it shows one of them. So where a chart has two or more series and its y-axis title is one of their names (whatever the letter case and the spaces around them), two or three named series are named instead, in the chart's order, with no comma before the "and": `A bar chart titled "Enquiries" showing "North" and "South" for five months.` With four or more series, a series with no name, or two series of the same name, the opening reads as it does with no y-axis title. The sentence about the axes still gives the title. `openingSubjectRuns` decides this for both tiers.

**The detailed description.** These sections, in this order:

1. Chart Construction (`buildConstructionBlocks`).
2. Key Insights (`buildInsightsModel`). The first item is the same takeaway as the short description, in bold. On a chart with several series, line series come before bar series.
3. Data Table (`buildTableModel`).

**One series or several.** With several series, the takeaway compares the average of each series and names the one with the highest values. With one series, it uses that series' range, its trend or its highest and lowest points.

**The same value.** A line or bar chart read from a Chart.js config says where its series have the same value, in Key Insights, straight after the takeaway, in the detailed description only (`sameValueItems`). "The same" means the two numbers are equal: there is no "close" and no tolerance.

- Series that are the same all along, gaps included, with at least two values: `"Girls" and "Boys" have the same values throughout.` With three or more series there is one sentence for each such group, and part matches are not listed.
- Two series that are the same at one to four labels: `"Girls" and "Boys" have the same value at "Tue" and "Thu".`
- Two series that are the same at five or more labels, or at a label that is empty or repeated: `"Girls" and "Boys" have the same value at seven of the 10 days.`

A chart with one label says nothing. A series with no name, or a name that another series shares, is named as the other sentences name it. A list of names or labels in these sentences has no comma before the "and". Mermaid's bar and line charts do not say this: only a caller that sets `saysSameValues` gets it.

**Mismatched series.** When the series have different numbers of values, the takeaway says so instead of comparing averages. `buildTakeawayRuns` does this. A series that disagrees with the number of labels the author declared gets its own sentence in the Construction section (`mismatchedSeries` finds them).

**A reversed category axis.** A bar or line chart read from a Chart.js config whose index scale has `reverse: true` adds one paragraph to Chart Construction, after the axis paragraph: `The x-axis is reversed.` It says "x-axis" on a horizontal chart too, as the sentences before it do. Everything else follows the order of the data. It is left out where reversing does not turn the drawn order against the data's: a horizontal chart with a number scale, and an upright number scale whose names are not numbers that rise. A reversed value axis alone adds nothing.

**Two value axes.** A bar, line or combined chart read from a Chart.js config with one value axis on the left and one on the right adds one paragraph to Chart Construction, after the axis paragraph: `"Rain" is read against the left-hand axis and "Sales" against the right-hand axis.` The left side comes first, the series in the order of the data, joined as the opening paragraph joins names. Several on the left read `"Rain" and "Snow" are read against the left-hand axis, and "Sales" against the right-hand axis.` An axis with a displayed title of one line adds `, titled "Rainfall (mm)"` after its side. Neither axis title is said anywhere else in the description. Where the drawn chart does not show a quoted title clearly, the drawn call adds `The picture does not show the left-hand axis title "Rainfall (mm)" clearly.`, or the same with `right-hand`, left first. No sentence compares values between series: the highest overall values, the same average, and the same value at some or all labels are all left out, even between two series on one axis. The sentences about different numbers of values stay. Which charts qualify is in the README, under `multiple-value-axes`. Floating bars on two value axes are not described.

**A value axis that leaves values out.** A bar or line chart read from a Chart.js config whose value axis has a `min` or `max` with a value past it adds one paragraph to Chart Construction, after the axis paragraph and before `The x-axis is reversed.`: `The y-axis starts at 25, so the picture does not show values under 25.` for a start, `The y-axis ends at 35, so the picture does not show values over 35.` for an end, the two in that order when both cut. It says "y-axis" on a horizontal chart too. `Some values lie outside the y-axis range.` is then not said. Everything else, the short description and the data table included, covers every value. Such a chart is described only when it is not stacked; the value scale is linear, not reversed and has no `offset`; each end set is a number and the start is below the end; no `clip` is set; every dataset is on that value axis; `options.scale` sets no `min`, `max`, `reverse`, `type`, `offset` or `stacked`; no bar dataset sets `base`; something is still drawn; and no bar has a value on the set end it rises from. Otherwise it is refused, as before.

**A window on a number category scale.** A line or area chart read from a Chart.js config whose index scale is `linear` and has a `min` or `max` that hides categories adds one paragraph to Chart Construction, straight after the opening paragraph: `The picture shows only "2021" to "2023". The figures here cover every year, from "2019" to "2023".` One category shown is named once: `The picture shows only "2023".` The noun is the one the axis takes, `year` or `category`. Everything else, the short description and the data table included, covers every category. The paragraph is left out wherever the picture may show another set of categories than the two sentences name (`docs/KNOWN-ISSUES.md` lists where), and `describeChart` leaves it out when no series shows.

**A window on a category scale.** A bar or line chart read from a Chart.js config whose index scale is a category scale (no `type`, or `"category"`) and has a `min` or `max` that leaves a category out adds the same paragraph, in the same place: `The picture shows only "Mar" to "May". The figures here cover every month, from "Jan" to "May".` Each end set is the text of exactly one label, or a position from 0, and the start is not after the end. The chart is described only where the marks in the picture are those of the named categories:

- every label is different, and the scale has no `labels` of its own;
- the series are all lines on a scale with no `offset`, or all bars on a scale with `offset`, each bar no wider than its category and with no `barThickness`;
- no `clip` is set, the chart is not stacked, the value axis leaves no value out, and `options.scale` sets nothing the window depends on;
- every series has a value at every label and is drawn against that axis;
- for lines with points: no point reaches more than 12 pixels from its centre, and at most 21 categories show;
- with one category shown, every line has a point there.

Any other such chart is refused with `invalid-config`.

**The noun for the labels.** `axisNoun` chooses it. The author's x-axis title is never changed, and it is never used as a noun. With no title, the describer names the kind of label it detects ("six months"), or says "categories". With a title, the describer says "categories", unless the title contains a word that starts with the detected noun. "Month", "Monthly figures" and "Academic year" all do, so they read "six months" and "three years". "Team member" over April, May and June does not, so it reads "three categories".

**Single values.** A series with one value reads "The chart has a single value, 42, at "Mon"." A series where every value is the same reads "All three values are 42." or "Both values are 42." That is `degenerateTakeaway`. Next to other series, it reads "Every value in the "Forecast" series is 300." (`degenerateSeriesInsight`). No range, trend or ratio is claimed for a series with no variation (`isDegenerateSeries`).

**Ties.** `computeStatistics` finds every position that holds the highest value and every position that holds the lowest. `pointReferencesRuns` names them all. From four tied positions (`TIED_POSITION_COLLAPSE_AT`), it gives a count instead of a list.

**Signed values.** The takeaway says "N% below the average" only when the lowest value is zero or above. A negative lowest value would give a figure above 100%, which misleads. `buildTakeawayRuns` carries this guard. The "above the average" sentence has no such limit.

**The average beside a percentage.** A bar chart of one series can say that its highest value is N% above the average, or its lowest N% below it. The percentage is worked from the exact average. The "Average value:" item normally prints the average rounded. Where the percentage worked from the two printed figures is not the percentage said, the item prints the average with one more decimal, rounded half away from zero from the exact average. It prints only one more: a few charts can still differ by a point or two. A trailing zero is dropped. No other sentence changes. `averageBesidePercent` does this.

**Trends.** Trend sentences appear on line series only. They never appear when the x-axis is a numeric range, because a numeric range is not a sequence of occasions. `analyseTrend` decides the trend, and `TREND_CLAUSE` holds the exact words. A series is told as "generally increasing" or "generally decreasing" only when its last value is above or below its first, a fitted line moves the same way, and the mean of the last third of its values differs from the mean of the first third in that direction by more than a quarter of the series' standard deviation. Otherwise it reads "fluctuates with no clear trend", as a zig-zag that only happens to end higher than it starts does.

**Change from start to end.** A line chart with one series and more than four values says "Overall increase of N% from start to end." or "Overall decrease of N% from start to end." where the change is more than 50% of the first value. The percentage is left out where the series is told that it "fluctuates with no clear trend". Where the start is negative, near zero, or on the other side of zero from the end, the sentence gives the two values instead, and that sentence is not left out.

**A series that turns once.** `turnShape` looks for a series that rises to its highest value and then falls, or falls to its lowest value and then rises. The turn must be inside the series, and a flat top is allowed. Each leg must be longer than 10% of the gap between the highest and the lowest value (`TURN_TOLERANCE`). Inside a leg, a step against its direction may not be longer than that same 10%. When a series turns once, the trend bullet reads "rises, then falls" or "falls, then rises". This replaces the "generally increasing", "generally decreasing" and "no clear trend" wording only. "Consistently" and "stable" stay as they are, and a series with two humps keeps the wording the trend rules above give it. A one-series chart also names the turning label in its short sentence, for example "rises to a peak at "Mar", then falls". The next bullet already names the highest point, so the trend bullet leaves the label out. `TURN_CLAUSE` holds the words, and `turnClauseRuns` writes them with the label as an author run.

**Statistics.** From five values (`STATISTICS_MIN_POINTS`), a single-series bar chart adds the standard deviation, the median, and a sentence on skew (`buildDistributionSentence`).

**Missing values.** A position where a series has no value shows "no value" in the table (`buildTableModel`). The cell is never left empty.

**Gaps.** A `null`, an `undefined` or a hole where a value belongs is a gap: at a place that has a label on a line, bar, pie or doughnut chart, at a place that has an axis name on a radar, and as a row's x or y on a scatter. `NaN` and text are not gaps, and the chart is refused. A whole scatter row that is `null` is refused. A list shorter or longer than the labels keeps its own rules on a radar, pie or doughnut. The rules below up to `spanGaps` are for line and bar; radar, pie, doughnut and scatter follow.

- Every figure uses the values there are: highest, lowest, ties, average, ratios, trend and range. Each place named keeps its own label. The word "null" is never written.
- Chart Construction says each gap once for each series (`gapSentence`). One to four places are named: `The "Boys" series has no value for "Tue" and "Thu".` Five or more, or a gap at an empty or repeated label, are counted: `The "Count" series has no value for five of the 10 categories.` A series with no values beside series that have some reads `The "Boys" series has no values.`
- A series with no values gets no peak, lowest, trend or average sentence.
- A chart where every value is a gap is refused with `no-data`.
- Where series have different numbers of values, the takeaway says so and gives the counts, with "none" for an empty series. Where they have the same number at different places, it reads `The chart's series do not all have values for the same days.`, with the chart's own noun for the labels, in both descriptions.
- In the same-value sentences, a gap is not a match, and "throughout" needs the gaps at the same places.
- Gaps after the last value read as a shorter list does: "ends" and "from start to end" mean the last value there is. A series with a gap first is not said to start anywhere, and has no sentence about its overall change.
- A gap ends a stretch of raised or lowered values. Where equal values have only gaps between them, no count of rises and falls is given.
- `spanGaps` changes the picture only on a line or bar chart, and the words do not mention it.
- Mermaid charts do not change.

**Gaps on a radar.**

- The series line says, last, where there is no value: `No value on "English".` One to four axes are named; five or more, or a gap on an empty or repeated name, are counted: `No value on six of the 10 axes.`
- The list under the series and the table say "no value".
- Highest, lowest and average use the values there are. A series with one value has no average and reads `Its one value, 8, is on "Science".` A series with no values reads `"Ben" has no values.`
- A comparison counts an axis only where both series have a value. "On every axis" is said only when no axis was left out, and two series with no shared axis are not compared.

**Gaps on a pie or doughnut.**

- One sentence in Key Insights, before the total: `Car has no value, so each share is a share of the other three.` Two to four are named; five or more, or an empty or repeated label, are counted. With one value left it ends `so the share is of the one value there is.` With negative values, where no share is given, it ends at `has no value.`
- The category stays in the count, the category list and the data list, where it reads "no value" with no share, in last place. Total, largest, smallest and every share leave it out. A typed 0 is a value, not a gap.

**Gaps on a scatter.**

- A row with no x or no y is not a point. Counts, ranges and shared spots use complete points only.
- Chart Construction says so after the count: `One more row has no y value, so it is not a point.` With several series it is said for each one.
- The table keeps the row, in the author's order, with "no value" in the empty cell, and its first column is headed "Row".
- Where points are joined by a line and `spanGaps` is not set, the words say the line breaks at a row that has no point.

**Repeated labels.** When two categories share a label, the table numbers every one of them, including the first, for example "Autumn (position 1)". `isDuplicatedLabel` finds them. A screen reader then gives each row a different name.

**Rounding in the short form.** A value with more than four decimal places is rounded to two, but only in the short description (`formatAuthorValueForTier`). The detailed description and the table keep the author's exact number.

**Floating bars.** A bar chart where every row is a pair of numbers draws each bar from the lower number to the higher one, whichever comes first in the data. It is described as the chart of the higher numbers is, with these differences:

- the short description is the opening sentence alone;
- Chart Construction says `Each bar runs from its lower value to its higher value.` straight after its first paragraph;
- Key Insights holds one item, how far each series reaches: `"London" reaches from 2 to 19 across the months, and "Oslo" from -4 to 16.`;
- the table has two columns for each series, headed with the name then `, from` and `, to`.

It is described only where every series is bars, every row has a pair of two finite numbers, there are one to four series with different names, nothing is stacked, and the chart has one value axis, which is linear, sets no `min`, `max`, `suggestedMin` or `suggestedMax`, and is not reversed. The category axis is not reversed and leaves no category out. Anything else is refused as `range-data`.

## Scatter charts

The scatter rules live in `charts-points.js`. The builder is `buildPointsModel`. The Chart.js reader for it is `chartjs-points.js`.

**The short description.** One sentence: what the chart plots, from the axis titles the picture draws, and how many points and series it has, for example `A scatter chart plotting "Score" against "Hours", with four points in two series.` An axis that is logarithmic or reversed gets a sentence of its own, "The y-axis is logarithmic." `buildShortRuns` writes it.

**The detailed description.** Three sections, in this order:

1. Chart Construction: what each axis shows, the series, and which series have their points joined by a line (`buildConstructionBlocks`, `joinedRuns`).
2. Key Facts: the lowest and highest x and y values, one item for each series when there are several, and the shared spots (`buildFactsBlocks`).
3. Data Table: every point, numbered from 1 across the whole chart (`buildTableModel`).

**No relationship is claimed.** No sentence says how the x and y values relate. `buildPointsModel` holds to this.

**Bubble charts.** A bubble chart is described as the scatter chart of its points, with "bubble" for "scatter" and "bubbles" for "points". After the opening paragraph one paragraph says what the size means: "The size of each bubble shows a third value, which the chart does not name. A bigger bubble means a bigger value." Key Facts names the largest and the smallest bubble after the ranges, or how many share that size. Each series line gives its range of sizes, and the data table ends with a "Bubble size" column. The size is the point's `_rRaw` where every point has one, and its `r` where none has.

**Names.** A series with no name is "unlabelled series 2", with its number. Two series with one name each get their number. An axis with no title is said to have none. This is `prepare` and `axisItem`.

**Shared spots.** Points on the same spot are drawn on top of each other, and the words say so: "Some points share a spot, so they are drawn on top of each other: two at x 1, y 2." At most five spots are listed, and any others are counted. When the drawn chart is read, over half of the points are in shared spots and there are more than five such spots, the words say "Many points are drawn on top of each other." instead. This is `sharedSpotItem`.

## When the picture hides something

A chart can draw less than its words say: a series with no colour, a label off the edge, two bars in one place. The data is always described in full. The picture only adds warnings, and each thing gets one sentence. `warningSentence` in `chartjs.js` writes every sentence, and `withWarnings` adds them to the descriptions.

- `ChartDescribeChartJs.describe(config)` finds what the settings show (`classify` in the family's reader).
- `ChartDescribeChartJsDrawn.describeChart(chart)` adds what the drawn picture shows (`explainChart` in `chartjs-drawn.js`).

**Where the warnings go.** The short description ends with up to three of the sentences. From four, it says how many things there are instead: "The picture has five things that may be hard to see or tell apart. The detailed description lists them." The detailed description opens with a section headed "Hard to see in the picture" that lists every one (`withWarnings`).

**The sentences.** The names in quotation marks are the chart's own.

Series, bars, points and segments:

- "The picture does not show "Sales"."
- "The picture does not show the doughnut."
- "The picture does not show "B", because it is switched off."
- "The picture does not show the "Mon" segment, because it is switched off."
- "The picture does not show some bars of "Boys"."
- "The picture does not show some points of "S"."
- "The picture does not show the highlighted part of "Boys"."
- "The picture does not show the "B" segment while it is highlighted."
- "The picture does not show the "Red" segment."
- "The picture hides "Girls" behind "Boys": it draws both in the same place."
- "The picture draws the bars of "Boys" behind the bars of "Girls"."
- "The picture draws the bars for "Mon" and "Tue" over each other."
- "The picture cuts off part of "S" at the edge of the plot."
- "The picture does not show the line that joins the points of "S"."
- "The picture fills the area under the line of "S", which the description does not mention."
- "The picture fills an area for "S" and draws no line, which the description does not mention."

Pie and doughnut:

- "The picture draws the segments with straight edges, so their sizes are hard to judge."
- "The picture does not show the hole in the middle of the doughnut."
- "The picture draws the ring too thin to show its colours."
- "The picture draws the doughnut's segments as outlines only."

Colours, keys, titles and axis names:

- "The picture draws "Blue" and "Yellow" in the same colour."
- "The picture draws every segment in the same colour."
- "The picture's legend gives the series keys that look the same, so it does not show which is which."
- "The picture does not show the legend."
- "The picture does not show the title "Weekly sales" clearly."
- "The picture does not show the x-axis title "Day" clearly."
- "The picture shows less than half of the x-axis title."
- "The picture does not show the names of the axes."
- "The picture does not show the axis name "Eating"."
- "The picture draws the axis names "Category 1" and "Category 2" over each other."

The whole chart:

- "The picture is too small to read."
- "The picture is drawn too blurred to read its text."
- "The picture gives so much room to the line of "Big" that it may cover part of the chart."
- "Something other than the chart is painted on the picture, so it may hide part of the chart."
- "The picture could not be checked, so it may hide part of the chart."

The README says when each one is given.

`describeChart` gives no warning about how a series is drawn (behind, in the same place, in the same colour, cut off, filled, with missing marks or a missing line, with straight edges or as outlines only, or so wide it covers the chart) for a series that is switched off.

A chart whose config starts a series switched off is described as the chart with every series on, with "The picture does not show "B", because it is switched off." for each. It is refused instead where those words might not be true of the picture: every series is off; the chart is stacked; a shared spot holds a point of a switched-off series; a warning speaks of a switched-off series; or the chart holding only the series that show is refused, or is given different warnings.
