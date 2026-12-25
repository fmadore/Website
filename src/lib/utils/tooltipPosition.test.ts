import { afterEach, describe, expect, it, vi } from 'vitest';
import { positionTooltip, tooltipViewport, TOOLTIP_EDGE_PADDING } from './tooltipPosition';

const bounds = { left: 0, top: 0, width: 400, height: 300 };
const size = { width: 200, height: 80 };

describe('positionTooltip', () => {
	it('stands above its mark, centred on it', () => {
		expect(positionTooltip({ x: 200, y: 200 }, size, bounds, 'above')).toEqual({ x: 100, y: 106 });
	});

	it('drops below a mark with no room above it', () => {
		expect(positionTooltip({ x: 200, y: 40 }, size, bounds, 'above').y).toBe(54);
	});

	it('stands beside its mark, and changes side at the right edge', () => {
		expect(positionTooltip({ x: 50, y: 50 }, size, bounds)).toEqual({ x: 64, y: 64 });
		expect(positionTooltip({ x: 350, y: 50 }, size, bounds).x).toBe(136);
	});

	it('never leaves the window, wherever the mark is', () => {
		for (const x of [-500, 0, 200, 400, 900]) {
			for (const y of [-500, 0, 150, 300, 900]) {
				for (const placement of ['above', 'beside'] as const) {
					const at = positionTooltip({ x, y }, size, bounds, placement);
					expect(at.x).toBeGreaterThanOrEqual(TOOLTIP_EDGE_PADDING);
					expect(at.y).toBeGreaterThanOrEqual(TOOLTIP_EDGE_PADDING);
					expect(at.x + size.width).toBeLessThanOrEqual(400 - TOOLTIP_EDGE_PADDING);
					expect(at.y + size.height).toBeLessThanOrEqual(300 - TOOLTIP_EDGE_PADDING);
				}
			}
		}
	});
});

describe('tooltipViewport', () => {
	afterEach(() => vi.unstubAllGlobals());

	function windowOf(viewport: object | undefined, masthead: number) {
		vi.stubGlobal('window', { visualViewport: viewport, innerHeight: 800 });
		vi.stubGlobal('document', {
			fullscreenElement: null,
			documentElement: { clientWidth: 1000 },
			querySelector: () => ({ getBoundingClientRect: () => ({ bottom: masthead }) })
		});
	}

	it('starts under the masthead while it is on screen', () => {
		windowOf(undefined, 76);
		expect(tooltipViewport()).toEqual({ left: 0, top: 76, width: 1000, height: 724 });
		windowOf(undefined, -4);
		expect(tooltipViewport()).toEqual({ left: 0, top: 0, width: 1000, height: 800 });
	});

	it('follows the part of the page a pinch zoom shows', () => {
		const zoomed = { offsetLeft: 100, offsetTop: 200, width: 500, height: 400 };
		windowOf(zoomed, 76);
		expect(tooltipViewport()).toEqual({ left: 100, top: 200, width: 500, height: 400 });
		windowOf({ ...zoomed, offsetTop: 50 }, 76);
		expect(tooltipViewport()).toEqual({ left: 100, top: 76, width: 500, height: 374 });
	});
});
