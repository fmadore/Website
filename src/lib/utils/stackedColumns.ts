/**
 * The arithmetic behind the stacked year columns (`StackedYearBars`): which
 * series get a hue, how each year's column stacks, and how often a year can
 * be labelled. Pure, so it is unit tested rather than eyeballed on a plate.
 */

/** Hues spent on a stack; everything past them folds into "Other". */
export const MAX_SERIES = 7;

/** The name of the folded series: the absence of a category, not one more. */
export const OTHER_SERIES = 'Other';

export interface StackSeries {
	/** The column name in the rows, and the legend label. */
	key: string;
	/**
	 * The series' colour token (`var(--sys-viz-N)`), or `null` for the folded
	 * "Other", which the plate draws in quiet ink rather than an eighth hue.
	 */
	color: string | null;
	/** The row columns summed into this series: itself, or everything folded. */
	members: string[];
}

/**
 * Plan the series of a stack.
 *
 * A categorical hue is a property of the entity, not of its position in a
 * sorted list: cycling `index % colors.length` meant "Book" changed colour the
 * moment a new type appeared. So `colorMap` fixes each key's hue, at most
 * `maxSeries` hues are spent (in the map's own order, which is the legend's),
 * and every other key — unmapped, or mapped past the cap — folds into one
 * "Other" series, listed last. Without a map the keys take `--sys-viz-1..7`
 * in sorted order, which is stable for a fixed key set but not a growing one.
 */
export function planStackSeries(
	keys: readonly string[],
	colorMap?: Readonly<Record<string, string>>,
	maxSeries = MAX_SERIES
): StackSeries[] {
	const map =
		colorMap ??
		Object.fromEntries(
			[...keys]
				.sort()
				.slice(0, maxSeries)
				.map((key, i) => [key, `var(--sys-viz-${i + 1})`])
		);
	const present = new Set(keys);
	const hued = Object.keys(map)
		.filter((key) => present.has(key))
		.slice(0, maxSeries);
	const huedSet = new Set(hued);
	const folded = keys.filter((key) => !huedSet.has(key));
	return [
		...hued.map((key) => ({ key, color: map[key]!, members: [key] })),
		...(folded.length > 0 ? [{ key: OTHER_SERIES, color: null, members: folded }] : [])
	];
}

export interface StackSegment {
	/** The series this segment belongs to. */
	key: string;
	value: number;
	/** Cumulative counts below and at the top of the segment. */
	start: number;
	end: number;
}

export interface StackColumn {
	year: number;
	total: number;
	/** Later than the last year that has happened: forthcoming work. */
	forthcoming: boolean;
	/** Non-empty segments, bottom up, in series order. */
	segments: StackSegment[];
}

/**
 * Stack each row (one per year, a count per key) into a column of segments
 * in series order, the first series at the base. Empty segments are dropped;
 * an empty year keeps its column, with no segments and a total of 0.
 */
export function stackColumns(
	rows: ReadonlyArray<Record<string, number>>,
	series: readonly StackSeries[],
	forthcomingAfter?: number
): StackColumn[] {
	return rows.map((row) => {
		const year = row.year ?? 0;
		const segments: StackSegment[] = [];
		let total = 0;
		for (const { key, members } of series) {
			const value = members.reduce((sum, member) => sum + (row[member] ?? 0), 0);
			if (value <= 0) continue;
			segments.push({ key, value, start: total, end: total + value });
			total += value;
		}
		return {
			year,
			total,
			forthcoming: forthcomingAfter !== undefined && year > forthcomingAfter,
			segments
		};
	});
}

/** Each series' total across every column, in series order. */
export function seriesTotals(
	columns: readonly StackColumn[],
	series: readonly StackSeries[]
): Array<{ label: string; value: number }> {
	return series.map(({ key }) => ({
		label: key,
		value: columns.reduce(
			(sum, column) => sum + (column.segments.find((s) => s.key === key)?.value ?? 0),
			0
		)
	}));
}

/**
 * How many years apart the year labels can be printed: the smallest step on
 * 1, 2, 5, 10, 20 whose span of columns is wide enough for one label. A
 * labelled year is one divisible by the step, so the labels land on round
 * years rather than on whichever year the axis happens to start.
 *
 * @param pitch the horizontal distance between two columns, in px
 * @param labelWidth what one year label needs, its air included, in px
 */
export function yearLabelStep(pitch: number, labelWidth: number): number {
	for (const step of [1, 2, 5, 10, 20]) {
		if (pitch * step >= labelWidth) return step;
	}
	return 50;
}
