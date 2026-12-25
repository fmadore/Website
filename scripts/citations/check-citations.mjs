/**
 * Citation and publication watcher.
 *
 * Answers five questions the site cannot answer about itself:
 *   1. Has anyone new cited this work since the `citedBy` lists were last
 *      updated?
 *   2. Is there a published work under this ORCID that never made it into
 *      `src/lib/data/publications/`?
 *   3. Does OpenAlex still hold every publication on the site, under this
 *      author, and by a key firmer than its title?
 *   4. Is anyone citing this work somewhere no citation index can see?
 *   5. Does Wikidata record a citation the site does not, and does it record
 *      every citation the site lists (`wikidata-citations.mjs`)?
 *
 * Why not Google Scholar. Scholar has no public API, actively serves CAPTCHAs
 * to datacentre IPs (which is all a GitHub Actions runner ever is), and
 * forbids scraping in its terms. A watcher built on it would be red for
 * reasons nobody can fix. OpenAlex is free, keyless, addressable by ORCID, and
 * returns the citing works themselves rather than a bare count — which is what
 * makes the output actionable. Its coverage of citations is smaller than
 * Scholar's, so treat the numbers here as a floor, not a census.
 *
 * Questions 1 to 3 are the citation graph, and OpenAlex is the spine of all
 * three. It is reached by every key there is — the ORCID, the OpenAlex author
 * record, each DOI on the site and each recorded `openAlexId` — so that a work
 * OpenAlex detaches from the author is still followed, and reported rather
 * than silently lost (`openalex-coverage.mjs`).
 * Question 4 is what the graph structurally cannot answer: it only ever knows
 * the references publishers deposit, which excludes most monographs and most
 * francophone grey literature — between them, the venues this bibliography is
 * cited in most. Google Books, HAL and Wikipedia search running text instead,
 * so they see footnotes no index recorded. They are also far noisier, which is
 * why `citation-discovery.mjs` keeps them in their own report section, as
 * leads to verify rather than records to paste.
 *
 * State lives in the repository, not in a cache file: "new" means *present in
 * OpenAlex and absent from the committed `citedBy` array*, compared on DOI
 * first and title only as a fallback. Add a citation to the data file and it
 * stops being reported, with nothing to reset. That keeps the issue a live
 * to-do list instead of a notification feed.
 *
 * Deciding which OpenAlex records are separate citations at all is the
 * fiddly half of this, and lives in `citation-grouping.mjs`: one book arrives
 * as a volume record, a dozen chapters and an index, and reporting all of them
 * would bury the handful of entries that are really news. Writing the findings
 * up, and deciding whether they add up to an open issue, is
 * `citation-report.mjs`.
 *
 * The report emits ready-to-paste `CitingWork` literals so acting on it is a
 * copy, not a retyping. It deliberately never edits data files itself —
 * matching a citation to the right publication is a judgement call, and the
 * author is the one qualified to make it.
 *
 * Usage:
 *   node scripts/citations/check-citations.mjs                  # print a summary
 *   node scripts/citations/check-citations.mjs --report out.md  # also write markdown
 *   node scripts/citations/check-citations.mjs --skip-discovery # OpenAlex and Wikidata passes only
 *   node scripts/citations/check-citations.mjs --skip-wikidata  # without the Wikidata pass
 *
 * Exit code is 0 unless OpenAlex was unreachable — "you have new citations" is
 * news, not a build failure, and a discovery source being down degrades the
 * report rather than failing it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { argv, exit, env } from 'node:process';
import { collectRecords } from '../lib/data-records.mjs';
import {
	isNonWorkTitle,
	isRecorded,
	isSelfAuthored,
	recordedIndex,
	selectFreshCitations
} from './citation-grouping.mjs';
import { cleanTitle } from '../lib/citation-text.mjs';
import { optionValue } from '../lib/cli-args.mjs';
import { fetchJson } from '../lib/fetch-json.mjs';
import { normDoi, titleKey } from '../lib/work-keys.mjs';
import { hasFindings, renderCitationReport } from './citation-report.mjs';
import { assessCoverage, localDois, normWorkId, orFilters } from './openalex-coverage.mjs';
import {
	nameVariants,
	normaliseGoogleBooks,
	normaliseHal,
	normaliseWikipedia,
	isOwnWork,
	selectFreshWorks,
	selectFreshMentions,
	normUrl
} from './citation-discovery.mjs';
import {
	ENDPOINTS as WIKIDATA_ENDPOINTS,
	citationQuery,
	citationRows,
	compareWikidataCitations
} from './wikidata-citations.mjs';

const ORCID = '0000-0003-0959-2092';
/**
 * The author's OpenAlex record, asked separately from the ORCID because the
 * two can come apart: a record keeps its works if it loses the ORCID link,
 * and an ORCID can end up on a different record.
 */
