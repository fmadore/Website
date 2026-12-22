import { describe, expect, it } from 'vitest';
import { diffImages } from './image-diff.mjs';

const image = (width, height, fill = 255) => ({
	width,
	height,
	data: new Uint8Array(width * height * 3).fill(fill)
});

describe('diffImages', () => {
	it('finds nothing between identical images, or below the tolerance', () => {
		expect(diffImages(image(4, 4), image(4, 4))).toMatchObject({ changed: 0, firstRow: null });
		expect(diffImages(image(4, 4, 255), image(4, 4, 240)).changed).toBe(0);
	});

	it('counts changed pixels and names the first row', () => {
		const head = image(4, 4);
		head.data[(2 * 4 + 1) * 3] = 0;
		const result = diffImages(image(4, 4), head);
		expect(result).toMatchObject({ changed: 1, share: 1 / 16, firstRow: 2 });
		expect([...result.diff.slice(27, 30)]).toEqual([214, 40, 40]);
	});

	it('counts what only one image has as changed', () => {
		expect(diffImages(image(4, 4), image(4, 6))).toMatchObject({
			height: 6,
			changed: 8,
			firstRow: 4
		});
	});
});
