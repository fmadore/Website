/**
 * MapLibre Initialization Hook
 *
 * Centralized lifecycle management for MapLibre map components. Handles WebGL 2 feature detection, container-layout waiting,
 * dynamic import (module + CSS + worker via `loadMapLibre`), map construction
 * with the standard control set, theme-driven style swapping, data updates,
 * and cleanup.
 *
 * Usage:
 * ```svelte
 * <script lang="ts">
 *   const ml = useMapLibre({
 *     getContainer: () => mapContainer,
 *     getMapOptions: () => ({ center: [10, 30], zoom: 2 }),
 *     isDark: () => darkModeDetected,
 *     onStyleReady: () => addMarkers(),
 *     watchData: () => data,
 *     onDataChange: () => addMarkers(),
 *     onCleanup: () => clearMarkers()
 *   });
 *   const map = $derived(ml.map);
 * </script>
 * ```
 *
 * Contract:
 * - Every style CARTO serves is repainted from the design tokens
 *   (`applyBasemapPaint`) before `onStyleReady` runs, so the basemap is
 *   printed in the page's ground, hairlines and faint-ink labels in both
 *   themes.
 * - `onStyleReady` runs after the initial `load` event and again after every
 *   theme-driven `setStyle` finishes loading (sources/layers/markers are
 *   cleared by `setStyle`, so re-register everything there).
 * - `onDataChange` runs untracked whenever `watchData()`'s value changes, so
 *   theme-only changes (e.g. resolved colors read inside the callback) do NOT
 *   retrigger it — recoloring happens via the `onStyleReady` path instead.
 *   It runs at once, even while tiles are loading. A change made while a theme
 *   swap has left the map without a style waits for `onStyleReady`, which draws
 *   the latest data. It does not run for data `onStyleReady` has already drawn,
 *   so the first load draws once.
 */

import { untrack } from 'svelte';
import { browser } from '$app/env';
import type { Map as MapLibreMap, MapOptions } from 'maplibre-gl';
import {
	MAP_STYLES,
	hasWebGLSupport,
	loadMapLibre,
	waitForContainerLayout,
	type MapLibreModule
} from '#lib/utils/maplibre.ts';
import { applyBasemapPaint } from '#lib/utils/basemapTheme.ts';

export const MAP_STYLE_TIMEOUT_MS = 15000;

/** Nothing drawn yet: equal to no value `watchData` can return. */
const NOTHING = Symbol('nothing drawn');

/** Same value, or lists of the same values: `watchData` may build its list anew. */
function sameData(a: unknown, b: unknown): boolean {
	if (Object.is(a, b)) return true;
	return (
		Array.isArray(a) &&
		Array.isArray(b) &&
		a.length === b.length &&
		a.every((value, i) => Object.is(value, b[i]))
	);
}

/**
 * Give every attribution link the visually hidden ` (opens in new tab)` the rest
 * of the site's external links carry. The basemap credits are the one set of
 * new-tab links the markup does not author: MapLibre builds them from the
 * style's own attribution string, and builds them again on each style and
 * source change. Idempotent, so a link never collects a second copy.
 */
function labelAttributionLinks(container: HTMLElement): void {
	const links = container.querySelectorAll('.maplibregl-ctrl-attrib a[target="_blank"]');
	for (const link of links) {
		if (link.querySelector('.sr-only')) continue;
		const note = document.createElement('span');
		note.className = 'sr-only';
		note.textContent = ' (opens in new tab)';
		link.append(note);
	}
}

