import { describe, it, expect } from 'vitest';
import {
	NO_MATCH_HINT,
	SEARCH_FIELDS,
	SEARCH_DEFAULT_LIMIT,
	RecordNotFoundError,
	findRecord,
	normalise,
	resolveProjectName,
	search,
	summariseStructured,
	venueOfItem
} from './apiSearch';
import type { ApiItem as Item } from '#lib/apiContract.ts';
import { allPublications } from '#lib/data/publications/index.ts';
import { allCommunications } from '#lib/data/communications/index.ts';
import { allResearchProjects } from '#lib/data/research/index.ts';
import { splitNames } from '#lib/utils/nameUtils.ts';

const items: Item[] = [
	{
		id: 'campus-book',
		title: 'Religious Activism on Campuses in Togo and Benin',
		abstract: 'Christian and Muslim student associations on campus.',
		type: 'book',
		year: 2025,
		country: ['Togo', 'Benin'],
		tags: ['Student Activism', 'Islam']
	},
	{
		id: 'cote-divoire-article',
		title: "Islam et politique en Côte d'Ivoire",
		abstract: 'Muslim activism in Abidjan.',
		type: 'article',
		year: 2018,
		country: ["Côte d'Ivoire"],
		tags: ['Islam']
	},
	{
		id: 'minorities-chapter',
		title: 'Muslim Minorities in Benin',
		abstract: 'A study of campus life is not the subject here.',
		type: 'chapter',
		year: 2020,
		country: ['Benin'],
		tags: ['Islam']
	}
];

const fields = ['title', 'abstract', 'tags', 'country'] as const;
const run = (options: Partial<Parameters<typeof search>[1]> = {}) =>
	search(items, { fields, weighted: ['title'], ...options });

describe('normalise', () => {
	it('strips diacritics and lowercases', () => {
		expect(normalise("Côte d'Ivoire")).toBe("cote d'ivoire");
		expect(normalise('Laïcité')).toBe('laicite');
	});
});

