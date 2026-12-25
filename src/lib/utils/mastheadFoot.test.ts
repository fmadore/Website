import { afterEach, describe, expect, it, vi } from 'vitest';
import { mastheadFoot } from './mastheadFoot';

function page(bottom: number | null, fullscreen = false) {
	vi.stubGlobal('document', {
		fullscreenElement: fullscreen ? {} : null,
		querySelector: () => (bottom === null ? null : { getBoundingClientRect: () => ({ bottom }) })
	});
}

afterEach(() => vi.unstubAllGlobals());

describe('mastheadFoot', () => {
	it('is the bottom edge of the masthead on screen', () => {
		page(76);
		expect(mastheadFoot()).toBe(76);
	});

	it('is the top of the window once the masthead has scrolled away', () => {
		page(-4);
		expect(mastheadFoot()).toBe(0);
	});

	it('is the top of the window in full screen, and on a page without a masthead', () => {
		page(76, true);
		expect(mastheadFoot()).toBe(0);
		page(null);
		expect(mastheadFoot()).toBe(0);
	});
});