export interface UseMapLibreOptions {
	/** Returns the container element (may be undefined during initial render). */
	getContainer: () => HTMLElement | undefined;
	/**
	 * Map constructor options minus `container`/`style` (owned by the hook).
	 * Read once at init — not reactive.
	 */
	getMapOptions: () => Omit<MapOptions, 'container' | 'style'>;
	/** Reactive theme getter; drives the light/dark basemap style swap. */
	isDark: () => boolean;
	/**
	 * Zoom and full screen only, for a plate too small to carry all five buttons
	 * at the touch floor. Such a map keeps north up, having no compass to turn it
	 * back. Read once at init.
	 */
	compact?: boolean;
	/** Called once right after construction (extra controls, event handlers). */
	onInit?: (map: MapLibreMap, gl: MapLibreModule) => void;
	/**
	 * Called whenever a style is ready: after the initial `load` and after each
	 * theme-driven `setStyle`. Register sources/layers/markers here.
	 */
	onStyleReady: (map: MapLibreMap, gl: MapLibreModule) => void;
	/**
	 * Reactive dependency for data updates (e.g. `() => data`, or a list of
	 * several: `() => [data, mode]`).
	 */
	watchData?: () => unknown;
	/** Runs (untracked) when `watchData()` changes after the map has loaded. */
	onDataChange?: (map: MapLibreMap, gl: MapLibreModule) => void;
	/** Component-specific teardown run before `map.remove()`. */
	onCleanup?: () => void;
}

export interface UseMapLibreReturn {
	/** The MapLibre map instance (reactive). */
	readonly map: MapLibreMap | null;
	/** The loaded maplibre-gl module (reactive). */
	readonly maplibregl: MapLibreModule | null;
	/** True once the initial style has loaded (reactive). */
	readonly isMapLoaded: boolean;
	/**
	 * Initialization diagnostic, if any (reactive). Treat it as a boolean at the
	 * call site: the string is for the DEV console, never for the reader.
	 */
	readonly importError: string | null;
	retry: () => void;
}

