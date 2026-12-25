import { describe, expect, it } from 'vitest';
import { element } from '#lib/test-support/dom-stub.ts';
import { extractRichText, trimFragments } from './pdfRichText';

const REVIEW = 'https://doi.org/10.21428/3e88f64f.c2ecf4a5';
const newTab = element('span', { class: 'sr-only' }, ' (opens in new tab)');

describe('a link in the exported CV', () => {
	it('keeps the italics of a title inside it, every part of it linked', () => {
		const link = element(
			'a',
			{ href: REVIEW },
			'\n\tRobert Launay, “Review”, ',
			element('em', {}, 'Reviews in Digital Humanities'),
			' 4, no. 4 (2023)\n',
			newTab
		);
		expect(extractRichText(link)).toEqual([
			{ text: 'Robert Launay, “Review”, ', style: 'normal', href: REVIEW },
			{ text: 'Reviews in Digital Humanities', style: 'italic', href: REVIEW },
			{ text: ' 4, no. 4 (2023)', style: 'normal', href: REVIEW }
		]);
	});

	it('lays its own weight over what is inside: a bold title, its italics bold too', () => {
		const link = element(
			'a',
			{ class: 'cv-title', href: 'https://example.org/grant' },
			'A grant on ',
			element('em', {}, 'Fraternité Matin')
		);
		expect(extractRichText(link).map(({ text, style }) => [text, style])).toEqual([
			['A grant on ', 'bold'],
			['Fraternité Matin', 'bolditalic']
		]);
	});

	it('is plain text when it only leads elsewhere on the site', () => {
		const link = element('a', { href: '/publications/x' }, 'A chapter');
		expect(extractRichText(link)).toEqual([{ text: 'A chapter', style: 'normal' }]);
	});

	it('goes to its own address, not to a DOI named in its text', () => {
		const link = element('a', { href: 'https://example.org/' }, 'DOI: 10.1234/other');
		expect(extractRichText(link)).toEqual([
			{ text: 'DOI: 10.1234/other', style: 'normal', href: 'https://example.org/' }
		]);
	});

	it('prints a DOI badge as the identifier, and a bare "Listen" in brackets', () => {
		const badge = element(
			'a',
			{ class: 'doi-link', href: 'https://doi.org/10.1234/abc' },
			element('svg', { 'aria-hidden': 'true' }),
			element('span', {}, 'doi:10.1234/abc'),
			newTab
		);
		expect(extractRichText(badge)).toEqual([
			{ text: 'DOI: 10.1234/abc', style: 'normal', href: 'https://doi.org/10.1234/abc' }
		]);
		const listen = element('a', { href: 'https://example.org/ep' }, 'Listen', newTab);
		expect(extractRichText(listen)).toEqual([
			{ text: '[Listen]', style: 'normal', href: 'https://example.org/ep' }
		]);
	});
});

it('leaves one space where two neighbouring text nodes each carry one', () => {
	const entry = element('div', {}, ' (eds.), ', element('em', {}, ' Title '), ' 2024 ');
	expect(trimFragments(extractRichText(entry)).map((f) => f.text)).toEqual([
		'(eds.), ',
		'Title ',
		'2024'
	]);
});
