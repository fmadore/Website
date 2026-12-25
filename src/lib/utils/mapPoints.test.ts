import { describe, expect, it } from 'vitest';
import { mapFitPadding, markersAtSamePoint, minZoomFor } from './mapPoints';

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

describe('mapFitPadding', () => {
	const extent = (west: number, south: number, east: number, north: number) => ({
		getWest: () => west,
		getSouth: () => south,
		getEast: () => east,
		getNorth: () => north
	});

	it('stands a single place in the middle of the plate', () => {
		const { top, right, bottom, left } = mapFitPadding(extent(2.1, 13.5, 2.1, 13.5));
		expect(left).toBe(right);
		expect(top).toBe(bottom);
	});

	it('keeps the easternmost of several places clear of the column of buttons', () => {
		expect(mapFitPadding(extent(-97.7, -33.9, 114.2, 52.5)).right).toBeGreaterThan(56);
	});
});

describe('minZoomFor', () => {
	// The talks map on a phone, its column of buttons, and the radius of a cluster.
	const plate = { width: 358, height: 423 };
	const room = plate.width - 56 - 22;
	/** Pixels between Austin and Hong Kong at a zoom, on MapLibre's 512px world. */
	const span = (zoom: number) => ((114.2 - -97.7) / 360) * 512 * 2 ** zoom;

	it('lets a phone hold every talk clear of the buttons', () => {
		// MapLibre stops where the world still fills the plate's height.
		const furthest = Math.max(minZoomFor(plate.width), Math.log2(plate.height / 512));
		expect(span(furthest)).toBeLessThan(room);
		expect(span(0)).toBeGreaterThan(room);
	});

	it('keeps a wide plate from repeating the world', () => {
		expect(minZoomFor(1200)).toBe(1);
	});
});
