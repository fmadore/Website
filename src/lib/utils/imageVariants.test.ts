import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
	buildSrcset,
	cropKeeps,
	imageDimensions,
	isTransparent,
	plateSetWhole,
	resolveImagePath,
	VARIANT_WIDTHS
} from './imageVariants';

// [intrinsic width, height]; the derivatives are the ladder widths narrower.
const manifest = {
	'activities/talk.webp': [1280, 720],
	'foo.jpg': [640, 480],
	'small.png': [150, 150],
	'communications/logo.svg': [303, 176, 'transparent']
} as const;

describe('imageDimensions', () => {
	it('reads the intrinsic size from the manifest, base path or not', () => {
		expect(imageDimensions('/images/activities/talk.webp', manifest)).toEqual({
			width: 1280,
			height: 720
		});
		expect(imageDimensions('./images/foo.jpg', manifest)).toEqual({ width: 640, height: 480 });
	});

	it('sizes a vector source from its declared size, so it reserves a box too', () => {
		expect(imageDimensions('/images/communications/logo.svg', manifest)).toEqual({
			width: 303,
			height: 176
		});
	});

	it('is undefined for unknown and external paths', () => {
		expect(imageDimensions('/images/unknown.webp', manifest)).toBeUndefined();
		expect(imageDimensions('https://example.com/images/foo.jpg', manifest)).toBeUndefined();
		expect(imageDimensions('/images/logo.svg', manifest)).toBeUndefined();
	});
});

describe('cropKeeps', () => {
	it('keeps an image already cut to the plate', () => {
		expect(cropKeeps({ width: 600, height: 400 }, '3 / 2')).toBe(1);
	});

	it('measures the loss on whichever side is cut', () => {
		// A 2:1 banner in a square loses its sides, a 1:2 poster its top and bottom.
		expect(cropKeeps({ width: 800, height: 400 }, '1 / 1')).toBe(0.5);
		expect(cropKeeps({ width: 400, height: 800 }, '1 / 1')).toBe(0.5);
	});

	it('reads the portrait cover the shelf defaults to', () => {
		expect(cropKeeps({ width: 104, height: 148 }, '104 / 148')).toBeCloseTo(1);
		expect(cropKeeps({ width: 300, height: 300 }, '104 / 148')).toBeCloseTo(104 / 148);
	});
});

describe('isTransparent', () => {
	it('names the images saved without a ground', () => {
		expect(isTransparent('/images/communications/logo.svg', manifest)).toBe(true);
		expect(isTransparent('/images/foo.jpg', manifest)).toBe(false);
		expect(isTransparent('https://example.org/images/communications/logo.svg', manifest)).toBe(
			false
		);
		expect(isTransparent(undefined, manifest)).toBe(false);
	});
});

describe('plateSetWhole', () => {
	it('cuts a photograph and sets a title card whole', () => {
		expect(plateSetWhole('/images/foo.jpg', '3 / 2', manifest)).toBe(false);
		expect(plateSetWhole('./images/activities/talk.webp', '3 / 2', manifest)).toBe(true);
	});

	it('sets a square logo whole on a book-shaped plate', () => {
		expect(plateSetWhole('/images/small.png', '104 / 148', manifest)).toBe(true);
		expect(plateSetWhole('/images/small.png', '1 / 1', manifest)).toBe(false);
	});

	it('sets an image without a ground whole, even one of the shape of its plate', () => {
		expect(plateSetWhole('/images/communications/logo.svg', '303 / 176', manifest)).toBe(true);
	});

	it('leaves an image it cannot measure, or none, to the cut', () => {
		expect(plateSetWhole('/images/unlisted.webp', '1 / 1', manifest)).toBe(false);
		expect(plateSetWhole(undefined, '1 / 1', manifest)).toBe(false);
	});
});

describe('buildSrcset', () => {
	it('uses generated derivatives and the original at its intrinsic width', () => {
		expect(buildSrcset('/images/activities/talk.webp', manifest)).toBe(
			'/images/_r/activities/talk-160.webp 160w, /images/_r/activities/talk-240.webp 240w, /images/_r/activities/talk-400.webp 400w, /images/_r/activities/talk-800.webp 800w, /images/activities/talk.webp 1280w'
		);
	});

	it('preserves a base-path prefix', () => {
		expect(buildSrcset('/site/images/foo.jpg', manifest)).toBe(
			'/site/images/_r/foo-160.webp 160w, /site/images/_r/foo-240.webp 240w, /site/images/_r/foo-400.webp 400w, /site/images/foo.jpg 640w'
		);
	});

	it('returns undefined when downscaling would add no useful candidate', () => {
		expect(buildSrcset('/images/small.png', manifest)).toBeUndefined();
	});

	it('returns undefined for unknown, external, vector, and non-image paths', () => {
		expect(buildSrcset('/images/unknown.webp', manifest)).toBeUndefined();
		expect(buildSrcset('https://example.com/images/foo.webp', manifest)).toBeUndefined();
		expect(buildSrcset('/images/logo.svg', manifest)).toBeUndefined();
		expect(buildSrcset('/files/paper.pdf', manifest)).toBeUndefined();
	});

	it('builds no srcset for a vector, which scales itself', () => {
		expect(buildSrcset('/images/communications/logo.svg', manifest)).toBeUndefined();
	});

	it('never derives variants of a generated variant', () => {
		expect(buildSrcset('/images/_r/foo-400.webp', manifest)).toBeUndefined();
	});
});

describe('resolveImagePath', () => {
	it('prefixes the base path', () => {
		expect(resolveImagePath('images/activities/talk.webp', '/site')).toBe(
			'/site/images/activities/talk.webp'
		);
	});

	it('handles an empty base and a leading slash on either side', () => {
		expect(resolveImagePath('images/activities/talk.webp', '')).toBe(
			'/images/activities/talk.webp'
		);
		expect(resolveImagePath('/images/activities/talk.webp', '')).toBe(
			'/images/activities/talk.webp'
		);
	});

	it('passes external URLs through untouched', () => {
		expect(resolveImagePath('https://example.com/images/foo.webp', '/site')).toBe(
			'https://example.com/images/foo.webp'
		);
	});

	it('returns undefined for empty and nullish input', () => {
		expect(resolveImagePath('', '')).toBeUndefined();
		expect(resolveImagePath(null, '')).toBeUndefined();
		expect(resolveImagePath(undefined, '')).toBeUndefined();
	});
});

describe('VARIANT_WIDTHS', () => {
	it('matches the ladder the generator writes files for', () => {
		// The generator is a top-level-await script that walks static/images and
		// writes derivatives, so it cannot be imported; its ladder is read as
		// source text instead. A drift between the two silently points srcset
		// candidates at files that were never generated.
		const generator = readFileSync(
			fileURLToPath(
				new URL('../../../scripts/generate/generate-image-variants.mjs', import.meta.url)
			),
			'utf8'
		);
		const declared = generator.match(/export const VARIANT_WIDTHS = \[([^\]]*)\]/);
		expect(declared).not.toBeNull();
		const widths = (declared?.[1] ?? '').split(',').map((part) => Number(part.trim()));
		expect(widths).toEqual([...VARIANT_WIDTHS]);
	});

	it('is sorted ascending and free of duplicates', () => {
		expect([...VARIANT_WIDTHS]).toEqual([...new Set(VARIANT_WIDTHS)].sort((a, b) => a - b));
	});
});