const OPENALEX_AUTHOR = 'A5000010243';
const AUTHOR = 'Frédérick Madore'; // the phrase the discovery sources search for
const CONTACT = 'frederick_madore@outlook.com'; // OpenAlex "polite pool" identifier
const API = 'https://api.openalex.org';
const REQUEST_TIMEOUT_MS = 30_000;

/** Wikipedias worth searching: the languages this work is written and read in. */
const WIKIS = ['fr', 'en', 'de'];

/** Politeness gap between discovery requests. None of these services bills, and none should be hammered. */
const DISCOVERY_PAUSE_MS = 250;

const reportPath = optionValue(argv, 'report');
const skipDiscovery = argv.includes('--skip-discovery');
const skipWikidata = argv.includes('--skip-wikidata');

// ---------------------------------------------------------------------------
// Local publication data
// ---------------------------------------------------------------------------

// Share the generators' loader so CV views, summaries, tests and other helper
// modules are excluded before import. Keep the full records, including citedBy.
const publications = await collectRecords('src/lib/data/publications/**/*.ts', 'check-citations');

if (publications.length === 0) {
	console.error('[check-citations] Loaded no publications — glob or loader regression. Aborting.');
	exit(1);
}

// ---------------------------------------------------------------------------
// Matching helpers
// ---------------------------------------------------------------------------

/** Front and back matter carry DOIs but are not citations worth recording. */
const MATTER = new Set([
	'preface',
	'foreword',
	'introduction',
	'conclusion',
	'index',
	'contents',
	'bibliography',
	'references',
	'notes',
	'acknowledgements',
	'acknowledgments',
	'frontmatter',
	'backmatter',
	'front matter',
	'back matter',
	'copyright page',
	'title pages',
	'appendix',
	'glossary',
	'about the author',
	'list of illustrations',
	'list of abbreviations'
]);

/**
 * Citing works that are indexed correctly but should not be reported, by DOI.
 *
 * The bar for adding a line here is high, and deliberately so: a hand-kept
 * list only suppresses the instance in front of you, while a rule in
 * `citation-grouping.mjs` suppresses the next one too. Duplicate volume
 * records and chapters filed with the whole book's bibliography look like
 * candidates for this list and are not — they are patterns, and they are
 * handled there. What belongs here is what no rule could infer: facts about
 * the world rather than about the metadata.
 *
 * A key is a citing DOI, which suppresses that work everywhere, or
 * `<citing DOI>><cited DOI>`, which suppresses one pair: OpenAlex's reference
 * list for a work that does cite the author, linked to the wrong one of his
 * works.
 */
const EXCLUDED_CITATIONS = new Map([
	['10.2139/ssrn.4738316', 'withdrawn from SSRN at the request of the author or rights holder'],
	[
		'10.58079/zot',
		'a Calenda call for papers, which lists the issue it announces rather than citing it'
	],
	[
		'10.32422/cjir.42',
		'English edition of Svoboda 2021, recorded under the Czech original 10.32422/mv-cjir.1798'
	],
	[
		'10.5281/zenodo.7893133',
		'French version of Kohnert 2023, recorded under the English 10.5281/zenodo.7883939'
	],
	[
		'10.1093/oso/9780198902454.003.0007>10.1080/00083968.2015.1101008',
		"Sounaye 2026's printed bibliography and Crossref deposit list only the JRA 2016 article; OpenAlex links its 'Madore 2016' to the CJAS one"
	]
]);

/**
 * OpenAlex sometimes records the publisher as an authorship (e.g. "Walter de
 * Gruyter GmbH & Co. KG" on an edited volume). Those are not people.
 */
const CORPORATE =
	/\b(gmbh|ltd|llc|inc|s\.a\.|co\.? kg|university press|press|publishers?|publishing|editions?|verlag|éditions)\b/i;

// ---------------------------------------------------------------------------
// OpenAlex
// ---------------------------------------------------------------------------

