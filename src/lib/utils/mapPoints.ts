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
