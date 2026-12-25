import { describe, expect, it } from 'vitest';
import { allActivities } from '#lib/data/activities/index.ts';
import { allCommunications } from '#lib/data/communications/index.ts';
import { allDhProjects } from '#lib/data/digital-humanities/index.ts';
import { allPublications } from '#lib/data/publications/index.ts';
import { allResearchProjects } from '#lib/data/research/index.ts';
import { createSearchIndex, SEARCH_SECTIONS } from '#lib/utils/siteSearch.ts';
import { buildSearchDocument } from './searchIndex.ts';

const { entries } = buildSearchDocument();

describe('the site search index', () => {
	it('holds every record that has a page', () => {
		const paths = new Set(entries.map((entry) => entry.path));
		const pages = [
			...allPublications.map(({ id }) => `/publications/${id}`),
			...allCommunications.map(({ id }) => `/communications/${id}`),
			...allActivities.map(({ id }) => `/activities/${id}`),
			...allDhProjects.map(({ id }) => `/digital-humanities/${id}`),
			...allResearchProjects.map(({ id }) => `/research/${id}`)
		];
		expect(pages.filter((path) => !paths.has(path))).toEqual([]);
	});

	it('files something under every section', () => {
		const sections = new Set(entries.map((entry) => entry.section));
		expect(SEARCH_SECTIONS.filter(({ key }) => !sections.has(key))).toEqual([]);
	});

	it('carries text, never markup', () => {
		const strings = entries.flatMap((entry) => [entry.title, entry.byline ?? '', ...entry.text]);
		expect(strings.filter((text) => /<\/?[a-z]+[^>]*>|&[a-z]+;|&#\d+;/i.test(text))).toEqual([]);
		expect(strings.filter((text) => text.includes('opens in new tab'))).toEqual([]);
		expect(entries.filter((entry) => !entry.title || !entry.when || !entry.kind)).toEqual([]);
	});

	it('keeps the space French sets before a colon, and leaves none where a tag ended', () => {
		const titles = entries.map((entry) => entry.title);
		expect(titles.some((title) => title.includes('de la diversité\u00a0: étude'))).toBe(true);
		const strings = entries.flatMap((entry) => [entry.title, entry.byline ?? '', ...entry.text]);
		expect(strings.filter((text) => /[\s\uE000][.,)]|\uE000/.test(text))).toEqual([]);
	});

	it('finds a record by its DOI and by a name without its accents', () => {
		const index = createSearchIndex(entries);
		const work = allPublications.find((pub) => pub.doi)!;
		expect(index.search(work.doi!).map((hit) => hit.path)).toContain(`/publications/${work.id}`);
		expect(index.search('binate').length).toBeGreaterThan(0);
	});

	it('finds "AI" where a record prints it, not in most of the site', () => {
		const index = createSearchIndex(entries);
		const printed = entries.filter((entry) =>
			/(?<![\p{L}\p{N}])AIs?(?![\p{L}\p{N}])/iu.test(
				[entry.title, entry.byline ?? '', entry.kind, ...entry.text].join('\n')
			)
		);
		expect(printed.length).toBeGreaterThan(0);
		expect(
			index
				.search('AI')
				.map(({ path }) => path)
				.sort()
		).toEqual(printed.map(({ path }) => path).sort());
	});
});