/** Every JSON request here, OpenAlex's included: identified, and retried on a 429 or a 5xx. */
const getJson = (url) =>
	fetchJson(url, {
		headers: { 'user-agent': `frederickmadore.com citation watcher (mailto:${CONTACT})` },
		timeoutMs: REQUEST_TIMEOUT_MS,
		label: 'check-citations'
	});

async function openAlex(path) {
	const sep = path.includes('?') ? '&' : '?';
	try {
		return await getJson(`${API}${path}${sep}mailto=${encodeURIComponent(CONTACT)}`);
	} catch (err) {
		if (!err.status) throw err;
		throw new Error(`OpenAlex ${err.status} for ${path}`, { cause: err });
	}
}

/**
 * Page through a filtered work list (200 per page is the API maximum).
 *
 * `include_xpac` admits the works OpenAlex built from repository records
 * (HAL, Knowledge Commons…), which a list leaves out by default though a
 * lookup by id still returns them: without it a recorded `openAlexId` for one
 * of them reads as retired, and its citations go unfollowed.
 */
async function allWorks(filter, select) {
	const results = [];
	let cursor = '*';
	while (cursor) {
		const page = await openAlex(
			`/works?filter=${encodeURIComponent(filter)}&select=${select}&include_xpac=true&per-page=200&cursor=${encodeURIComponent(cursor)}`
		);
		results.push(...page.results);
		cursor = page.meta?.next_cursor ?? null;
		if (page.results.length === 0) break;
	}
	return results;
}

/** `authorships` is read only to say whom a misattributed work is filed under. */
const WORK_FIELDS = 'id,doi,title,publication_year,cited_by_count,type,authorships';

let byOrcid;
try {
	byOrcid = await allWorks(`author.orcid:${ORCID}`, WORK_FIELDS);
} catch (err) {
	console.error(`[check-citations] OpenAlex unreachable: ${err.message}`);
	exit(1);
}

/**
 * Every OpenAlex query after the first that failed. OpenAlex answered the ORCID
 * query, so a failure from here on is a bad request or a blip, not an outage: it
 * degrades the report (and says so) rather than failing the run. It also keeps
 * the verdict from reading "clean", which would close the issue on missing data.
 */
const lookupErrors = [];
const lookupFailed = (label, err) => {
	console.error(`[check-citations] OpenAlex ${label} lookup failed: ${err.message}`);
	lookupErrors.push({
		label: `OpenAlex ${label} lookup`,
		message: err.message.replace(/ for \/works\?.*$/, '')
	});
};

/** The other routes in. Null means the route failed. */
async function lookup(label, filters) {
	const works = [];
	try {
		for (const filter of filters) works.push(...(await allWorks(filter, WORK_FIELDS)));
		return works;
	} catch (err) {
		lookupFailed(label, err);
		return null;
	}
}

const siteDois = [...new Set(publications.flatMap(({ record }) => [...localDois(record)]))].sort();
const siteIds = [
	...new Set(publications.map(({ record }) => normWorkId(record.openAlexId)).filter(Boolean))
].sort();

const byAuthor = await lookup('author record', [`author.id:${OPENALEX_AUTHOR}`]);
const byDoi = await lookup(
	'DOI',
	orFilters(
		'doi',
		siteDois.map((d) => `https://doi.org/${d}`)
	)
);
const byId = await lookup('work id', orFilters('ids.openalex', siteIds));

/** Every work found, once, with the routes that found it. */
const routesOf = new Map(); // bare work id → Set<'orcid' | 'author' | 'doi' | 'id'>
const indexed = new Map(); // bare work id → work
for (const [route, list] of [
	['orcid', byOrcid],
	['author', byAuthor],
	['doi', byDoi],
	['id', byId]
]) {
	for (const work of list ?? []) {
		const id = normWorkId(work.id);
		if (!id) continue;
		if (!indexed.has(id)) indexed.set(id, work);
		if (!routesOf.has(id)) routesOf.set(id, new Set());
		routesOf.get(id).add(route);
	}
}
const indexedWorks = [...indexed.values()];

/** Filed under the author by OpenAlex, rather than reached through the site's own identifiers. */
const attributed = (work) => {
	const routes = routesOf.get(normWorkId(work.id));
	return Boolean(routes?.has('orcid') || routes?.has('author'));
};
const ownWorks = indexedWorks.filter(attributed);

if (byAuthor && byAuthor.length === 0 && byOrcid.length > 0) {
	console.warn(
		`[check-citations] OpenAlex author ${OPENALEX_AUTHOR} returned no works — merged into another record? Update OPENALEX_AUTHOR.`
	);
}

