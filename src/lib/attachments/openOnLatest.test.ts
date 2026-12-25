import { describe, expect, it } from 'vitest';
import { openOnLatest } from './openOnLatest';

/** The few properties the attachment reads; the suite runs without a document. */
function box(scrollWidth: number, clientWidth: number, columns: [number, number][] = []) {
	const node = {
		scrollWidth,
		clientWidth,
		scrollLeft: 0,
		querySelectorAll: () =>
			columns.map(([offsetLeft, offsetWidth]) => ({ offsetLeft, offsetWidth }))
	};
	return node as unknown as HTMLElement;
}

describe('openOnLatest', () => {
	it('leaves a run of years that fits where it is', () => {
		const node = box(358, 358, [[300, 44]]);
		openOnLatest('.year')(node);
		expect(node.scrollLeft).toBe(0);
	});

	it('sets the last year at the right-hand edge, with a sliver of the next column', () => {
		const node = box(1000, 358, [
			[224, 44],
			[268, 44],
			[850, 44]
		]);
		openOnLatest('.year')(node);
		expect(node.scrollLeft).toBe(850 + 44 + 20 - 358);
	});

	it('opens at the end where no column is named, or none is found', () => {
		for (const attachment of [openOnLatest(), openOnLatest('.absent')]) {
			const node = box(1000, 358);
			attachment(node);
			expect(node.scrollLeft).toBe(1000);
		}
	});
});
