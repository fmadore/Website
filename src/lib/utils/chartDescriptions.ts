/**
 * Accessible chart descriptions.
 *
 * ECharts renders to canvas, so the only thing a screen reader gets is the
 * string handed to `aria.label.description`. Left to itself the library
 * generates a couple of thousand characters of series dump — every category,
 * every value, `NaN` where a stack has a gap. None of that is a description.
 *
 * These builders write the sentence a reader actually needs: what is counted,
 * over what span, and where the extremes are. They are pure, so they are unit
 * tested rather than eyeballed on a canvas, and every figure in them is
 * computed from the same data the chart draws.
 *
 * The item noun is always a parameter: the publications page counts
 * publications, the talks page counts talks, and neither word is hard-coded.
 */

/** A single category and its value: one bar, one stacked column. */
export interface LabelledValue {
	label: string;
	value: number;
}

/** Singular/plural pair for a counted noun. */
export interface Noun {
	singular: string;
	plural: string;
}

/** `1 page` / `449 pages`. */
export function countOf(n: number, noun: Noun): string {
	return `${n} ${n === 1 ? noun.singular : noun.plural}`;
}

/** `2013 to 2026`, or just `2013` when the series is one category wide. */
function spanOf(data: LabelledValue[]): string {
	const first = data[0]!.label;
	const last = data[data.length - 1]!.label;
	return first === last ? first : `${first} to ${last}`;
}

function extremes(data: LabelledValue[]): { highest: LabelledValue } {
	let highest = data[0]!;
	for (const datum of data) {
		if (datum.value > highest.value) highest = datum;
	}
	return { highest };
}

/**
 * A stacked series: category totals, how many layers are stacked, and the
 * largest of them — the stack itself, which a total alone does not describe.
 *
 * `Publications per year by type, 2013 to 2026, in 8 types. Largest: Journal
 * article, 30; Book chapter, 21; Blog post, 12. Busiest year: 2016, 6 publications.`
 *
 * @param series one entry per stacked layer, its value the layer's total over
 *   every category; the three largest are named, in order.
 */
export function describeStack(
	measure: string,
	totals: LabelledValue[],
	series: LabelledValue[],
	noun: Noun,
	seriesNoun: Noun = { singular: 'type', plural: 'types' }
): string {
	if (totals.length === 0) return `${measure}: no data recorded.`;
	const { highest } = extremes(totals);
	const largest = series
		.filter((layer) => layer.value > 0)
		.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
		.slice(0, 3)
		.map((layer) => `${layer.label}, ${layer.value}`);
	return (
		`${measure}, ${spanOf(totals)}, in ${countOf(series.length, seriesNoun)}.` +
		(largest.length > 0 ? ` Largest: ${largest.join('; ')}.` : '') +
		` Busiest ${totals.length === 1 ? 'category' : 'year'}: ${highest.label}, ${countOf(highest.value, noun)}.`
	);
}