/**
 * Acknowledged leads, so a lead that was looked at and rejected stays rejected.
 *
 * The OpenAlex passes mostly need nothing like this: a finding there resolves
 * by being committed to a data file, so the repository is the state and there
 * is nothing to tick off. A discovery lead that turns out *not* to be a
 * citation has no such resting place — it would be re-reported every month
 * forever — so it gets an explicit one. Same shape as `EXCLUDED_CITATIONS`
 * below, kept in a file rather than in this source because it is a list that
 * grows with use.
 *
 * The OpenAlex exception is keyed `openalex:W…`: a work that is a record of
 * nothing on the site, such as the issue-level record behind a DOI that several
 * bulletin pieces share. It is matched to nothing, so it stops being reported
 * as a misattribution and as an id to record. Read here, above the coverage
 * pass that honours it.
 */
const ACK_PATH = fileURLToPath(new URL('./citation-discovery-ack.json', import.meta.url));
let ackEntries = {};
try {
	ackEntries = JSON.parse(readFileSync(ACK_PATH, 'utf8'))?.acknowledged ?? {};
} catch (err) {
	console.warn(`[check-citations] could not read ${ACK_PATH}: ${err.message}`);
}
const acknowledged = new Set(Object.keys(ackEntries));
const notOurs = new Set(
	[...acknowledged]
		.filter((key) => key.startsWith('openalex:'))
		.map((key) => normWorkId(key.slice('openalex:'.length)))
		.filter(Boolean)
);

const coverage = assessCoverage({
	publications,
	works: indexedWorks,
	attributed,
	idsReturned: byId ? new Set(byId.map((w) => normWorkId(w.id))) : null,
	notOurs
});
const { matchOf } = coverage;

// As with the other suppression lists: an acknowledgement that no longer
// matches anything reads as coverage while hiding nothing.
for (const id of notOurs) {
	if (!coverage.excludedSeen.has(id)) {
		console.warn(
			`[check-citations] stale acknowledgement openalex:${id} (${ackEntries[`openalex:${id}`]}) — no longer returned by any route`
		);
	}
}

const doisFound = new Set(
	(byDoi ?? []).map((w) => normDoi(w.doi)).filter((d) => siteDois.includes(d))
);

console.log(
	`[check-citations] ${publications.length} local publications; OpenAlex: ${byOrcid.length} works under ORCID ${ORCID}, ` +
		`${byAuthor?.length ?? 'n/a'} under author ${OPENALEX_AUTHOR}, ` +
		`${byDoi ? doisFound.size : 'n/a'} of ${siteDois.length} DOIs, ` +
		`${byId?.length ?? 'n/a'} of ${siteIds.length} recorded ids → ${indexedWorks.length} works`
);

// ---------------------------------------------------------------------------
// Pass 1 — new citations
// ---------------------------------------------------------------------------

/** OpenAlex ids are URLs; the bare id is the last segment. */
const workId = (work) =>
	String(work?.id ?? '')
		.split('/')
		.pop();

const newCitations = []; // { publication, citing[] }
const excluded = new Set(); // EXCLUDED_CITATIONS entries that actually fired
// Every work matched to the site, whichever route found it: a work OpenAlex has
// detached from the author still has its citations followed. OpenAlex can hold
// two records of one publication, whose citations are then read together: apart,
// the publication was listed twice, with any work that cites both under each.
// Unmatched works are handled by pass 2.
const citedRecords = Map.groupBy(
	indexedWorks
		.filter((w) => w.cited_by_count > 0 && matchOf.has(w))
		.sort((a, b) => b.cited_by_count - a.cited_by_count),
	(w) => matchOf.get(w)
);

