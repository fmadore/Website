import { describe, expect, it } from 'vitest';
import { allResearchProjects } from '#lib/data/research/index.ts';
import { allPublicationSummaries } from '#lib/data/publications/summaries.ts';
import { PANEL_ROWS } from '#lib/utils/projectDossier.ts';
import { researchProjectPage } from './researchProjectPage.ts';

const pages = allResearchProjects.map(({ id }) => researchProjectPage(id));

describe('researchProjectPage', () => {
	it('carries every publication of the project, so the type chips count them all', () => {
		for (const { project, publications } of pages) {
			const recorded = allPublicationSummaries.filter((p) => p.project === project.projectName);
			expect(publications.map(({ id }) => id).sort()).toEqual(recorded.map(({ id }) => id).sort());
		}
		expect(Math.max(...pages.map(({ publications }) => publications.length))).toBeGreaterThan(
			PANEL_ROWS
		);
	});

	it('hands over no more talks than the panel prints', () => {
		expect(Math.max(...pages.map(({ talks }) => talks.length))).toBe(PANEL_ROWS);
	});

	it('reduces a record to its printed fields', () => {
		const printed = new Set([
			'id',
			'title',
			'titleLang',
			'date',
			'type',
			'typeLabel',
			'byline',
			'excerpt'
		]);
		for (const { publications, talks } of pages) {
			for (const row of [...publications, ...talks]) {
				expect(Object.keys(row).filter((key) => !printed.has(key))).toEqual([]);
			}
		}
	});

	it('says which language a title is in, unless it is English', () => {
		const languages = new Map(allPublicationSummaries.map(({ id, language }) => [id, language]));
		const rows = pages.flatMap(({ publications }) => publications);
		expect(rows.filter(({ id }) => languages.get(id) === 'French').length).toBeGreaterThan(0);
		for (const { id, titleLang } of rows) {
			const language = languages.get(id);
			if (language === 'French') expect(titleLang).toBe('fr');
			if (language === 'English') expect(titleLang).toBeUndefined();
		}
	});

	it('fails on an unknown project', () => {
		expect(() => researchProjectPage('no-such-project')).toThrow();
	});
});
