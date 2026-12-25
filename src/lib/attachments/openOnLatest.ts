import type { Attachment } from 'svelte/attachments';

/** How much of the column after the last year stays in sight, to show there is one. */
const PEEK = 20;

/**
 * openOnLatest — a run of years wider than its box opens on the recent ones.
 *
 * Years are drawn left to right, so a box that scrolls sideways opens on the
 * oldest of them: on a phone the citation table showed three empty columns, 2013
 * to 2015, and the timeline the blank stretch before its first record. The
 * reader came for the present. Where the whole run fits, nothing moves.
 *
 * `years` matches the year columns; the last of them is set at the right-hand
 * edge, with a sliver of whatever follows it (a total) beside it. Without
 * `years` the box opens at its end. Instant, not smooth (the register is print),
 * and once, so a reader who scrolls back is never pulled forward again.
 */
export function openOnLatest(years?: string): Attachment<HTMLElement> {
	return (node) => {
		if (node.scrollWidth <= node.clientWidth) return;
		const last = years ? Array.from(node.querySelectorAll<HTMLElement>(years)).at(-1) : undefined;
		node.scrollLeft = last
			? last.offsetLeft + last.offsetWidth + PEEK - node.clientWidth
			: node.scrollWidth;
	};
}
