import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';

/**
 * How far ahead of the viewport a heavy plate starts loading.
 *
 * One number for every plate on the site — maps and charts alike. The figure is
 * chosen so that the note a plate prints while it loads is, on an ordinary
 * scroll, never actually read: 400px is roughly half a phone viewport ahead of
 * the reader, which is longer than any of these chunks takes to arrive on a
 * warm connection and long enough on a cold one that the chart is drawing by
 * the time the plate's top edge appears.
 *
 * Exported so the observer's margin and anything asserting on it (the bundle
 * probes, a future test) read the same constant rather than two copies of a
 * string.
 */
export const IN_VIEW_ROOT_MARGIN = '400px 0px';

/**
 * inView — run a callback once, just before an element scrolls into view.
 *
 * The one gate for every heavy plate: the MapLibre plates on the two
 * visualisation pages and on a talk record, and the chart plates that measure
 * their box before they draw (`VizChartCard`).
 * Each of those costs hundreds of kilobytes and, on the visualisation pages,
 * several seconds of main thread; each of them also sits well below the fold
 * (the publisher map is fourteen viewports down at 375px). Mounting them
 * eagerly spends the whole budget before the reader has seen anything.
 *
 * The attachment fires at most once and disconnects immediately, because these are
 * imports, not animations: there is nothing to undo when the plate leaves the
 * viewport again, and re-firing would only re-enter a module the browser has
 * already cached.
 *
 * Where `IntersectionObserver` is missing the callback runs at once. That is
 * the honest fallback: the page then behaves exactly as it did before this gate
 * existed, rather than showing a note that will never resolve.
 */
export function inView(callback: () => void): Attachment<Element> {
	return (node) => {
		// Untracked: a callback that ran at once would otherwise make the state it
		// reads a dependency, and re-run the attachment when that state changes.
		if (typeof IntersectionObserver === 'undefined') {
			untrack(callback);
			return;
		}

		let fired = false;
		const observer = new IntersectionObserver(
			(entries) => {
				if (fired || !entries.some((entry) => entry.isIntersecting)) return;
				fired = true;
				observer.disconnect();
				callback();
			},
			{ rootMargin: IN_VIEW_ROOT_MARGIN }
		);
		observer.observe(node);
		return () => observer.disconnect();
	};
}