for (const [match, works] of citedRecords) {
	// Match a recorded citation on its DOI before its title. Titles are the
	// weaker key by far: OpenAlex files the short form a publisher supplied
	// while the bibliography here carries the full one ("The Modernity of Islam
	// in Burkina Faso" against "…: Contrasting Strategies in Two Emergent
	// Movements"), and a journal that translates its titles supplies a
	// different language altogether. Both entries carry the same DOI, so on
	// titles alone a citation stays "new" for as long as it is recorded.
	// A volume also counts as recorded when one of its chapters is: an edited
	// volume's record aggregates its chapters' references, so it "cites"
	// whatever any chapter cites.
	const recorded = recordedIndex(match.record.citedBy);

	const citing = new Map(); // bare work id → work
	for (const openAlexId of works.map(workId)) {
		try {
			const found = await allWorks(
				`cites:${openAlexId}`,
				'id,doi,title,type,publication_year,authorships,primary_location,referenced_works'
			);
			for (const work of found) citing.set(workId(work), work);
		} catch (err) {
			lookupFailed(`citations (${openAlexId}, “${match.record.title}”)`, err);
		}
	}

	const candidates = [...citing.values()]
		.filter((c) => c.title)
		.filter((c) => !MATTER.has(titleKey(c.title)))
		// OpenAlex's own designation for front and back matter, which catches
		// what MATTER's title list cannot enumerate ("List of contributors").
		.filter((c) => c.type !== 'paratext')
		.filter((c) => !isNonWorkTitle(c.title))
		// Self-citation is not news. Repository records (HAL, Knowledge Commons)
		// and some publisher chapters carry no ORCID, so the name counts too.
		.filter((c) => !(c.authorships ?? []).some((a) => a.author?.orcid?.includes(ORCID)))
		.filter(
			(c) =>
				!isSelfAuthored(
					(c.authorships ?? []).map((a) => a.author?.display_name ?? ''),
					AUTHOR
				)
		)
		.filter((c) => {
			const pair = `${normDoi(c.doi)}>${normDoi(match.record.doi)}`;
			const key = EXCLUDED_CITATIONS.has(normDoi(c.doi)) ? normDoi(c.doi) : pair;
			const reason = EXCLUDED_CITATIONS.get(key);
			if (reason) excluded.add(key);
			return !reason;
		})
		.map((c) => ({
			authors: (c.authorships ?? [])
				.map((a) => a.author?.display_name)
				.filter((n) => n && !CORPORATE.test(n)),
			year: c.publication_year,
			title: cleanTitle(c.title),
			source: c.primary_location?.source?.display_name ?? undefined,
			url: c.doi ?? undefined,
			// Grouping inputs, stripped before the entry reaches the report.
			doi: normDoi(c.doi),
			type: c.type,
			container: c.primary_location?.raw_source_name ?? '',
			refs: c.referenced_works ?? [],
			known: isRecorded(c, recorded)
		}));

	const fresh = selectFreshCitations(candidates);
	for (const c of fresh) {
		delete c.doi;
		delete c.type;
		delete c.container;
		delete c.refs;
		delete c.known;
	}
	fresh.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));

	if (fresh.length) newCitations.push({ publication: match, citing: fresh });
}

// A suppression that no longer suppresses anything reads as coverage while
// hiding nothing. Say so rather than let the list rot.
for (const [doi, why] of EXCLUDED_CITATIONS) {
	if (!excluded.has(doi)) {
		console.warn(
			`[check-citations] stale EXCLUDED_CITATIONS entry ${doi} (${why}) — no longer cited`
		);
	}
}

// ---------------------------------------------------------------------------
// Pass 2 — publications missing from the site
// ---------------------------------------------------------------------------

/**
 * OpenAlex indexes a lot of noise around a real author: duplicate records,
 * corrections, and above all *reviews of* a book rather than the book itself.
 * Only flag work types that plausibly belong in the bibliography.
 */
const REPORTABLE_TYPES = new Set(['article', 'book', 'book-chapter', 'dissertation', 'report']);

/**
 * OpenAlex work ids that duplicate something already on the site.
 *
 * A journal that supplies a translated title gets indexed twice: once as the
 * record of account, carrying the DOI, and once as a bare title with no
 * identifier at all. `matchPublication` cannot join them — there is no DOI to match
 * on, and the two titles share almost no words once normalised — so the
 * duplicate is reported as a missing publication every month.
 *
 * The list lives here rather than in `src/lib/data/publications/` on purpose:
 * this is an artefact of one aggregator's deduplication, not a fact about the
 * bibliography, and the data files should not have to carry it.
 */
const KNOWN_DUPLICATES = new Map([
	[
		'W3135158559',
		"Cahiers d'études africaines' English title for hadj-cote-divoire-2018; " +
			'the French record W2789989347 is the one carrying the DOI'
	]
]);

const missing = ownWorks
	.filter((w) => REPORTABLE_TYPES.has(w.type))
	.filter((w) => !KNOWN_DUPLICATES.has(workId(w)))
	.filter((w) => !matchOf.has(w))
	.sort((a, b) => (b.publication_year ?? 0) - (a.publication_year ?? 0));

