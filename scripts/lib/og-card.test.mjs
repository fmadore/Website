import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildCardSvg } from './og-card.mjs';
import { balance, loadFace, measure, outline, wrap } from './outline-text.mjs';

const FONTS = fileURLToPath(new URL('../../static/fonts/web/', import.meta.url));
const mono = loadFace(FONTS, 'spline-sans-mono-normal', { wght: 600 });
const serif = loadFace(FONTS, 'newsreader-italic', { wght: 420, opsz: 36 });

describe('loadFace', () => {
	it('throws when the face is missing', () => {
		const empty = mkdtempSync(join(tmpdir(), 'og-fonts-'));
		try {
			expect(() => loadFace(empty, 'archivo-normal', { wght: 800 })).toThrow(/archivo-normal/);
		} finally {
			rmSync(empty, { recursive: true });
		}
	});
});

describe('outline and measure', () => {
	it('throws on a character no cut of the face holds', () => {
		expect(() => outline(serif, 'الحج', { x: 0, y: 0, size: 20 })).toThrow(/U\+0627/);
	});

	it('takes a character from the latin-ext cut when the latin one lacks it', () => {
		expect(measure(serif, 'ā', 20)).toBeGreaterThan(0);
	});

	it('gives every character of the mono one width, tracking between letters only', () => {
		const one = measure(mono, 'i', 100);
		expect(measure(mono, 'WWW', 100)).toBeCloseTo(3 * one);
		expect(measure(mono, 'WWW', 100, 0.1)).toBeCloseTo(3 * one + 20);
	});
});

describe('wrap', () => {
	const options = { size: 100, width: measure(mono, '0123456789', 100) };

	it('breaks between words and keeps every word', () => {
		expect(wrap(mono, 'one two three four', options)).toEqual(['one two', 'three four']);
	});

	it('ends a cut text on an ellipsis that still fits', () => {
		const lines = wrap(mono, 'one two three four five', { ...options, maxLines: 2 });
		expect(lines).toEqual(['one two', 'three…']);
	});

	it('keeps French punctuation with the word before it', () => {
		expect(wrap(mono, 'diversité : une', options)).toBeNull();
		expect(wrap(mono, 'une autre : deux', options)).toEqual(['une', 'autre\u00a0:', 'deux']);
	});

	it('refuses a word wider than the line', () => {
		expect(wrap(mono, 'anticonstitutionnellement', options)).toBeNull();
	});
});

describe('balance', () => {
	it('evens out the lines without adding one', () => {
		const options = { size: 100, width: measure(mono, 'aa bb cc dd', 100) };
		expect(wrap(mono, 'aa bb cc dd ee', options)).toEqual(['aa bb cc dd', 'ee']);
		expect(balance(mono, 'aa bb cc dd ee', options)).toEqual(['aa bb cc', 'dd ee']);
	});
});

describe('buildCardSvg', () => {
	const card = {
		eyebrow: 'Journal article',
		date: '2026',
		title: 'Slides',
		subtitle: 'Africa Today',
		author: 'A Name',
		host: 'example.org'
	};

	it('draws text as outlines, never as text a font has to be found for', () => {
		const svg = buildCardSvg(card);
		expect(svg).not.toMatch(/<text|font-family/);
		expect(svg).toBe(buildCardSvg(card));
	});

	it('changes with everything the card says, so its hash does', () => {
		const svg = buildCardSvg(card);
		for (const change of [
			{ title: 'Slide' },
			{ eyebrow: 'Book' },
			{ date: '2027' },
			{ subtitle: undefined },
			{ years: { 2025: 1, 2026: 2 } }
		]) {
			expect(buildCardSvg({ ...card, ...change })).not.toBe(svg);
		}
	});

	it('cuts a title too long for the smallest size instead of overrunning', () => {
		const long = 'Religious activism on university campuses '.repeat(12);
		expect(() => buildCardSvg({ ...card, title: long })).not.toThrow();
		expect(buildCardSvg({ ...card, title: long })).toBe(
			buildCardSvg({ ...card, title: `${long} and more` })
		);
	});

	it('refuses a title it cannot break', () => {
		expect(() => buildCardSvg({ ...card, title: 'x'.repeat(200) })).toThrow(/too long/);
	});
});
