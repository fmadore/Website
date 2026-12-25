<script module lang="ts">
	// Define the structure for marker data (compatible with previous version)
	export type MarkerData = {
		id: string;
		title: string;
		coordinates: { latitude: number; longitude: number };
		year?: number;
		activityType?: string;
		image?: string;
	};
</script>

<script lang="ts">
	import RecoveryActions from './RecoveryActions.svelte';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { assetHref } from '#lib/utils/paths.ts';
	import { escapeMapText, popupText } from '#lib/utils/locationMapContent.ts';
	import { mapFitPadding, markersAtSamePoint, minZoomFor } from '#lib/utils/mapPoints.ts';
	import { getTheme } from '#lib/stores/themeStore.svelte.ts';
	import {
		getCSSVariableValueWithFallback,
		getResolvedChartColors
	} from '#lib/utils/chartColorUtils.ts';
	import { toRgbString } from '#lib/utils/colorContrast.ts';
	import { prefersReducedMotion } from '#lib/utils/motion.ts';
	import { useMapLibre } from '#lib/utils/useMapLibre.svelte.ts';
	import { createContainedPopup } from '#lib/utils/mapPopups.ts';
	import type { GeoJSONSource, Popup } from 'maplibre-gl';
	import '#styles/components/map-chrome.css';

	// Map configuration props with defaults using Svelte 5 $props() rune
	let {
		markersData = [],
		showLegend = false,
		compact = false
	}: {
		markersData?: MarkerData[];
		/** When true, renders a colour legend for the activity-type markers. */
		showLegend?: boolean;
		/** Zoom and full screen only, for a small plate of one venue. */
		compact?: boolean;
	} = $props();

	const SOURCE_ID = 'activities';
	const CLUSTER_LAYER = 'activity-clusters';
	const CLUSTER_COUNT_LAYER = 'activity-cluster-count';
	const POINT_LAYER = 'activity-points';

	// Canonical mapping between activity type, human label, and the CSS variable
	// used by both the map layer paint and the legend swatches. Keep in sync
	// with the `match` expression in setupClusterLayers().
	const LEGEND_ITEMS: Array<{
		type: string;
		label: string;
		colorKey: 'accent' | 'plum' | 'mauve' | 'sage' | 'primary';
	}> = [
		{ type: 'conference', label: 'Conference', colorKey: 'plum' },
		{ type: 'lecture', label: 'Lecture', colorKey: 'accent' },
		{ type: 'workshop', label: 'Workshop', colorKey: 'mauve' },
		{ type: 'event', label: 'Event', colorKey: 'sage' },
		{ type: '__other__', label: 'Other', colorKey: 'primary' }
	];

	// Only show the legend entries for types that actually appear in the data.
	// Uses a plain array (not a Set) to avoid svelte/prefer-svelte-reactivity;
	// the list of known types is tiny so the O(n) includes() lookup is fine.
	const legendEntries = $derived.by(() => {
		if (!showLegend) return [];
		const present: string[] = [];
		let hasOther = false;
		for (const item of markersData) {
			const t = item.activityType;
			if (t && LEGEND_ITEMS.some((entry) => entry.type === t)) {
				if (!present.includes(t)) present.push(t);
			} else {
				hasOther = true;
			}
		}
		return LEGEND_ITEMS.filter((entry) =>
			entry.type === '__other__' ? hasOther : present.includes(entry.type)
		);
	});

	let mapContainer: HTMLElement;

	// State
	let activePopup: Popup | null = null;

	// A small ledger, year and title. Several talks given at one place share one
	// point, and no zoom level parts them, so the popup lists them all. A talk
	// alone at its point shows its picture as well.
	function createPopupContent(items: MarkerData[]): string {
		const alone = items.length === 1;
		const rows = [...items]
			.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
			.map((item) => {
				const linkUrl = resolve('/communications/[id]', { id: item.id });
				const picture =
					alone && item.image
						? `<img src="${escapeMapText(assetHref(item.image))}" alt="" class="map-popup-image">`
						: '';
				return `
					<li>
						<a href="${linkUrl}" target="_self" class="map-popup-link">
							<span class="map-popup-year">${item.year ?? ''}</span>
							<strong>${popupText(item.title)}</strong>
							${picture}
						</a>
					</li>`;
			})
			.join('');
		return `
			<div class="map-popup-talks">
				${alone ? '' : `<p class="map-popup-count">${items.length} talks here</p>`}
				<ul>${rows}</ul>
			</div>
		`;
	}

	function openPopupAt(id: string) {
		const map = ml.map;
		const maplibregl = ml.maplibregl;
		// Read from the props rather than the rendered feature: a tile rounds its
		// coordinates, and gives back only the talks it happened to draw.
		const items = markersAtSamePoint(markersData, id);
		const [first] = items;
		if (!map || !maplibregl || !first) return;

		activePopup?.remove();
		const { longitude, latitude } = first.coordinates;
		const popup = createContainedPopup(
			maplibregl,
			map,
			mapContainer,
			{
				lngLat: [longitude, latitude],
				className: 'talks-map-popup',
				offset: 12,
				maxWidth: '280px'
			},
			createPopupContent(items)
		);
		popup.on('close', () => {
			if (activePopup === popup) activePopup = null;
		});
		popup.addTo(map);
		activePopup = popup;
	}

	// Build a GeoJSON FeatureCollection from marker data.
	function buildFeatureCollection(data: MarkerData[]): GeoJSON.FeatureCollection {
		return {
			type: 'FeatureCollection',
			features: data
				.filter((item) => item.coordinates)
				.map((item) => ({
					type: 'Feature',
					geometry: {
						type: 'Point',
						coordinates: [item.coordinates.longitude, item.coordinates.latitude]
					},
					properties: {
						id: item.id,
						// Null is safer than undefined here: MapLibre's GeoJSON worker
						// drops properties with undefined values, which breaks `['get', ...]`.
						activityType: item.activityType ?? null
					}
				}))
		};
	}

	// Register source + cluster/point layers. Call once per style load.
	function setupClusterLayers() {
		const map = ml.map;
		if (!map || !ml.maplibregl) return;

		const colors = getResolvedChartColors();
		// MapLibre's style spec can't parse oklch() (which several --sys-viz-*
		// palette tokens resolve to), so every colour handed to a paint property
		// is normalised to rgb() first.
		// The cluster count sits on a `--color-primary` fill, so its ink is the
		// token that pairs with that fill by definition: warm paper on daylight,
		// the film ground on midnight. It read `--color-white` with a `#ffffff`
		// fallback, which contradicted the note directly below it and printed a
		// cold label on a warm plate in both themes.
		const labelColor = toRgbString(
			getCSSVariableValueWithFallback('--color-text-inverted', '#faf7ef')
		);
		// Warm paper surface, never pure white — a white fallback is the wrong
		// temperature on daylight and badly wrong on the microfilm ground.
		const strokeColor = toRgbString(colors.surface || '#f3eee0');
		const clusterColor = toRgbString(colors.primary);
		const pointColors = {
			lecture: toRgbString(colors.accent),
			event: toRgbString(colors.sage),
			conference: toRgbString(colors.plum),
			workshop: toRgbString(colors.mauve),
			other: toRgbString(colors.primary)
		};

		if (!map.getSource(SOURCE_ID)) {
			map.addSource(SOURCE_ID, {
				type: 'geojson',
				data: { type: 'FeatureCollection', features: [] },
				cluster: true,
				clusterMaxZoom: 14,
				clusterRadius: 50
			});
		}

		if (!map.getLayer(CLUSTER_LAYER)) {
			map.addLayer({
				id: CLUSTER_LAYER,
				type: 'circle',
				source: SOURCE_ID,
				filter: ['has', 'point_count'],
				paint: {
					'circle-color': clusterColor,
					'circle-opacity': 0.85,
					'circle-radius': ['step', ['get', 'point_count'], 16, 10, 22, 30, 28],
					'circle-stroke-width': 2,
					'circle-stroke-color': strokeColor
				}
			});
		}

		if (!map.getLayer(CLUSTER_COUNT_LAYER)) {
			map.addLayer({
				id: CLUSTER_COUNT_LAYER,
				type: 'symbol',
				source: SOURCE_ID,
				filter: ['has', 'point_count'],
				layout: {
					'text-field': ['get', 'point_count_abbreviated'],
					'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
					'text-size': 12,
					'text-allow-overlap': true
				},
				paint: {
					'text-color': labelColor
				}
			});
		}

		if (!map.getLayer(POINT_LAYER)) {
			map.addLayer({
				id: POINT_LAYER,
				type: 'circle',
				source: SOURCE_ID,
				filter: ['!', ['has', 'point_count']],
				paint: {
					'circle-color': [
						'match',
						['get', 'activityType'],
						'lecture',
						pointColors.lecture,
						'event',
						pointColors.event,
						'conference',
						pointColors.conference,
						'workshop',
						pointColors.workshop,
						/* other */ pointColors.other
					],
					'circle-radius': 7,
					'circle-stroke-width': 2,
					'circle-stroke-color': strokeColor
				}
			});
		}

		bindLayerInteractions();
	}

	// Attach click + cursor handlers. Safe to call after every setupClusterLayers().
	let interactionsBound = false;
	function bindLayerInteractions() {
		const map = ml.map;
		if (!map || interactionsBound) return;
		interactionsBound = true;

		// Cluster click: list the talks if they all share one point, else zoom to
		// the level that parts them.
		map.on('click', CLUSTER_LAYER, async (e) => {
			if (!map) return;
			const features = map.queryRenderedFeatures(e.point, { layers: [CLUSTER_LAYER] });
			const feature = features[0];
			if (!feature || feature.geometry.type !== 'Point') return;
			const clusterId = feature.properties?.cluster_id as number | undefined;
			if (clusterId === undefined) return;
			const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
			if (!source) return;
			try {
				const count = Number(feature.properties?.point_count ?? 0);
				const leaves = await source.getClusterLeaves(clusterId, count, 0);
				const id = String(leaves[0]?.properties?.id);
				if (markersAtSamePoint(markersData, id).length === leaves.length) {
					openPopupAt(id);
					return;
				}
				const zoom = await source.getClusterExpansionZoom(clusterId);
				map.easeTo({
					center: feature.geometry.coordinates as [number, number],
					zoom,
					duration: prefersReducedMotion() ? 0 : 500
				});
			} catch (err) {
				if (import.meta.env.DEV) console.error('Cluster expansion failed:', err);
			}
		});

		// Unclustered point click. Past the clustering zoom, talks at one place are
		// drawn on top of one another, so the topmost stands for them all.
		map.on('click', POINT_LAYER, (e) => {
			const id = e.features?.[0]?.properties?.id;
			if (id !== undefined) openPopupAt(String(id));
		});

		// Cursor feedback.
		for (const layer of [CLUSTER_LAYER, POINT_LAYER]) {
			map.on('mouseenter', layer, () => {
				if (map) map.getCanvas().style.cursor = 'pointer';
			});
			map.on('mouseleave', layer, () => {
				if (map) map.getCanvas().style.cursor = '';
			});
		}
	}

	// The data the camera was last fitted to: a theme swap redraws the same talks
	// and must not throw away the reader's own framing.
	let fittedData: MarkerData[] | null = null;

	// Push data into the existing source + fit the camera to new data.
	function pushMarkersToSource(data: MarkerData[]) {
		const map = ml.map;
		const maplibregl = ml.maplibregl;
		if (!map || !maplibregl) return;

		if (activePopup) {
			activePopup.remove();
			activePopup = null;
		}

		const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
		if (!source) return;
		source.setData(buildFeatureCollection(data));

		const validPoints = data.filter((item) => item.coordinates);
		if (validPoints.length === 0 || fittedData === data) return;
		fittedData = data;

		const bounds = new maplibregl.LngLatBounds();
		validPoints.forEach((item) => {
			bounds.extend([item.coordinates.longitude, item.coordinates.latitude]);
		});
		if (bounds.isEmpty()) return;

		const reducedMotion = prefersReducedMotion();
		map.fitBounds(bounds, {
			padding: mapFitPadding(bounds),
			maxZoom: validPoints.length === 1 ? 6 : 10,
			duration: reducedMotion ? 0 : 1200,
			// `curve: 1.4` gives a gentle ease that reads well in globe projection.
			curve: 1.4
		});
	}

	// Shared MapLibre lifecycle (WebGL guard, dynamic import, controls, theme
	// style swap, cleanup). setStyle clears sources/layers, so onStyleReady
	// re-registers them and re-pushes the data after every style load.
	const ml = useMapLibre({
		getContainer: () => mapContainer,
		getMapOptions: () => ({
			center: [0, 20],
			zoom: 2,
			maxZoom: 19,
			minZoom: minZoomFor(mapContainer.clientWidth),
			// The credits stay open as a line of text rather than folding into
			// an "i" on narrow plates: they are a licence requirement.
			attributionControl: { compact: false }
		}),
		isDark: () => getTheme() === 'dark',
		compact: untrack(() => compact),
		onStyleReady: () => {
			setupClusterLayers();
			pushMarkersToSource(markersData);
		},
		watchData: () => markersData,
		onDataChange: () => pushMarkersToSource(markersData),
		onCleanup: () => {
			interactionsBound = false;
			fittedData = null;
			if (activePopup) {
				activePopup.remove();
				activePopup = null;
			}
		}
	});
	const importError = $derived(ml.importError);