export function useMapLibre(options: UseMapLibreOptions): UseMapLibreReturn {
	const {
		getContainer,
		getMapOptions,
		isDark,
		compact = false,
		onInit,
		onStyleReady,
		watchData,
		onDataChange,
		onCleanup
	} = options;

	let map = $state<MapLibreMap | null>(null);
	let maplibregl = $state<MapLibreModule | null>(null);
	let isMapLoaded = $state(false);
	let importError = $state<string | null>(null);
	let attempt = $state(0);
	// The style currently applied to the map; compared against isDark() to
	// decide when a setStyle is actually needed.
	let currentThemeIsDark: boolean | null = null;
	// The data now on the map, so that the data effect, which also runs when the
	// map finishes loading, does not redraw what `onStyleReady` just drew.
	let drawnData: unknown = NOTHING;
	const drawStyle = (m: MapLibreMap, gl: MapLibreModule) =>
		untrack(() => {
			drawnData = watchData?.();
			onStyleReady(m, gl);
		});

	// Initialization + cleanup. Deliberately tracks only the container — theme
	// and data are handled by the dedicated effects below, and everything else
	// is read untracked so prop changes don't tear the map down.
	$effect(() => {
		const container = getContainer();
		void attempt;
		if (!browser || !container) return;

		let cancelled = false;
		let styleTimer: ReturnType<typeof setTimeout> | undefined;
		const failStyle = (message: string) => {
			if (cancelled || isMapLoaded) return;
			clearTimeout(styleTimer);
			importError = message;
		};
		importError = null;

		(async () => {
			try {
				// `importError` is a diagnostic, not interface copy: the component
				// renders the honest state (`.state-note`) and the raw reason stays
				// in the DEV console, where the person who can act on it will look.
				if (!hasWebGLSupport()) {
					importError = 'WebGL 2 is unavailable in this browser.';
					if (import.meta.env.DEV)
						console.error('Map unavailable: WebGL 2 is not supported in this browser.');
					return;
				}

				const ready = await waitForContainerLayout(container);
				if (cancelled) return;
				if (!ready) {
					importError = 'Map container has no dimensions.';
					if (import.meta.env.DEV)
						console.error('Map unavailable: the container never took layout dimensions.');
					return;
				}

				const gl = await loadMapLibre();
				if (cancelled || !container.isConnected) return;
				maplibregl = gl;

				const initialDarkMode = untrack(isDark);
				currentThemeIsDark = initialDarkMode;

				const mapInstance = new gl.Map({
					container,
					style: initialDarkMode ? MAP_STYLES.dark : MAP_STYLES.light,
					// Ctrl/Cmd + scroll (or two-finger gesture) required to zoom, so the
					// map doesn't steal scroll on long visualisation pages.
					cooperativeGestures: true,
					...untrack(getMapOptions)
				});
				map = mapInstance;
				styleTimer = setTimeout(
					() => failStyle('The map style did not load in time.'),
					MAP_STYLE_TIMEOUT_MS
				);

				mapInstance.addControl(new gl.NavigationControl({ showCompass: !compact }), 'top-right');
				if (compact) {
					mapInstance.dragRotate.disable();
					mapInstance.touchZoomRotate.disableRotation();
					mapInstance.keyboard.disableRotation();
				} else {
					// Default to the mercator (flat) projection; the GlobeControl button
					// lets visitors switch to globe if they want.
					mapInstance.addControl(new gl.GlobeControl(), 'top-right');
				}
				mapInstance.addControl(new gl.FullscreenControl(), 'top-right');

				untrack(() => onInit?.(mapInstance, gl));

				// Registered once the attribution control exists (the constructor or
				// `onInit` adds it), so its own handlers have already run each time.
				const labelCredits = () => labelAttributionLinks(container);
				mapInstance.on('styledata', labelCredits);
				mapInstance.on('sourcedata', labelCredits);

				mapInstance.on('load', () => {
					if (cancelled) return;
					clearTimeout(styleTimer);
					importError = null;
					isMapLoaded = true;
					applyBasemapPaint(mapInstance);
					drawStyle(mapInstance, gl);
				});

				mapInstance.on('error', (e) => {
					// A missing initial style prevents every layer from loading. Tile errors
					// after a style exists are recoverable and must not hide a usable map.
					if (!mapInstance.getStyle()) failStyle('The map style could not be loaded.');
					if (import.meta.env.DEV) console.error('MapLibre error:', e.error);
				});
			} catch (error) {
				if (cancelled) return;
				if (import.meta.env.DEV) console.error('Error initializing map:', error);
				importError = error instanceof Error ? error.message : 'Unknown error loading map';
			}
		})();

		return () => {
			cancelled = true;
			clearTimeout(styleTimer);
			isMapLoaded = false;
			currentThemeIsDark = null;
			drawnData = NOTHING;
			onCleanup?.();
			if (map) {
				map.remove();
				map = null;
			}
			maplibregl = null;
		};
	});

	// Theme effect: swap the basemap style, then re-register layers/markers
	// once the new style is in (setStyle clears them).
	$effect(() => {
		const dark = isDark();
		const m = map;
		const gl = maplibregl;
		if (!m || !gl || !isMapLoaded || dark === currentThemeIsDark) return;
		currentThemeIsDark = dark;
		m.setStyle(dark ? MAP_STYLES.dark : MAP_STYLES.light);
		const ready = () => {
			applyBasemapPaint(m);
			drawStyle(m, gl);
		};
		m.once('style.load', ready);
		return () => {
			m.off('style.load', ready);
		};
	});

	// Data effect: tracks only watchData()'s value; the callback runs untracked
	// so colors/theme reads inside it don't create extra dependencies.
	//
	// It must not wait for `isStyleLoaded()` or `idle`: both also wait for every
	// tile in view, so on a slow connection the previous selection stayed on the
	// map, or nothing did, while the table beside it showed the new one. Sources,
	// layers and markers need only the style itself. `getStyle()` is undefined
	// when a theme swap has yet to bring one; `ready` above then draws the
	// latest data.
	$effect(() => {
		const data = watchData?.();
		const m = map;
		const gl = maplibregl;
		if (!m || !gl || !isMapLoaded || sameData(data, drawnData)) return;
		if (!m.getStyle()) return;
		untrack(() => {
			drawnData = data;
			onDataChange?.(m, gl);
		});
	});

	return {
		retry: () => {
			attempt += 1;
		},
		get map() {
			return map;
		},
		get maplibregl() {
			return maplibregl;
		},
		get isMapLoaded() {
			return isMapLoaded;
		},
		get importError() {
			return importError;
		}
	};
}