// A suppression that no longer suppresses anything is worse than none: it
// reads as coverage while hiding nothing. Say so rather than let it rot.
for (const [id, why] of KNOWN_DUPLICATES) {
	if (!ownWorks.some((w) => workId(w) === id)) {
		console.warn(
			`[check-citations] stale KNOWN_DUPLICATES entry ${id} (${why}) — no longer indexed`
		);
	}
}

// ---------------------------------------------------------------------------
// Coverage — the same question asked from the site's side
// ---------------------------------------------------------------------------

const { unattributed, toRecord, stale } = coverage;
// "Not in OpenAlex" is only an answer once every route that could have found a
// publication has answered; after a failed lookup it would be a guess.
const unindexed = byAuthor && byDoi && byId ? coverage.unindexed : null;

// ---------------------------------------------------------------------------
// Pass 3 — discovery: citations no index recorded
// ---------------------------------------------------------------------------

// The acknowledgement file (`ackEntries`, `acknowledged`) is read above the
// coverage pass, which honours its `openalex:` keys.

/**
 * Every citing work recorded anywhere in the repository.
 *
 * Global rather than per-publication, unlike the OpenAlex pass: a full-text hit
 * says that someone's book mentions this author, not which of his works it
 * cites. "Is this citing work already recorded against *any* publication" is
 * the only question the data supports.
 */
const allKnownDois = new Set();
const allKnownTitles = new Set();
const allKnownUrls = new Set();
for (const { record } of publications) {
	for (const c of record.citedBy ?? []) {
		const doi = normDoi(c.url);
		if (doi.startsWith('10.')) allKnownDois.add(doi);
		const title = titleKey(c.title);
		if (title) allKnownTitles.add(title);
		// Wikipedia mentions carry no DOI and share titles across languages, so
		// the article URL is what marks one as already recorded.
		if (c.url) allKnownUrls.add(normUrl(c.url));
	}
}

/** The author's own output, in every spelling the discovery sources might file it under. */
const localTitles = new Set();
for (const { record } of publications) {
	const title = titleKey(record.title);
	if (title) localTitles.add(title);
}
// OpenAlex often holds a translated or short-form title for the same work, and
// Google Books indexes whichever one the publisher used.
for (const w of indexedWorks) {
	const title = titleKey(w.title);
	if (title) localTitles.add(title);
}
const localIsbns = new Set(
	publications
		.map(({ record }) => String(record.isbn ?? '').replace(/[^0-9xX]/g, ''))
		.filter((i) => i.length >= 10)
);

const variants = nameVariants(AUTHOR);
const own = (hit) => isOwnWork(hit, { variants, localTitles, localIsbns });

/** A source that failed is reported as failed: partial coverage must not read as "nothing found". */
const discoveryErrors = [];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Google Books — the monograph channel.
 *
 * `country` is not optional in practice: without it the API refuses the request
 * from any IP it cannot geolocate, which on a GitHub runner is a coin flip, and
 * the error it returns (403 `unsupportedGeoLocation`) reads like a permissions
 * problem rather than a missing parameter. It selects a market, not a language,
 * so it does not narrow the search to anglophone books.
 */
const BOOKS_PAGE = 40; // API maximum
const BOOKS_MAX = 120; // three pages per name variant: enough for a name this distinctive

async function searchGoogleBooks() {
	const hits = [];
	for (const variant of variants) {
		for (let start = 0; start < BOOKS_MAX; start += BOOKS_PAGE) {
			const params = new URLSearchParams({
				q: `"${variant}"`,
				printType: 'books',
				maxResults: String(BOOKS_PAGE),
				startIndex: String(start),
				country: env.GOOGLE_BOOKS_COUNTRY || 'US'
			});
			// Keyless works at this volume; a key only raises the quota ceiling.
			if (env.GOOGLE_BOOKS_API_KEY) params.set('key', env.GOOGLE_BOOKS_API_KEY);

			const page = await getJson(`https://www.googleapis.com/books/v1/volumes?${params}`);
			const batch = normaliseGoogleBooks(page);
			hits.push(...batch);

			const total = Number(page?.totalItems) || 0;
			if (batch.length === 0 || start + BOOKS_PAGE >= total) break;
			if (start + BOOKS_PAGE >= BOOKS_MAX && total > BOOKS_MAX) {
				console.warn(
					`[check-citations] Google Books: ${total} results for "${variant}", capped at ${BOOKS_MAX}`
				);
			}
			await pause(DISCOVERY_PAUSE_MS);
		}
		await pause(DISCOVERY_PAUSE_MS);
	}
	return hits;
}

