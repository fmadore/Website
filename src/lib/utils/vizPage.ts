/**
 * What the two visualisation pages (/publications/visualisations and
 * /conference-activity/visualisations) derive in the same way from their own
 * records. Pure: each page passes its records in, so nothing here reaches a
 * dataset.
 */
import { stackedTableRows, tallyBy, type YearPeriod } from '#lib/utils/vizAggregation.ts';
import type { NetworkData, NetworkEdgeKind } from '#lib/utils/networkAggregation.ts';

/** `12 works`, `2,112 pages`, or an empty string when there is nothing to count. */
export function countOf(n: number, singular: string, plural = `${singular}s`): string {
	return n > 0 ? `${n.toLocaleString('en-GB')} ${n === 1 ? singular : plural}` : '';
}

/** A type key as the charts print it, from the entity's own labels. */
export function typeLabeller(labels: Readonly<Record<string, string>>): (type: string) => string {
	return (type) => labels[type] || type.charAt(0).toUpperCase() + type.slice(1);
}

/** The length of the `--sys-viz-*` palette; later types fold into "Other". */
const PALETTE = 7;

/**
 * Categorical colours for a stack by type, keyed by the label its rows carry.
 *
 * The order is corpus size descending, ties broken on the raw type key so a
 * rebuild never reshuffles the plate; deriving it keeps the largest series on
 * `--sys-viz-1` (pine) as the corpus grows. Each page has its own map:
 * publication types and kinds of talk are different entities with different
 * rankings, and one shared map coloured neither honestly.
 */
export function typeColors(
	byType: Readonly<Record<string, readonly unknown[]>>,
	labelFor: (type: string) => string
): Record<string, string> {
	return Object.fromEntries(
		Object.entries(byType)
			.sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
			.slice(0, PALETTE)
			.map(([type], i) => [labelFor(type), `var(--sys-viz-${i + 1})`])
	);
}

export interface LanguageShare {
	language: string;
	count: number;
	pct: number;
}

/**
 * How much of a record is in each language, largest first. A record may name
 * one language, several separated by commas, or a list, and one in two
 * languages is counted once in each: the shares are of the language tally, not
 * of the record count.
 */
export function languageShares<T extends { language?: string | string[] }>(
	records: T[]
): LanguageShare[] {
	const tally = tallyBy(records, ({ language }) =>
		typeof language === 'string' ? language.split(',') : language
	);
	const total = tally.reduce((sum, { count }) => sum + count, 0);
	return tally
		.map(({ key, count }) => ({ language: key, count, pct: (count / total) * 100 }))
		.sort((a, b) => b.count - a.count || a.language.localeCompare(b.language));
}

/** The years a record covers: its first and last, their span, and each, newest first. */
export function yearsCovered(records: readonly { year: number }[]) {
	const years = [...new Set(records.map((record) => record.year))].sort((a, b) => b - a);
	const first = years.at(-1) ?? 0;
	const last = years[0] ?? 0;
	return { first, last, span: last - first + 1, years };
}

/** A figure added up per year (pages published), only for the years that have one. */
export function totalsByYear<T extends { year: number }>(
	records: readonly T[],
	valueOf: (record: T) => number | undefined
): Map<number, number> {
	const totals = new Map<number, number>();
	for (const record of records) {
		const value = valueOf(record);
		if (value) totals.set(record.year, (totals.get(record.year) ?? 0) + value);
	}
	return totals;
}

/**
 * The rows of the table under a stack by year, a year after `buildYear` marked
 * as holding forthcoming work.
 */
export function yearTableRows(
	stacked: Parameters<typeof stackedTableRows>[0],
	types: string[],
	buildYear: number
): ReturnType<typeof stackedTableRows> {
	return stackedTableRows(stacked, types).map((row) => ({
		...row,
		label: Number(row.label) > buildYear ? `${row.label} (forthcoming)` : row.label
	}));
}

/** Links from a plate into an index, filtered to what the mark counts. */
export function indexLinks(index: string, periods: readonly YearPeriod[] = []) {
	const where = (query: Record<string, string>) => `${index}?${new URLSearchParams(query)}`;
	const between = (first: number, last: number) => ({
		year_min: String(first),
		year_max: String(last)
	});
	return {
		where,
		tag: (tag: string) => where({ tag }),
		tagPeriod: (tag: string, key: string) => {
			const period = periods.find((candidate) => candidate.key === key);
			return where({ tag, ...(period && between(period.start, period.end)) });
		},
		project: (project: string) => where({ project }),
		projectYear: (project: string, year: number) => where({ project, ...between(year, year) })
	};
}

/**
 * What the controls of an egocentric network need: its people without the
 * centre, and the edge layers it has, each with its count.
 */
export function networkRoster(
	network: NetworkData,
	layers: readonly { kind: NetworkEdgeKind; label: string }[]
) {
	return {
		people: network.nodes.filter((node) => node.kind !== 'center').map((node) => node.id),
		layers: layers
			.map((layer) => ({
				...layer,
				count: network.edges.filter((edge) => edge.kind === layer.kind).length
			}))
			.filter((layer) => layer.count > 0)
	};
}

/**
 * The height an arc diagram may take. A cap, not a size (VizChartCard): the
 * ledger is as tall as its rows, plus room for the toolbar and a legend that
 * wraps on a phone; past ~30 rows the plate scrolls instead.
 */
export function arcHeight(shown: number, total: number): string {
	return `${Math.round(Math.min(Math.min(shown, total) * 24 + 260, 1050))}px`;
}

/**
 * The count of the locations section, which shows one of two datasets: the
 * records' places, or the collaborators placed so far (nothing until their
 * registries have loaded).
 */
export function locationsCount(
	view: {
		dataset: 'locations' | 'collaborators';
		affiliationStatus: string;
		collaborators: { mappedPeople: number };
	},
	places: readonly { count: number }[],
	itemSingular: string
): string {
	if (view.dataset === 'collaborators') {
		return view.affiliationStatus === 'ready'
			? countOf(view.collaborators.mappedPeople, 'collaborator')
			: '';
	}
	if (places.length === 0) return '';
	const items = places.reduce((sum, { count }) => sum + count, 0);
	return `${countOf(places.length, 'country', 'countries')}, ${countOf(items, itemSingular)}`;
}

/** One section of a visualisation page, as its contents ledger and head print it. */
export interface VizSectionEntry {
	id: string;
	no: string;
	title: string;
	count: string;
}

/**
 * Number a page's sections in the order they are written. `ContentsLedger`
 * renders the result and each entry is spread into its own `VizSection`, so
 * the ledger and the section heads can never drift apart.
 */
export function numberSections<K extends string>(
	sections: Record<K, Omit<VizSectionEntry, 'no'>>
): Record<K, VizSectionEntry> {
	return Object.fromEntries(
		Object.entries<Omit<VizSectionEntry, 'no'>>(sections).map(([key, section], i) => [
			key,
			{ ...section, no: `§ ${i + 1}` }
		])
	) as Record<K, VizSectionEntry>;
}

/**
 * Ink behind a figure in a count table, as a percentage: a pale wash at 1, 38%
 * at the busiest cell. The ceiling is the contrast budget, not taste: the
 * figure is printed on the tile in ink (cream at midnight) and holds 4.5:1 up
 * to about 40% in both themes. Past that neither ink nor paper type would
 * clear it in the middle of the ramp, and every figure has to stay readable.
 */
export function cellInk(count: number, max: number): number {
	return count === 0 || max === 0 ? 0 : Math.round(8 + (count / max) * 30);
}
