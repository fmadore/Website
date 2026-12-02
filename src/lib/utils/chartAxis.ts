/**
 * Axis maths for the SVG plates that draw a value axis (the stacked year
 * columns).
 *
 * Kept pure and out of the components for the reason the rest of the
 * visualisation logic is (`chartDescriptions.ts`, `networkLayout.ts`): a tick
 * ladder is arithmetic, and arithmetic is cheaper to prove than to eyeball at
 * five viewport widths.
 */

/**
 * The largest 1–2–5 interval that keeps an axis inside a tick budget.
 *
 * The ladder is 1, 2, 5, 10, 20, 50, 100 … — the only steps a reader adds up
 * without thinking. The budget is what makes it size-aware: a tall plate can
 * print a rule every two entries, a short one every five.
 *
 * @param maxValue the axis maximum (the largest column, or an explicit cap)
 * @param maxTicks how many intervals the axis may be divided into
 * @returns an interval from the 1–2–5 ladder, never below 1
 */
export function niceTickInterval(maxValue: number, maxTicks = 10): number {
	const max = Math.max(1, Math.ceil(Number.isFinite(maxValue) ? maxValue : 1));
	const budget = Math.max(1, Math.floor(Number.isFinite(maxTicks) ? maxTicks : 1));

	for (let magnitude = 1; magnitude <= 1e12; magnitude *= 10) {
		for (const step of [1, 2, 5]) {
			const interval = step * magnitude;
			if (max / interval <= budget) return interval;
		}
	}
	return max;
}

/**
 * The axis maximum, rounded up to the next tick on the ladder, so the axis
 * ends on a labelled rule and the tallest column sits inside it.
 *
 * @param maxValue the largest value the axis must hold
 * @param interval the tick interval, as `niceTickInterval` returns it
 */
export function niceAxisMax(maxValue: number, interval: number): number {
	const step = Number.isFinite(interval) && interval > 0 ? interval : 1;
	const max = Number.isFinite(maxValue) && maxValue > 0 ? maxValue : step;
	return Math.ceil(max / step) * step;
}

/**
 * The whole value axis: the ladder's interval, the maximum it ends on, and
 * every tick from zero up, so a plate draws its rules and labels from one
 * list.
 */
export function valueAxis(
	maxValue: number,
	maxTicks = 10
): { interval: number; max: number; ticks: number[] } {
	const interval = niceTickInterval(maxValue, maxTicks);
	const max = niceAxisMax(maxValue, interval);
	const ticks = Array.from({ length: max / interval + 1 }, (_, i) => i * interval);
	return { interval, max, ticks };
}
