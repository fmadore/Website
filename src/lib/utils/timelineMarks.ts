/**
 * Where the career timeline's marks sit in their lane, and which one a pointer
 * is on.
 *
 * A dot takes a 24px target (WCAG 2.5.8), but a busy lane sets its records a
 * pixel or two apart, so the targets overlap almost entirely and the browser
 * hands every event to whichever was drawn last. The targets therefore only
 * say that the pointer is near something; `markAt` decides what.
 *
 * Pure, so both rules are tested against the real records.
 */

export interface TimelineMarkBox {
	/** Centre of a dot, or left edge of a bar. */
	x: number;
	/** Vertical centre. */
	y: number;
	/** Width of a bar; 0 for a dot. */
	width: number;
	/** A bar (a span of time) rather than a dot (a single date). */
	duration: boolean;
}

export const DOT_RADIUS = 6;
export const BAR_HALF_HEIGHT = 9;
/** Half of the 24px pointer target. */
export const TARGET_HALF = 12;

/** Dots in one row closer than this cannot be told apart by a pointer. */
const DOT_GAP = 4;
/**
 * The centre line first, then above and below it, inside a 52px lane. The last
 * two overlap their neighbours and serve only dates with four or five records.
 */
const DOT_ROWS = [0, -13, 13, -6.5, 6.5] as const;
const BAR_ROWS = [0, 14, -14] as const;

/**
 * The vertical offset of each mark of one lane, given in chronological order.
 *
 * Marks stay on the centre line until one would hide another: a dot that falls
 * on the last one, or a bar that covers most of an earlier bar. Those take the
 * row above or below, so records of the same date stand apart.
 */
export function laneOffsets(marks: readonly Omit<TimelineMarkBox, 'y'>[]): number[] {
	const lastDot = new Map<number, number>();
	const bars: { row: number; start: number; end: number }[] = [];

	return marks.map(({ x, width, duration }) => {
		if (!duration) {
			const gap = (row: number) => x - (lastDot.get(row) ?? Number.NEGATIVE_INFINITY);
			const row =
				DOT_ROWS.find((candidate) => gap(candidate) >= DOT_GAP) ??
				DOT_ROWS.reduce((best, candidate) => (gap(candidate) > gap(best) ? candidate : best));
			lastDot.set(row, x);
			return row;
		}
		const end = x + width;
		const isCovered = (row: number) =>
			bars.some((bar) => {
				if (bar.row !== row) return false;
				const shared = Math.min(end, bar.end) - Math.max(x, bar.start);
				return shared > Math.min(width, bar.end - bar.start) / 2;
			});
		const row = BAR_ROWS.find((candidate) => !isCovered(candidate)) ?? 0;
		bars.push({ row, start: x, end });
		return row;
	});
}

/**
 * The index of the mark at a point, or -1 when no target reaches it. A dot
 * under the pointer wins over the bar it is drawn on; failing both, the nearest
 * mark whose target holds the point.
 */
export function markAt(marks: readonly TimelineMarkBox[], x: number, y: number): number {
	let best = -1;
	let bestTier = Number.POSITIVE_INFINITY;
	let bestDistance = Number.POSITIVE_INFINITY;

	marks.forEach((mark, index) => {
		const dy = Math.abs(y - mark.y);
		if (dy > TARGET_HALF) return;

		let tier: number;
		let distance: number;
		if (mark.duration) {
			const beyond = Math.max(mark.x - x, x - (mark.x + mark.width), 0);
			const reach = Math.max(0, TARGET_HALF - mark.width / 2);
			if (beyond > reach) return;
			const inside = beyond === 0 && dy <= BAR_HALF_HEIGHT;
			tier = inside ? 1 : 2;
			distance = Math.hypot(beyond, dy);
		} else {
			const dx = Math.abs(x - mark.x);
			if (dx > TARGET_HALF) return;
			distance = Math.hypot(dx, dy);
			tier = distance <= DOT_RADIUS ? 0 : 2;
		}

		if (tier < bestTier || (tier === bestTier && distance < bestDistance)) {
			best = index;
			bestTier = tier;
			bestDistance = distance;
		}
	});

	return best;
}
