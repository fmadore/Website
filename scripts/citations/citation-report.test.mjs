import { describe, expect, it } from 'vitest';
import { esc, hasFindings, md, renderCitationReport, safeDoiUrl } from './citation-report.mjs';

const publication = (title, extra = {}) => ({
	file: 'src\\lib\\data\\publications\\articles\\x.ts',
	record: { id: 'x', title, year: 2020, ...extra }
});

const none = {
	newCitations: [],
	missing: [],
	unattributed: [],
	toRecord: [],
	stale: [],
	freshWorks: [],
	freshMentions: [],
	wikidataUnknown: [],
	wikidataUnlinked: [],
	lookupErrors: [],
	discoveryErrors: [],
	wikidataErrors: [],
	unindexed: []
};

const render = (findings = {}, totals = {}) =>
	renderCitationReport({
		orcid: '0000-0000-0000-0000',
		openAlexAuthor: 'A1',
		findings: { ...none, ...findings },
		totals: {
			works: [{ cited_by_count: 3 }, { cited_by_count: null }],
			publications: 5,
			matched: 2,
			routes: { orcid: 2, author: 1, dois: 1, siteDois: 4, ids: 0, siteIds: 1 },
			wikidata: { withQid: 3, entries: 7, links: 9 },
			...totals
		}
	});
const verdict = (report) => report.split('\n')[0];

const TOTALS = `## Totals

- 2 works found in OpenAlex, cited 3 times: 2 under the ORCID, 1 under author record A1, 1 of the site's 4 DOIs, 0 of its 1 recorded ids
- 5 publications on the site, 2 of them found in OpenAlex
- 3 of the 7 recorded citations name their Wikidata item; Wikidata holds 9 citation links to the site's publications

_OpenAlex indexes fewer citations than Google Scholar, so these counts are a floor — which is what the full-text sources are there to raise._
`;

describe('renderCitationReport', () => {
	it('renders a clean run', () => {
		expect(render()).toBe(`<!-- citation-watch: clean -->
Nothing new. Every OpenAlex citation is recorded, every indexed work is on the site and filed under the author, and no full-text source turned up an unacknowledged lead.

${TOTALS}`);
	});

	it('renders each finding as the document the issue carries', () => {
		const work = {
			id: 'https://openalex.org/W1',
			title: 'Un <i>titre</i> [x]',
			doi: 'https://doi.org/10.1234/abc',
			publication_year: 2021,
			type: 'article',
			cited_by_count: 1
		};
		const report = render({
			newCitations: [
				{
					publication: publication('Cited work'),
					citing: [
						{
							authors: ["D'Arc"],
							year: 2024,
							title: 'Ends in \\',
							url: 'https://doi.org/10.1234/b'
						},
						{ authors: [], title: 'Bare', source: 'J', url: 'https://evil.test/' }
					]
				}
			],
			missing: [work],
			toRecord: [{ publication: publication('No DOI'), works: [work, { id: 'W2' }] }],
			stale: [{ publication: publication('Retired'), id: 'nope', malformed: true }],
			freshWorks: [
				{
					source: 'hal',
					key: 'hal:1',
					title: 'Thèse',
					authors: ['A', 'B'],
					url: 'http://insecure.test',
					doi: '10.5/z',
					snippet: 'said *Madore*'
				}
			],
			freshMentions: [
				{ lang: 'fr', key: 'wikipedia:fr:X', title: 'X', url: 'https://fr.wikipedia.org/wiki/X' }
			],
			wikidataUnknown: [
				{ qid: 'Q1', key: 'wikidata:Q1', cites: [{ title: 'One' }, { title: 'Two' }] }
			],
			wikidataUnlinked: [
				{
					record: { title: 'Ours', wikidataId: 'Q3' },
					citing: { title: 'Theirs', wikidataId: 'Q2' },
					file: 'src\\a.ts'
				}
			],
			discoveryErrors: [{ label: 'HAL', message: '503 down' }],
			wikidataErrors: [{ label: 'query.wikidata.org', message: 'HTTP 500' }]
		});
		expect(report).toMatchSnapshot();
	});

	it('leaves a count out when its lookup did not answer', () => {
		const report = render(
			{},
			{
				routes: { orcid: 2, author: null, dois: null, siteDois: 4, ids: null, siteIds: 1 },
				wikidata: { withQid: 3, entries: 7, links: null }
			}
		);
		expect(report).toContain(
			"n/a under author record A1, n/a of the site's 4 DOIs, n/a of its 1 recorded ids"
		);
		expect(report).not.toContain('Wikidata holds');
	});
});

describe('the verdict', () => {
	const misattributed = [
		{
			publication: publication('Detached'),
			works: [
				{
					id: 'W5',
					authorships: [
						{ author: { id: 'https://openalex.org/A9', display_name: 'Someone Else' } },
						{ author: { display_name: 'No Record' } },
						{ author: null }
					]
				}
			]
		}
	];

	it('counts every list that needs the author', () => {
		for (const key of Object.keys(none)) {
			const informational = key === 'unattributed' || key === 'unindexed';
			expect(hasFindings({ ...none, [key]: [{}] }), key).toBe(!informational);
		}
	});

	it('is clean when the only thing left is an attribution OpenAlex alone can correct', () => {
		const report = render({ unattributed: misattributed });
		expect(verdict(report)).toBe('<!-- citation-watch: clean -->');
		expect(report).toContain('## 1 publication OpenAlex does not file under the author');
		expect(report).toContain('these do not keep this issue open');
		expect(report).toContain('filed under Someone Else (A9), No Record');
		expect(report).toContain('every indexed work is on the site, and no full-text source');
	});

	it('is not clean when a lookup failed, and says what that withholds', () => {
		const lookupErrors = [{ label: 'OpenAlex DOI lookup', message: 'OpenAlex 500' }];
		const withheld = render({ lookupErrors, unindexed: null });
		expect(verdict(withheld)).toBe('<!-- citation-watch: findings -->');
		expect(withheld).toContain('is withheld rather than guessed at.');
		expect(withheld).toContain('- **OpenAlex DOI lookup** — OpenAlex 500');

		const listed = render({ lookupErrors, unindexed: [publication('Unindexed')] });
		expect(listed).not.toContain('withheld');
		expect(listed).toContain('## 1 publication not in OpenAlex');
	});
});

describe('the escapers', () => {
	it('keeps a pasted literal closed', () => {
		expect(esc("L'islam \\")).toBe("L\\'islam \\\\");
	});
	it('defuses Markdown in prose', () => {
		expect(md('[a](b) *c* `d`')).toBe("\\[a\\](b) \\*c\\* 'd'");
	});
	it('passes only a doi.org address to a data file', () => {
		expect(safeDoiUrl('https://doi.org/10.1234/x')).toBe('https://doi.org/10.1234/x');
		expect(safeDoiUrl('https://doi.org.evil.test/10.1234/x')).toBeUndefined();
	});
});
