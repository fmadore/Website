import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { hadjCoteDIvoire } from '../../src/lib/data/publications/articles/hadj-cote-divoire-2018.ts';

// Each run starts a Node process of its own, which `spawnSync` below gives ten
// seconds: the test has to outlast it, or a busy machine reads as a failure.
vi.setConfig({ testTimeout: 15_000, hookTimeout: 15_000 });

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const HADJ_FILE = 'src/lib/data/publications/articles/hadj-cote-divoire-2018.ts';
const recorded = hadjCoteDIvoire.citedBy.find((citation) =>
	citation.url?.startsWith('https://doi.org/')
);

/**
 * Every `openAlexId` the real data files record. The CLI looks each one up, so
 * a clean run has to find each under the author; otherwise the fixture would
 * fail the day an id is committed.
 */
const PUBLICATIONS_DIR = join(ROOT, 'src/lib/data/publications');
const recordedIds = readdirSync(PUBLICATIONS_DIR, { recursive: true })
	.filter((file) => String(file).endsWith('.ts'))
	.flatMap((file) => [
		...readFileSync(join(PUBLICATIONS_DIR, String(file)), 'utf8').matchAll(
			/^\topenAlexId: '(W\d+)'/gm
		)
	])
	.map((match) => match[1]);
const pinnedWorks = recordedIds.map((id) => ({
	id: `https://openalex.org/${id}`,
	doi: null,
	title: `Fixture record ${id}`,
	type: 'other',
	publication_year: 2020,
	cited_by_count: 0
}));

const hadjWork = (citedByCount) => ({
	id: 'https://openalex.org/W123',
	doi: `https://doi.org/${hadjCoteDIvoire.doi}`,
	title: hadjCoteDIvoire.title,
	type: 'article',
	publication_year: hadjCoteDIvoire.year,
	cited_by_count: citedByCount,
	authorships: [{ author: { id: 'https://openalex.org/A999', display_name: 'Someone Else' } }]
});

/**
 * Run the real CLI with only HTTP stubbed. It loads the committed TypeScript
 * records without Vite, a site build or installed app dependencies.
 *
 * `orcid` and `author` answer the two author routes; `indexed` is every work
 * OpenAlex holds, which the DOI and id lookups search; `cites` answers each
 * `cites:` query, and one it does not hold fails, as `failing` says to expect.
 * `wikidata` is what each of its two graphs answers, except `wikidataDown`.
 */
