import { describe, expect, it } from 'vitest';
import { markersAtSamePoint } from './mapPoints';

const at = (id: string, latitude: number, longitude: number) => ({
	id,
	coordinates: { latitude, longitude }
});
const markers = [at('a', 52.5, 13.4), at('b', 48.8, 2.3), at('c', 52.5, 13.4), at('d', 52.5, 13.5)];

describe('markersAtSamePoint', () => {
	it('lists every marker at the point, in order, and no neighbour', () => {
		expect(markersAtSamePoint(markers, 'c').map(({ id }) => id)).toEqual(['a', 'c']);
	});

	it('returns a lone marker by itself', () => {
		expect(markersAtSamePoint(markers, 'b').map(({ id }) => id)).toEqual(['b']);
	});

	it('returns nothing for an unknown id', () => {
		expect(markersAtSamePoint(markers, 'z')).toEqual([]);
	});
});