</script>

<div bind:this={mapContainer} class="map-container map-chrome">
	{#if importError}
		<div class="state-note map-state-note" role="status">
			<span class="dateline">Map unavailable</span>
			<p>The map could not be loaded. The talk records on this page are unaffected.</p>
			<RecoveryActions retry={ml.retry} label="Retry map" />
		</div>
	{/if}
	{#if showLegend && !importError && legendEntries.length > 0}
		<div class="map-legend" role="group" aria-label="Activity type legend">
			<ul>
				{#each legendEntries as entry (entry.type)}
					<li>
						<span class="legend-swatch legend-swatch-{entry.colorKey}" aria-hidden="true"></span>
						<span class="legend-label">{entry.label}</span>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>

<style>
	/* The page that holds the map may set its height; a talk's record gives it
	 * the whole of its plate. */
	.map-container {
		width: 100%;
		height: var(--map-height, 400px);
		position: relative;
		border-radius: 0;
		overflow: hidden;
		z-index: 1;
		isolation: isolate;
	}

	/* The map's buttons, credits and popups (their look, their 44px touch floor
	 * and their stacking) are the shared `map-chrome.css`. */

	/* Marker-colour legend (shown on the conference-activity map). Flat
	   archival key: square and hairline. Level with the map's buttons, so an
	   open popup lies over it. */
	.map-legend {
		position: absolute;
		bottom: var(--space-3);
		left: var(--space-3);
		z-index: 2;
		padding: var(--space-2) var(--space-3);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		letter-spacing: var(--tracking-figures);
		line-height: var(--line-height-normal);
		color: var(--color-text-soft);
		background-color: var(--color-surface-elevated);
		border: var(--border-width-thin) solid var(--color-border);
		pointer-events: auto;
	}

	.map-legend ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.map-legend li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.legend-swatch {
		display: inline-block;
		width: 0.75rem;
		height: 0.75rem;
		border-radius: var(--border-radius-full);
		border: var(--border-width-medium) solid var(--color-surface);
		outline: var(--border-width-thin) solid color-mix(in srgb, var(--color-text) 20%, transparent);
		flex-shrink: 0;
	}

	/* Keep in sync with the `match` expression in setupClusterLayers(). The
	   colour keys map to the Ink + Signal viz palette: accent=pine,
	   plum=--sys-viz-6, mauve=--sys-viz-5, sage=--sys-viz-3, primary=ink. */
	.legend-swatch-primary {
		background-color: var(--color-primary);
	}

	.legend-swatch-accent {
		background-color: var(--color-accent);
	}

	.legend-swatch-plum {
		background-color: var(--sys-viz-6);
	}

	.legend-swatch-mauve {
		background-color: var(--sys-viz-5);
	}

	.legend-swatch-sage {
		background-color: var(--sys-viz-3);
	}

	@media (--sm-down) {
		.map-legend {
			font-size: var(--font-size-2xs);
			padding: var(--space-1) var(--space-2);
		}
	}

	/* The honest state fills the plate the map would have occupied; the panel
	 * itself is the shared `.state-note` idiom (ink-signal.css). A failed fetch
	 * is not the reader's mistake, so it is set in apparatus ink, not danger. */
	.map-state-note {
		position: absolute;
		inset: 0;
		z-index: calc(var(--z-dropdown) + 1);
		background: var(--color-surface);
		width: 100%;
		height: 100%;
	}

	/* The popup's card, tip and cross are the shared `map-chrome.css`. Its class
	 * is this map's own: `LocationMap` pads its card otherwise, and the two share
	 * a session. */
	:global(.talks-map-popup .maplibregl-popup-content) {
		padding: 0 var(--space-3);
	}

	:global(.map-popup-talks) {
		display: flex;
		flex-direction: column;
		min-height: 0;
		/* MapLibre sets its own sans; a title is the document voice. */
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-normal);
	}

	/* As tall as the cross beside it, so the first rule passes under both. */
	:global(.map-popup-count) {
		display: flex;
		align-items: center;
		flex: none;
		min-height: var(--popup-cross);
		margin: 0;
		padding-inline-end: calc(var(--popup-cross) - var(--space-3));
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		color: var(--color-text-light);
	}

	:global(.map-popup-talks ul) {
		list-style: none;
		min-height: 0;
		margin: 0;
		padding: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	:global(.map-popup-talks li) {
		margin: 0;
	}

	:global(.map-popup-count + ul > li) {
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	:global(.map-popup-link) {
		display: grid;
		grid-template-columns: 4ch 1fr;
		column-gap: var(--space-3);
		align-items: baseline;
		padding: var(--space-2) 0;
		color: var(--color-text);
		text-decoration: none;
	}

	/* A talk alone has no line above it: its title keeps clear of the cross. */
	:global(.map-popup-talks > ul:first-child .map-popup-link) {
		padding-inline-end: calc(var(--popup-cross) - var(--space-3));
	}

	:global(.map-popup-link strong) {
		font-weight: var(--font-weight-medium);
		color: var(--color-primary);
		text-wrap: pretty;
	}

	:global(.map-popup-link:hover strong) {
		text-decoration: underline;
	}

	:global(.map-popup-year) {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		font-variant-numeric: tabular-nums;
		color: var(--color-text-light);
	}

	/* Set whole under the title: most are posters, which a strip would cut. */
	:global(.map-popup-link .map-popup-image) {
		grid-column: 2;
		width: auto;
		max-width: 100%;
		max-height: var(--space-32);
		margin-top: var(--space-2);
		border: var(--border-width-thin) solid var(--color-border);
	}

	@media (--touch) {
		:global(.map-popup-link) {
			min-height: var(--space-11);
		}
	}
</style>