describe('search', () => {
	it('returns everything when no query or filter is given', () => {
		const { hits, total } = run();
		expect(total).toBe(3);
		expect(hits).toHaveLength(3);
	});

	it('preserves dataset order for unranked results', () => {
		expect(run().hits.map((item) => item.id)).toEqual([
			'campus-book',
			'cote-divoire-article',
			'minorities-chapter'
		]);
	});

	it('requires every query term to appear', () => {
		expect(run({ query: 'campus togo' }).hits.map((i) => i.id)).toEqual(['campus-book']);
		expect(run({ query: 'campus nairobi' }).hits).toEqual([]);
	});

	it('matches accent-insensitively — the corpus is francophone', () => {
		expect(run({ query: "cote d'ivoire" }).hits.map((i) => i.id)).toEqual(['cote-divoire-article']);
		expect(run({ query: 'COTE' }).hits.map((i) => i.id)).toEqual(['cote-divoire-article']);
	});

	it('ranks a title hit above a body-only hit', () => {
		// 'campus' is in one title and one other item's abstract.
		expect(run({ query: 'campus' }).hits.map((i) => i.id)).toEqual([
			'campus-book',
			'minorities-chapter'
		]);
	});

	it('ranks a whole-title phrase above a body that repeats its words', () => {
		const items = [
			{
				id: 'paper',
				title: 'A position paper',
				abstract: 'Digital humanities, digital archives and humanities computing in digital form.'
			},
			{ id: 'volume', title: 'Digital Humanities' }
		];
		const hits = search(items, { fields, weighted: ['title'], query: 'digital  HUMANITIES' }).hits;
		expect(hits.map((i) => i.id)).toEqual(['volume', 'paper']);
	});

	it('filters on a scalar field', () => {
		expect(run({ filters: { type: 'book' } }).hits.map((i) => i.id)).toEqual(['campus-book']);
	});

	it('filters on an array field', () => {
		expect(run({ filters: { country: 'Benin' } }).hits.map((i) => i.id)).toEqual([
			'campus-book',
			'minorities-chapter'
		]);
	});

	it('filters accent-insensitively', () => {
		expect(run({ filters: { country: "cote d'ivoire" } }).hits.map((i) => i.id)).toEqual([
			'cote-divoire-article'
		]);
	});

	it('matches an exact filter by whole value, never by containment', () => {
		const vocab: Item[] = [
			{ id: 'journal', type: 'article', country: ['Niger'] },
			{ id: 'bulletin', type: 'bulletin-article', country: ['Nigeria'] },
			{ id: 'abidjan', type: 'article', country: "Côte d'Ivoire" }
		];
		const ids = (exact: Record<string, string>) =>
			search(vocab, { fields, exact }).hits.map((item) => item.id);
		expect(ids({ type: 'article' })).toEqual(['journal', 'abidjan']);
		expect(ids({ country: 'Niger' })).toEqual(['journal']);
		expect(ids({ country: 'COTE D’IVOIRE' })).toEqual(['abidjan']);
		expect(ids({ type: '' })).toHaveLength(3);
	});

	it('ignores blank filter values rather than matching nothing', () => {
		expect(run({ filters: { type: undefined, country: '' } }).total).toBe(3);
	});

	it('applies an inclusive year range', () => {
		expect(run({ yearFrom: 2019, yearTo: 2025 }).hits.map((i) => i.id)).toEqual([
			'campus-book',
			'minorities-chapter'
		]);
		expect(run({ yearFrom: 2018, yearTo: 2018 }).hits.map((i) => i.id)).toEqual([
			'cote-divoire-article'
		]);
	});

	it('refuses an inverted year range, which would only look like a gap', () => {
		expect(() => run({ yearFrom: 2025, yearTo: 2020 })).toThrow('on or before');
	});

	it('matches a short word whole, in the query and in a filter', () => {
		const works: Item[] = [
			{ id: 'ai', title: 'AI and the archive', tags: ['Artificial Intelligence'] },
			{ id: 'faith', title: 'Maintaining good relations', tags: ['Interfaith Relations'] }
		];
		const ids = (options: Partial<Parameters<typeof search>[1]>) =>
			search(works, { fields, ...options }).hits.map((item) => item.id);
		expect(ids({ query: 'AI' })).toEqual(['ai']);
		// The tag is asked for by a name the records no longer carry.
		expect(ids({ filters: { tags: 'AI' } })).toEqual(['ai']);
		expect(ids({ filters: { tags: 'ai' } })).toEqual(['ai']);
	});

	it('takes an alias as another name for a tag, not as the only one', () => {
		const works: Item[] = [
			{ id: 'one', tags: ['Universities'] },
			{ id: 'two', tags: ['University Campuses'] }
		];
		const hits = search(works, { fields, filters: { tags: 'University' } }).hits;
		expect(hits.map((item) => item.id)).toEqual(['one', 'two']);
	});

	it('reports the full match count alongside a truncated page', () => {
		const { hits, total } = run({ limit: 1 });
		expect(hits).toHaveLength(1);
		expect(total).toBe(3);
	});

	it('supports stable offset pagination', () => {
		expect(run({ limit: 1, offset: 1 }).hits.map((item) => item.id)).toEqual([
			'cote-divoire-article'
		]);
	});
});

describe('summariseStructured', () => {
	it('says how to widen a search only when nothing matched', () => {
		expect(summariseStructured([], 0).hint).toBe(NO_MATCH_HINT);
		expect(summariseStructured([], 4, 10)).not.toHaveProperty('hint');
	});

	it('defaults a search to the shared page size', () => {
		const many = Array.from({ length: SEARCH_DEFAULT_LIMIT + 5 }, (_, i) => ({ id: `r${i}` }));
		expect(search(many, { fields: ['title'] }).hits).toHaveLength(SEARCH_DEFAULT_LIMIT);
	});

	it('keeps one compact row per hit and reports the next page', () => {
		const page = summariseStructured(
			[{ id: 'a', title: 'A', type: 'article', year: 2020, journal: 'J', url: 'https://x/a' }],
			3,
			1
		);
		expect(page).toEqual({
			total: 3,
			count: 1,
			offset: 1,
			items: [{ id: 'a', title: 'A', type: 'article', year: 2020, venue: 'J', url: 'https://x/a' }],
			has_more: true,
			next_offset: 2
		});
	});

	it('falls back to the id for an untitled record and omits absent fields', () => {
		const page = summariseStructured([{ id: 'untitled' }], 1);
		expect(page.items).toEqual([{ id: 'untitled', title: 'untitled' }]);
		expect(page).toMatchObject({ has_more: false });
		expect(page).not.toHaveProperty('next_offset');
	});
});

