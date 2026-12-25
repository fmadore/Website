type Located = { id: string; coordinates: { latitude: number; longitude: number } };

/**
 * Every marker at the exact point of the marker `id`, itself included, in list
 * order. Empty when no marker has that id.
 */
export function markersAtSamePoint<T extends Located>(markers: readonly T[], id: string): T[] {
	const at = markers.find((marker) => marker.id === id)?.coordinates;
	if (!at) return [];
	return markers.filter(
		({ coordinates }) =>
			coordinates?.latitude === at.latitude && coordinates.longitude === at.longitude
	);
}

/** The box around a set of points, as MapLibre's `LngLatBounds` states it. */
interface Extent {
	getWest(): number;
	getSouth(): number;
	getEast(): number;
	getNorth(): number;
}

/**
 * Room left around the points a map opens on, in pixels. The right side is the
 * widest: the zoom, globe and fullscreen buttons stand there, 44px wide on a
 * touch screen, and would cover the easternmost marker. A single place reaches
 * no edge and stands in the middle of the plate.
 */
export function mapFitPadding(extent: Extent) {
	const onePlace = extent.getWest() === extent.getEast() && extent.getSouth() === extent.getNorth();
	return { top: 60, right: onePlace ? 60 : 80, bottom: 60, left: onePlace ? 60 : 40 };
}

/**
 * How far out a map may zoom, from the width of its plate. The world is 512px
 * wide at zoom 0 and twice that at 1, where a phone holds neither the talks nor
 * the publishers between its margins. Below 512px the floor is therefore
 * MapLibre's own, the zoom at which the world still fills the plate's height; a
 * wide plate would repeat the world there.
 */
export function minZoomFor(plateWidth: number): number {
	return plateWidth < 512 ? -1 : 1;
}