function runWatcher({ orcid, author, indexed, cites, wikidata, wikidataDown, failing = false }) {
	const directory = mkdtempSync(join(tmpdir(), 'citation-watch-'));
	const reportPath = join(directory, 'report.md');
	const fixture = { orcid, author, indexed, cites, wikidata, wikidataDown };
	const preload = `
		const fixture = ${JSON.stringify(fixture)};
		const answer = (filter) => {
			if (filter === 'author.orcid:0000-0003-0959-2092') return fixture.orcid;
			if (filter === 'author.id:A5000010243') return fixture.author;
			const colon = filter.indexOf(':');
			const attribute = filter.slice(0, colon);
			const values = filter.slice(colon + 1).toLowerCase().split('|');
			if (attribute === 'doi') {
				return fixture.indexed.filter((w) => w.doi && values.includes(w.doi.toLowerCase()));
			}
			if (attribute === 'ids.openalex') {
				return fixture.indexed.filter((w) => values.includes(w.id.split('/').pop().toLowerCase()));
			}
			return fixture.cites[filter];
		};
		globalThis.fetch = async (input) => {
			const url = new URL(input);
			if (fixture.wikidata && url.hostname.endsWith('wikidata.org'))
				return url.hostname === fixture.wikidataDown
					? new Response('', { status: 400 })
					: Response.json({ results: { bindings: fixture.wikidata } });
			const results = answer(url.searchParams.get('filter') ?? '');
			if (url.origin !== 'https://api.openalex.org' || url.pathname !== '/works' || !results) {
				throw new Error('Unexpected request: ' + url);
			}
			return Response.json({ results, meta: { next_cursor: null } });
		};
	`;
	try {
		const result = spawnSync(
			process.execPath,
			[
				'--import',
				`data:text/javascript,${encodeURIComponent(preload)}`,
				'scripts/citations/check-citations.mjs',
				'--skip-discovery',
				...(wikidata ? [] : ['--skip-wikidata']),
				'--report',
				reportPath
			],
			{ cwd: ROOT, encoding: 'utf8', timeout: 10_000 }
		);
		expect(result.error).toBeUndefined();
		expect(result.status, result.stderr).toBe(0);
		expect(result.stderr).not.toContain('OpenAlex unreachable');
		expect(result.stderr.includes('lookup failed'), result.stderr).toBe(failing);
		return { stdout: result.stdout, report: readFileSync(reportPath, 'utf8') };
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
}

const citingFixtures = (includeNew) => {
	const citing = [
		{
			id: 'https://openalex.org/W901',
			doi: recorded.url,
			title: 'Already recorded citation with an alternate indexed title',
			type: 'article',
			publication_year: recorded.year
		}
	];
	if (includeNew) {
		citing.push({
			id: 'https://openalex.org/W902',
			doi: 'https://doi.org/10.9999/citation-watch-regression',
			title: 'New citation regression fixture',
			type: 'article',
			publication_year: 2026
		});
	}
	return citing;
};

it.each([false, true])(
	'runs the citation CLI under plain Node with the real publication files (new citation: %s)',
	(includeNew) => {
		const citing = citingFixtures(includeNew);
		const own = [hadjWork(citing.length), ...pinnedWorks];
		const { stdout, report } = runWatcher({
			orcid: own,
			author: own,
			indexed: own,
			cites: { 'cites:W123': citing }
		});
		expect(stdout).toMatch(
			new RegExp(
				`[1-9]\\d* local publications; OpenAlex: ${own.length} works under ORCID .*, ` +
					`1 of [1-9]\\d* DOIs, ${recordedIds.length} of ${recordedIds.length} recorded ids`
			)
		);
		expect(report).toContain(`<!-- citation-watch: ${includeNew ? 'findings' : 'clean'} -->`);
		expect(report).not.toContain('Already recorded citation');
		expect(report).not.toContain('works not on the site');
		expect(report).not.toContain('does not file under the author');
		expect(report).not.toContain('no longer resolve');
		if (includeNew) {
			expect(report).toContain('## 1 new citation');
			expect(report).toContain('New citation regression fixture');
			expect(report).toContain(HADJ_FILE);
		} else {
			expect(report).toContain('Nothing new.');
		}
	}
);

it('lists a publication once when OpenAlex holds two records of it', () => {
	const [known, fresh] = citingFixtures(true);
	const second = {
		id: 'https://openalex.org/W903',
		doi: 'https://doi.org/10.9999/citation-watch-second-record',
		title: 'Citation of the second record alone',
		type: 'article',
		publication_year: 2026
	};
	const own = [
		hadjWork(2),
		{ ...hadjWork(2), id: 'https://openalex.org/W124', doi: null },
		...pinnedWorks
	];
	const { report } = runWatcher({
		orcid: own,
		author: own,
		indexed: own,
		cites: { 'cites:W123': [known, fresh], 'cites:W124': [fresh, second] }
	});
	const times = (text) => report.split(text).length - 1;
	expect(report).toContain('## 2 new citations');
	expect(times(`### ${hadjCoteDIvoire.title}`)).toBe(1);
	expect(times(fresh.title)).toBe(1);
	expect(times(second.title)).toBe(1);
});

describe('a work OpenAlex has detached from the author', () => {
	let report;
	beforeAll(() => {
		const citing = citingFixtures(true);
		({ report } = runWatcher({
			orcid: pinnedWorks,
			author: pinnedWorks,
			indexed: [hadjWork(citing.length), ...pinnedWorks],
			cites: { 'cites:W123': citing }
		}));
	});

	it('is still found through its DOI, and its citations still followed', () => {
		expect(report).toContain('## 1 new citation');
		expect(report).toContain('New citation regression fixture');
	});

	it('is reported as misattributed, with the record it is filed under', () => {
		expect(report).toContain('<!-- citation-watch: findings -->');
		expect(report).toContain('## 1 publication OpenAlex does not file under the author');
		expect(report).toContain(HADJ_FILE);
		expect(report).toContain('[W123](https://openalex.org/W123), filed under Someone Else (A999)');
	});
});

it('does not hold the issue open for an attribution alone', () => {
	const citing = citingFixtures(false);
	const { report } = runWatcher({
		orcid: pinnedWorks,
		author: pinnedWorks,
		indexed: [hadjWork(citing.length), ...pinnedWorks],
		cites: { 'cites:W123': citing }
	});
	expect(report).toContain('<!-- citation-watch: clean -->');
	expect(report).toContain('## 1 publication OpenAlex does not file under the author');
});

it('does not read as clean when a citation query failed', () => {
	const own = [hadjWork(1), ...pinnedWorks];
	const { report } = runWatcher({
		orcid: own,
		author: own,
		indexed: own,
		cites: {},
		failing: true
	});
	expect(report).toContain('<!-- citation-watch: findings -->');
	expect(report).toContain('## Incomplete run');
	expect(report).toContain('OpenAlex citations (W123, ');
});

describe('the Wikidata pass', () => {
	const entity = (q) => ({ value: `http://www.wikidata.org/entity/${q}` });
	const linked = hadjCoteDIvoire.citedBy.find((citation) => citation.wikidataId);
	const runWith = (options) => {
		const own = [hadjWork(1), ...pinnedWorks];
		return runWatcher({
			orcid: own,
			author: own,
			indexed: own,
			cites: { 'cites:W123': citingFixtures(false) },
			wikidata: [
				{
					citing: entity('Q999999999'),
					cited: entity(hadjCoteDIvoire.wikidataId),
					title: { value: 'A citation only Wikidata knows' },
					date: { value: '2025-01-01T00:00:00Z' }
				}
			],
			...options
		}).report;
	};
	let report;
	beforeAll(() => {
		report = runWith();
	});

	it('gives a total of the links only when both graphs answered', () => {
		expect(report).toContain('Wikidata holds 1 citation link');
		const half = runWith({ wikidataDown: 'query-scholarly.wikidata.org' });
		expect(half).toContain('## Incomplete run');
		expect(half).toContain('A citation only Wikidata knows');
		expect(half).not.toContain('Wikidata holds');
	});

	it('reports a citing item no citedBy entry records', () => {
		expect(report).toContain('<!-- citation-watch: findings -->');
		expect(report).toContain('## 1 citation on Wikidata not on the site');
		expect(report).toContain(
			'**2025** · A citation only Wikidata knows — [Q999999999](https://www.wikidata.org/wiki/Q999999999)'
		);
		expect(report).toContain('`"wikidata:Q999999999": "…"`');
	});

	it('reports a recorded citing item that does not cite the work on Wikidata', () => {
		if (!linked) return;
		expect(report).toMatch(/## \d+ recorded citations? Wikidata lacks/);
		expect(report).toContain(`(https://www.wikidata.org/wiki/${linked.wikidataId})`);
		expect(report).toContain(HADJ_FILE);
	});
});