describe('the fields the search tools read', () => {
	const finds = (dataset: 'publications' | 'communications', record: unknown, query: string) =>
		search([record as Item], { query, fields: SEARCH_FIELDS[dataset] }).total === 1;

	it('finds every publication by each venue and editor it records', () => {
		for (const pub of allPublications) {
			for (const value of [
				pub.journal,
				pub.book,
				pub.proceedingsTitle,
				pub.encyclopediaTitle,
				pub.series,
				pub.publisher,
				pub.university,
				...splitNames(pub.editors ?? '')
			].filter(Boolean)) {
				expect(finds('publications', pub, value!), `${pub.id}: ${value}`).toBe(true);
			}
		}
	});

	it('finds every talk by its participants, papers and place', () => {
		for (const talk of allCommunications) {
			for (const value of [
				talk.conference,
				talk.location,
				talk.country,
				...(talk.participants ?? []).map((person) => person.name),
				...(talk.papers ?? []).flatMap((paper) => [
					paper.title,
					...(paper.authors ?? []).map((person) => person.name)
				])
			].filter(Boolean)) {
				expect(finds('communications', talk, value!), `${talk.id}: ${value}`).toBe(true);
			}
		}
	});

	it('names the host of a work before the body that published it', () => {
		const venue = (fields: Record<string, unknown>) => venueOfItem({ id: 'x', ...fields } as Item);
		expect(venue({ proceedingsTitle: 'Proceedings', publisher: 'ACM' })).toBe('Proceedings');
		expect(venue({ encyclopediaTitle: 'EI Three', publisher: 'Brill' })).toBe('EI Three');
		expect(venue({ type: 'working-paper', series: 'Texts', publisher: 'ZMO' })).toBe('Texts');
		expect(venue({ type: 'book', series: 'Studies 64', publisher: 'LIT' })).toBe('LIT');
		expect(venue({ university: 'Université Laval' })).toBe('Université Laval');
		expect(venue({})).toBeUndefined();
	});
});

describe('resolveProjectName', () => {
	const projects = allResearchProjects as unknown as Item[];

	it('accepts the title, the projectName and the id of every project', () => {
		for (const project of allResearchProjects) {
			for (const name of [project.title, project.projectName, project.id]) {
				expect(resolveProjectName(projects, name), name).toBe(project.projectName);
			}
		}
	});

	it('passes on a partial name records can match, and one no project answers to', () => {
		expect(resolveProjectName(projects, 'Campuses')).toBe('Campuses');
		expect(resolveProjectName(projects, 'Nothing Like It')).toBe('Nothing Like It');
	});
});

describe('findRecord', () => {
	it('returns the record with the id', () => {
		expect(findRecord(items, 'publications', 'campus-book').title).toContain('Campuses');
	});

	it('suggests ids that overlap the one asked for', () => {
		expect(() => findRecord(items, 'publications', 'campus')).toThrow(
			'No publications record with id "campus". Did you mean: campus-book?'
		);
	});

	it('points at the search tools when nothing is close', () => {
		expect(() => findRecord(items, 'research', 'nothing-like-it')).toThrow(
			'Use the matching search or list tool'
		);
	});

	it('says that the record is missing, not that reading failed', () => {
		expect(() => findRecord(items, 'research', 'nothing-like-it')).toThrow(RecordNotFoundError);
	});
});
