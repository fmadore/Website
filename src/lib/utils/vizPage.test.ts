import { describe, expect, it } from 'vitest';
import type { NetworkData } from './networkAggregation.ts';
import {
	arcHeight,
	cellInk,
	countOf,
	indexLinks,
	languageShares,
	locationsCount,
	networkRoster,
	numberSections,
	totalsByYear,
	typeColors,
	typeLabeller,
	yearsCovered,
	yearTableRows
} from './vizPage.ts';

describe('countOf', () => {
	it('agrees the noun with the number and prints nothing for nothing', () => {
		expect(countOf(1, 'talk')).toBe('1 talk');
		expect(countOf(2, 'talk')).toBe('2 talks');
		expect(countOf(9, 'country', 'countries')).toBe('9 countries');
		expect(countOf(0, 'talk')).toBe('');
	});

	it('groups thousands', () => {
		expect(countOf(2112, 'page')).toBe('2,112 pages');
	});
});

describe('typeLabeller', () => {
	it('uses the label given, and capitalises a type without one', () => {
		const label = typeLabeller({ 'blog-post': 'Blog posts' });
		expect(label('blog-post')).toBe('Blog posts');
		expect(label('poster')).toBe('Poster');
	});
});

describe('typeColors', () => {
	it('gives the palette to the largest types, ties by key', () => {
		const items = (n: number) => Array.from({ length: n });
		expect(typeColors({ b: items(2), a: items(2), c: items(5) }, (type) => type)).toEqual({
			c: 'var(--sys-viz-1)',
			a: 'var(--sys-viz-2)',
			b: 'var(--sys-viz-3)'
		});
	});

	it('stops at the end of the palette', () => {
		const byType = Object.fromEntries([...'abcdefghi'].map((type) => [type, [type]]));
		expect(Object.keys(typeColors(byType, (type) => type))).toEqual([...'abcdefg']);
	});
});

describe('languageShares', () => {
	it('counts a bilingual record in each language, however it is written', () => {
		const shares = languageShares([
			{ language: 'French' },
			{ language: 'English, French' },
			{ language: ['English', 'French'] },
			{}
		]);
		expect(shares).toEqual([
			{ language: 'French', count: 3, pct: 60 },
			{ language: 'English', count: 2, pct: 40 }
		]);
	});

	it('is empty for a record with no language', () => {
		expect(languageShares([{}])).toEqual([]);
	});
});

describe('yearsCovered', () => {
	it('spans the first year to the last, both counted', () => {
		expect(yearsCovered([{ year: 2020 }, { year: 2024 }, { year: 2020 }])).toEqual({
			first: 2020,
			last: 2024,
			span: 5,
			years: [2024, 2020]
		});
	});
});

describe('totalsByYear', () => {
	it('adds up the figure and skips the records without one', () => {
		const records = [
			{ year: 2020, pages: 10 },
			{ year: 2020, pages: 5 },
			{ year: 2021, pages: undefined }
		];
		expect([...totalsByYear(records, ({ pages }) => pages)]).toEqual([[2020, 15]]);
	});
});

describe('yearTableRows', () => {
	it('marks the years after the build year', () => {
		const rows = yearTableRows(
			[
				{ year: 2026, Book: 1 },
				{ year: 2027, Book: 2 }
			],
			['Book'],
			2026
		);
		expect(rows.map(({ label }) => label).sort()).toEqual(['2026', '2027 (forthcoming)']);
	});
});

describe('indexLinks', () => {
	const links = indexLinks('/publications', [
		{ key: '2010–14', start: 2010, end: 2014 }
	] as Parameters<typeof indexLinks>[1]);

	it('filters the index to a tag, a project, or either within years', () => {
		expect(links.tag('Côte d’Ivoire & co')).toBe(
			`/publications?${new URLSearchParams({ tag: 'Côte d’Ivoire & co' })}`
		);
		expect(links.tagPeriod('Islam', '2010–14')).toBe(
			'/publications?tag=Islam&year_min=2010&year_max=2014'
		);
		expect(links.project('Youth')).toBe('/publications?project=Youth');
		expect(links.projectYear('Youth', 2019)).toBe(
			'/publications?project=Youth&year_min=2019&year_max=2019'
		);
	});

	it('falls back to the tag alone for a period it does not know', () => {
		expect(links.tagPeriod('Islam', '1999')).toBe('/publications?tag=Islam');
	});
});

describe('networkRoster', () => {
	it('leaves out the centre and the layers with no edge', () => {
		const network = {
			nodes: [
				{ id: 'Me', kind: 'center' },
				{ id: 'A', kind: 'collaborator' },
				{ id: 'B', kind: 'collaborator' }
			],
			edges: [{ source: 'A', target: 'B', kind: 'peer' }]
		} as unknown as NetworkData;
		expect(
			networkRoster(network, [
				{ kind: 'peer', label: 'Co-author' },
				{ kind: 'contributor', label: 'Contributor' }
			])
		).toEqual({
			people: ['A', 'B'],
			layers: [{ kind: 'peer', label: 'Co-author', count: 1 }]
		});
	});
});

describe('arcHeight', () => {
	it('grows with the rows drawn, up to a cap', () => {
		expect(arcHeight(20, 8)).toBe('452px');
		expect(arcHeight(20, 90)).toBe('740px');
		expect(arcHeight(90, 90)).toBe('1050px');
	});
});

describe('locationsCount', () => {
	const view = (dataset: 'locations' | 'collaborators', affiliationStatus = 'idle') => ({
		dataset,
		affiliationStatus,
		collaborators: { mappedPeople: 12 }
	});
	const places = [{ count: 3 }, { count: 2 }];

	it('counts the places, or the collaborators once they have loaded', () => {
		expect(locationsCount(view('locations'), places, 'talk')).toBe('2 countries, 5 talks');
		expect(locationsCount(view('locations'), [], 'talk')).toBe('');
		expect(locationsCount(view('collaborators', 'loading'), places, 'talk')).toBe('');
		expect(locationsCount(view('collaborators', 'ready'), places, 'talk')).toBe('12 collaborators');
	});
});

describe('numberSections', () => {
	it('numbers the sections in the order they are written', () => {
		const sections = numberSections({
			years: { id: 'years', title: 'Years', count: '' },
			tags: { id: 'tags', title: 'Tags', count: '3 tags' }
		});
		expect(sections.years.no).toBe('§ 1');
		expect(sections.tags).toEqual({ id: 'tags', no: '§ 2', title: 'Tags', count: '3 tags' });
	});
});

describe('cellInk', () => {
	it('runs from a pale wash to the contrast ceiling', () => {
		expect(cellInk(0, 10)).toBe(0);
		expect(cellInk(1, 30)).toBe(9);
		expect(cellInk(30, 30)).toBe(38);
		expect(cellInk(0, 0)).toBe(0);
	});
});