/**
 * HAL — the francophone grey-literature channel.
 *
 * The bare `q` is deliberate. HAL's Solr schema exposes a pile of field-scoped
 * aliases, an unknown one is a 400 rather than an empty result, and the default
 * already searches metadata and the full text of deposited files together —
 * which is the whole point of asking HAL. If recall ever looks low, scoping to
 * an explicit full-text field is the thing to try, but it is a narrowing.
 */
async function searchHal() {
	const hits = [];
	for (const variant of variants) {
		const params = new URLSearchParams({
			q: `"${variant}"`,
			fl: 'docid,halId_s,title_s,authFullName_s,producedDateY_i,doiId_s,uri_s,docType_s,journalTitle_s,bookTitle_s',
			rows: '100',
			sort: 'producedDateY_i desc',
			wt: 'json'
		});
		const page = await getJson(`https://api.archives-ouvertes.fr/search/?${params}`);
		hits.push(...normaliseHal(page));

		const total = Number(page?.response?.numFound) || 0;
		if (total > 100) {
			console.warn(`[check-citations] HAL: ${total} results for "${variant}", capped at 100`);
		}
		await pause(DISCOVERY_PAUSE_MS);
	}
	return hits;
}

/**
 * Wikipedia — reach rather than citation.
 *
 * `insource:` is a CirrusSearch operator that matches the wikitext itself, so a
 * quoted name finds the `{{cite book |last=Madore}}` in a reference list, which
 * a plain search of rendered article text would miss.
 */
async function searchWikipedia() {
	const hits = [];
	for (const lang of WIKIS) {
		for (const variant of variants) {
			const params = new URLSearchParams({
				action: 'query',
				list: 'search',
				srsearch: `insource:"${variant}"`,
				srnamespace: '0',
				srlimit: '50',
				format: 'json',
				formatversion: '2'
			});
			const page = await getJson(`https://${lang}.wikipedia.org/w/api.php?${params}`);
			hits.push(...normaliseWikipedia(page, lang));
			await pause(DISCOVERY_PAUSE_MS);
		}
	}
	return hits;
}

async function runSource(label, fn) {
	try {
		return await fn();
	} catch (err) {
		console.error(`[check-citations] ${label} unavailable: ${err.message}`);
		discoveryErrors.push({ label, message: err.message });
		return [];
	}
}

let freshWorks = [];
let freshMentions = [];

if (skipDiscovery) {
	console.log('[check-citations] discovery sources skipped (--skip-discovery)');
} else {
	const [books, hal, wiki] = [
		await runSource('Google Books', searchGoogleBooks),
		await runSource('HAL', searchHal),
		await runSource('Wikipedia', searchWikipedia)
	];

	freshWorks = selectFreshWorks([...books, ...hal], {
		knownDois: allKnownDois,
		knownTitles: allKnownTitles,
		acknowledged,
		own
	});
	freshMentions = selectFreshMentions(wiki, { acknowledged, knownUrls: allKnownUrls });

	console.log(
		`[check-citations] discovery: ${books.length} Google Books + ${hal.length} HAL raw → ${freshWorks.length} lead(s); ` +
			`${wiki.length} Wikipedia raw → ${freshMentions.length} mention(s)`
	);

	// As with the two suppression lists above: an acknowledgement that no longer
	// matches anything reads as coverage while hiding nothing.
	const seenKeys = new Set([...books, ...hal, ...wiki].map((h) => h.key));
	if (discoveryErrors.length === 0) {
		for (const [key, why] of Object.entries(ackEntries)) {
			// The OpenAlex and Wikidata passes report their own stale keys.
			if (key.startsWith('openalex:') || key.startsWith('wikidata:')) continue;
			if (!seenKeys.has(key)) {
				console.warn(
					`[check-citations] stale acknowledgement ${key} (${why}) — no longer returned by its source`
				);
			}
		}
	}
}

// ---------------------------------------------------------------------------
// Pass 4 — Wikidata: the citation graph as `cites work` (P2860)
// ---------------------------------------------------------------------------

