import { describe, expect, it } from 'vitest';
import type { LocationDatum } from '#lib/data/geo.ts';
import {
	collaboratorPopupContent,
	locationCoordinates,
	locationItemHref,
	countryPopupContent
} from './locationMapContent';

const location: LocationDatum = {
	id: 'example-university',
	label: 'Example University',
	country: 'Canada',
	coordinates: { lat: 46.78, lng: -71.28 },
	count: 1,
	items: [],
	collaborators: [
		{
			id: 'a-collaborator',
			name: 'A. Collaborator',
			confidence: 'uncertain',
			items: [{ id: 'a-work', title: 'A shared work', href: '/publications/a-work' }]
		}
	]
};

describe('locationCoordinates', () => {
	it('uses institution coordinates without moving them to a country centre', () => {
		expect(locationCoordinates(location, true)).toEqual({ lat: 46.78, lng: -71.28 });
	});

	it('requires explicit coordinates for institutions while preserving country maps', () => {
		const noCoordinates = { ...location, coordinates: undefined };
		expect(locationCoordinates(noCoordinates, true)).toBeUndefined();
		expect(locationCoordinates(noCoordinates)).toBeUndefined();
		expect(locationCoordinates({ country: 'Canada', count: 1, items: [] })?.lat).toBe(45.4215);
	});

	it.each([
		{ lat: Number.NaN, lng: 0 },
		{ lat: 0, lng: Number.POSITIVE_INFINITY },
		{ lat: 91, lng: 0 },
		{ lat: 0, lng: -181 }
	])('omits invalid coordinates without substituting a country centre: %j', (coordinates) => {
		expect(locationCoordinates({ ...location, coordinates }, true)).toBeUndefined();
	});
});

describe('collaboratorPopupContent', () => {
	it('lists names, linked works and an explicit uncertainty label', () => {
		const content = collaboratorPopupContent(location, '/site', '/publications');
		expect(content).toContain('Example University');
		expect(content).toContain('1 collaborator');
		expect(content).toContain('A. Collaborator');
		expect(content).toContain('Uncertain affiliation');
		expect(content).toContain('href="/site/publications/a-work"');
	});

	it('names no affiliation source and flags only uncertain affiliations', () => {
		const verified = collaboratorPopupContent(
			{
				...location,
				collaborators: [{ ...location.collaborators![0]!, confidence: 'verified' }]
			},
			'',
			'/publications'
		);
		expect(verified).not.toContain('Verified affiliation');
		expect(verified).not.toContain('Uncertain affiliation');
		expect(verified).not.toContain('target="_blank"');
	});

	it('escapes registry text and rejects executable item URLs', () => {
		const content = collaboratorPopupContent(
			{
				...location,
				label: '<script>alert(1)</script>',
				collaborators: [
					{
						id: 'person',
						name: 'A & B',
						confidence: 'verified',
						items: [{ id: 'safe', title: '<img src=x>', href: 'javascript:alert(1)' }]
					}
				]
			},
			'',
			'/communications'
		);
		expect(content).not.toContain('<script>');
		expect(content).not.toContain('<img');
		expect(content).not.toContain('javascript:');
		expect(content).toContain('&lt;script&gt;');
		expect(content).toContain('A &amp; B');
		expect(content).toContain('href="/communications/safe"');
	});
});

describe('countryPopupContent', () => {
	const talks = (count: number, subtitle: string) =>
		Array.from({ length: count }, (_, i) => ({
			id: `${subtitle}-${i}`,
			title: `Talk ${i}`,
			subtitle
		}));
	const popup = (items: LocationDatum['items']) =>
		countryPopupContent(
			{ country: 'Germany', count: items.length, items },
			'N talks',
			'',
			'/talks'
		);

	it('links every record, folding a long group behind its own count', () => {
		const items = [...talks(1, 'ZMO'), ...talks(8, 'A & B')];
		const content = popup(items);
		for (const { id } of items) {
			expect(content).toContain(`href="/talks/${encodeURIComponent(id)}"`);
		}
		expect(content).toContain('<summary>+5 more</summary>');
		expect(content.indexOf('A &amp; B')).toBeLessThan(content.indexOf('ZMO'));
	});

	it('folds nothing in a short list', () => {
		const content = popup(talks(6, 'ZMO'));
		expect(content).not.toContain('<details');
		expect(content.match(/class="item-link"/g)).toHaveLength(6);
	});

	it('escapes a title and prints a long one whole', () => {
		const long = 'a '.repeat(60).trim();
		for (const items of [
			[{ id: 'x', title: `<b>${long}` }],
			[{ id: 'x', title: `<b>${long}` }, ...talks(8, 'ZMO')]
		]) {
			const content = popup(items);
			expect(content).not.toContain('<b>');
			expect(content).toContain(`&lt;b&gt;${long}<`);
		}
	});

	it('typesets the titles, venues and names it prints', () => {
		const content = popup([
			{ id: 'x', title: "L'islam au Bénin : un état", subtitle: "Cahiers d'études" }
		]);
		expect(content).toContain('L’islam au Bénin\u00a0: un état');
		expect(content).toContain('Cahiers d’études');
	});
});

describe('locationItemHref', () => {
	it.each(['//example.org', '/\\example.org', 'https://example.org'])(
		'rejects a nonlocal route: %s',
		(href) => {
			expect(locationItemHref({ id: 'safe', title: 'Work', href }, '/site', '/publications')).toBe(
				'/site/publications/safe'
			);
		}
	);
});