/**
 * Wikidata holds a citation on the citing work's item, and the site records
 * that item's QID on the `citedBy` entry, so each checks the other: a citation
 * on Wikidata that no entry records is news (whoever added it: a WikiCite bot,
 * a reader, an earlier run of the wikicite skill), and an entry whose item does
 * not cite the work is a link to add on Wikidata. Both graphs are asked, since
 * scholarly works moved to their own endpoint in 2025. Like discovery, a
 * failure here degrades the report rather than failing it. Dismissals share
 * the discovery acknowledgement file, keyed `wikidata:Q…`.
 */
const wikidataErrors = [];
const recordQids = publications.map(({ record }) => record.wikidataId).filter(Boolean);
const wikidataRows = [];
for (const endpoint of skipWikidata ? [] : WIKIDATA_ENDPOINTS) {
	try {
		const { results } = await fetchJson(endpoint, {
			method: 'POST',
			headers: {
				Accept: 'application/sparql-results+json',
				'Content-Type': 'application/x-www-form-urlencoded',
				'User-Agent': 'frederickmadore.com citation-watch (https://www.frederickmadore.com/)'
			},
			body: new URLSearchParams({ query: citationQuery(recordQids) }).toString(),
			timeoutMs: REQUEST_TIMEOUT_MS * 2,
			label: 'check-citations'
		});
		wikidataRows.push(...citationRows(results.bindings));
	} catch (err) {
		wikidataErrors.push({ label: new URL(endpoint).hostname, message: err.message });
	}
}
const wikidata = compareWikidataCitations(
	publications.map(({ record }) => record),
	wikidataRows,
	acknowledged
);
const fileByRecord = new Map(publications.map((p) => [p.record, p.file]));
// With a graph missing, absence proves nothing: report only what was found.
const wikidataComplete = !skipWikidata && !wikidataErrors.length;
const wikidataUnlinked = wikidataComplete ? wikidata.unlinked : [];
if (wikidataComplete)
	for (const key of wikidata.staleAcks)
		console.warn(
			`[check-citations] stale acknowledgement ${key} (${ackEntries[key]}) — no longer cites anything on Wikidata`
		);
console.log(
	skipWikidata
		? '[check-citations] Wikidata skipped (--skip-wikidata)'
		: `[check-citations] Wikidata${wikidataComplete ? '' : ' (incomplete)'}: ${wikidataRows.length} citation link(s) → ${wikidata.unknown.length} not on the site, ` +
				`${wikidataUnlinked.length} recorded but not linked; ${wikidata.entries - wikidata.withoutQid} of ${wikidata.entries} entries carry a QID`
);

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const findings = {
	newCitations,
	missing,
	unattributed,
	toRecord,
	stale,
	freshWorks,
	freshMentions,
	wikidataUnknown: wikidata.unknown,
	wikidataUnlinked: wikidataUnlinked.map((entry) => ({
		...entry,
		file: fileByRecord.get(entry.record)
	})),
	lookupErrors,
	discoveryErrors,
	wikidataErrors,
	unindexed
};

const report = renderCitationReport({
	orcid: ORCID,
	openAlexAuthor: OPENALEX_AUTHOR,
	findings,
	totals: {
		works: indexedWorks,
		publications: publications.length,
		matched: new Set(matchOf.values()).size,
		routes: {
			orcid: byOrcid.length,
			author: byAuthor?.length ?? null,
			dois: byDoi ? doisFound.size : null,
			siteDois: siteDois.length,
			ids: byId?.length ?? null,
			siteIds: siteIds.length
		},
		wikidata: {
			withQid: wikidata.entries - wikidata.withoutQid,
			entries: wikidata.entries,
			// One graph of the two is not a total.
			links: wikidataComplete
				? new Set(wikidataRows.map((r) => `${r.citing}>${r.cited}`)).size
				: null
		}
	}
});
if (reportPath) writeFileSync(reportPath, report, 'utf8');

const totalNew = newCitations.reduce((n, e) => n + e.citing.length, 0);
console.log(`\n${report}`);
console.log(
	hasFindings(findings)
		? `[check-citations] ${totalNew} new citation(s), ${missing.length} missing publication(s), ` +
				`${unattributed.length} misattributed, ${toRecord.length} id(s) to record, ${stale.length} stale id(s), ` +
				`${freshWorks.length} full-text lead(s), ${freshMentions.length} Wikipedia mention(s), ` +
				`${wikidata.unknown.length} Wikidata citation(s) not on the site, ${wikidataUnlinked.length} to link on Wikidata.`
		: '[check-citations] Up to date.'
);
