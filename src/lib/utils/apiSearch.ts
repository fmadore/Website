import type { ApiItem as Item, DatasetName } from '#lib/apiContract.ts';

/**
 * Search over the static JSON API (`/api/*.json`).
 *
 * Shared by the two agent surfaces that read those documents: the MCP server in
 * `mcp/` (over HTTP, from Node) and the WebMCP tools in `webmcp.ts` (same-origin,
 * from the page). One matcher, one set of searched fields and one result shape,
 * so the same question asked through either gets the same answer.
 *
 * In-memory matching over a few hundred records. No index, no fuzzy library:
 * the whole corpus is ~300 items, so a linear scan costs less than the
 * machinery to avoid it would. Matching is accent-insensitive because the
 * corpus is largely francophone — a query for "cote d'ivoire" has to reach
 * "Côte d'Ivoire".
 */

import { tagAlias } from '#lib/data/tagVocabulary.ts';
import {
	countNeedle,
	indexOfNeedle,
	normalizeSearchText as normalise,
	searchTerms,
	shortWordsIn,
	toNeedles
} from '#lib/utils/searchText.ts';
export { normalise };

/**
 * The datasets a search tool scans, and the fields its free text reaches. They
 * include every name and venue the site's own index search reads
 * (`publicationSearchFields`, `communicationSearchFields`), since a field
 * missing here is a false "No matches"; `apiSearch.test.ts` checks it over the
 * records.
 */
export const SEARCH_FIELDS = {
	publications: [
		'title',
		'abstract',
		'authors',
		'tags',
		'journal',
		'book',
		'proceedingsTitle',
		'conferenceName',
		'encyclopediaTitle',
		'series',
		'publisher',
		'university',
		'editors'
	],
	communications: [
		'title',
		'abstract',
		'authors',
		'conference',
		'panelTitle',
		'participants',
		'papers',
		'location',
		'country',
		'tags'
	],
	activities: ['title', 'description', 'content', 'tags']
} as const satisfies Partial<Record<DatasetName, readonly string[]>>;

/** Fields whose match counts double in every dataset. */
export const WEIGHTED_FIELDS = ['title'] as const;

/**
 * Page size of the search tools, on both surfaces. Ten compact rows answer
 * most questions; fifty is the most a page may hold before a caller should
 * narrow the query instead.
 */
export const SEARCH_DEFAULT_LIMIT = 10;
export const SEARCH_MAX_LIMIT = 50;

/** What an empty page says, so the caller knows how to widen the search. */
export const NO_MATCH_HINT = 'No matches. Try fewer words, drop a filter, or widen the years.';

/** Flatten any nested value into searchable text. */
function textOf(value: unknown): string {
	if (typeof value === 'string') return value;
	if (typeof value === 'number' || typeof value === 'boolean') return String(value);
	if (Array.isArray(value)) return value.map(textOf).join(' ');
	if (value && typeof value === 'object') return Object.values(value).map(textOf).join(' ');
	return '';
}

/** A field's values: each element of a list, or the one value. */
function valuesOf(value: unknown): string[] {
	return Array.isArray(value) ? value.map(textOf) : [textOf(value)];
}

/** Concatenate the given fields of an item into one normalised haystack. */
function haystack(item: Item, fields: readonly string[]): string {
	return normalise(fields.map((field) => textOf(item[field])).join(' '));
}

export interface SearchOptions {
	/** Free-text query. Every whitespace-separated term must appear somewhere. */
	query?: string;
	/** Fields scanned for the query. */
	fields: readonly string[];
	/** Fields whose match counts double — normally the title. */
	weighted?: readonly string[];
	/**
	 * Loose filters: the item's field must contain the value ("activism" finds
	 * "Student Activism"). A tag may also be asked for by an alias: "AI" finds
	 * "Artificial Intelligence".
	 */
	filters?: Record<string, string | undefined>;
	/**
	 * Exact filters: the item's field, or one element of it, must equal the
	 * value. For closed vocabularies, where containment misleads: "article" is
	 * inside "bulletin-article", and "Niger" inside "Nigeria".
	 */
	exact?: Record<string, string | undefined>;
	yearFrom?: number;
	yearTo?: number;
	limit?: number;
	offset?: number;
}

export interface SearchResult {
	/** The page of results, capped by `limit`. */
	hits: Item[];
	/** How many items matched in total, so the caller can say "25 of 60". */
	total: number;
}

/** An inverted range matches nothing, which would read as a gap in the record. */
export function assertYearRange(yearFrom: number | undefined, yearTo: number | undefined): void {
	if (yearFrom !== undefined && yearTo !== undefined && yearFrom > yearTo)
		throw new Error('"year_from" must be on or before "year_to".');
}

/**
 * Filter and rank. When the query has more than one term, items whose weighted
 * fields hold the whole query as a phrase come first: someone who types a title
 * wants that work, not a longer record whose abstract repeats its words. Within
 * each tier, items are scored by how often the query terms occur, with hits in
 * the weighted fields counted twice; ties keep the dataset's own order, which is
 * already newest-first. A short word ("AI") has to be found whole, in the query
 * and in a loose filter alike (`toNeedles`).
 */
export function search(items: Item[], options: SearchOptions): SearchResult {
	const {
		query,
		fields,
		weighted = [],
		filters = {},
		exact = {},
		yearFrom,
		yearTo,
		limit = SEARCH_DEFAULT_LIMIT,
		offset = 0
	} = options;
	assertYearRange(yearFrom, yearTo);

	let shortWords: ReadonlySet<string> | undefined;
	const read = [...new Set([...fields, ...Object.keys(filters)])];
	const needlesOf = (terms: string[]) =>
		toNeedles(
			terms,
			() =>
				(shortWords ??= shortWordsIn(
					items.flatMap((item) => read.map((field) => textOf(item[field])))
				))
		);

	const terms = searchTerms(query ?? '');
	const needles = needlesOf(terms);
	const phrase = terms.length > 1 ? terms.join(' ') : '';
	const loose = Object.entries(filters).flatMap(([field, wanted]) => {
		if (wanted === undefined || wanted === '') return [];
		const names = field === 'tags' ? [wanted, tagAlias(wanted)] : [wanted];
		return [{ field, names: needlesOf(names.map(normalise)) }];
	});

	const scored: Array<{ item: Item; phrase: boolean; score: number; index: number }> = [];

	items.forEach((item, index) => {
		if (typeof item.year === 'number') {
			if (yearFrom !== undefined && item.year < yearFrom) return;
			if (yearTo !== undefined && item.year > yearTo) return;
		}

		for (const { field, names } of loose) {
			const text = haystack(item, [field]);
			if (!names.some((name) => indexOfNeedle(text, name) !== -1)) return;
		}

		for (const [field, wanted] of Object.entries(exact)) {
			if (wanted === undefined || wanted === '') continue;
			const target = normalise(wanted);
			if (!valuesOf(item[field]).some((value) => normalise(value) === target)) return;
		}

		if (needles.length === 0) {
			scored.push({ item, phrase: false, score: 0, index });
			return;
		}

		const body = haystack(item, fields);
		const title = haystack(item, weighted);

		let score = 0;
		for (const needle of needles) {
			const inBody = countNeedle(body, needle);
			if (inBody === 0) return; // every term must appear
			score += inBody + countNeedle(title, needle);
		}
		const inTitle = phrase !== '' && title.replace(/\s+/g, ' ').includes(phrase);
		scored.push({ item, phrase: inTitle, score, index });
	});

	scored.sort(
		(a, b) => Number(b.phrase) - Number(a.phrase) || b.score - a.score || a.index - b.index
	);
	return {
		hits: scored.slice(offset, offset + limit).map((entry) => entry.item),
		total: scored.length
	};
}

// ---------------------------------------------------------------------------
// Result shaping.
//
// Search returns one compact row per hit rather than whole records: a caller
// that wants everything follows up with the matching `get_*` tool, and
// returning 25 full publication records instead would spend a large part of
// the context window on fields nobody asked for.
// ---------------------------------------------------------------------------

export interface StructuredSummary {
	id: string;
	title: string;
	type?: string;
	year?: number;
	venue?: string;
	url?: string;
}

export interface StructuredSearchResult {
	total: number;
	count: number;
	offset: number;
	items: StructuredSummary[];
	has_more: boolean;
	next_offset?: number;
	/** Present on an empty result: how to widen the search. */
	hint?: string;
}

/**
 * Where a record appeared or took place, for the one-line row both renderings
 * of a search page print: the work or event that hosts it before the body that
 * published it.
 */
export function venueOfItem(item: Item): string | undefined {
	const venue =
		item.journal ??
		item.book ??
		item.proceedingsTitle ??
		item.encyclopediaTitle ??
		item.conference ??
		(item.type === 'working-paper' ? item.series : undefined) ??
		item.publisher ??
		item.university ??
		item.years;
	return typeof venue === 'string' ? venue : undefined;
}

/**
 * The value records file a project under, from whatever a caller calls it.
 *
 * Publications and talks carry the project's `projectName`, which is not always
 * the title the project list shows ("… and AI in …" against "… and Artificial
 * Intelligence in …"). A project's whole title or id gives its `projectName`; a
 * part of some `projectName`, which records could match, is passed on unchanged;
 * otherwise the project whose title or id contains it supplies its own.
 */
export function resolveProjectName(projects: Item[], wanted: string): string {
	const target = normalise(wanted.trim());
	if (!target) return wanted;
	const named = (matches: (name: string) => boolean) =>
		projects.find((project) =>
			[project.title, project.shortTitle, project.id].some(
				(name) => typeof name === 'string' && matches(normalise(name))
			)
		)?.projectName;
	const partial = projects.some(({ projectName }) =>
		normalise(String(projectName ?? '')).includes(target)
	);
	const name =
		named((name) => name === target) ??
		(partial ? undefined : named((name) => name.includes(target)));
	return typeof name === 'string' ? name : wanted;
}

export function summariseStructured(
	items: Item[],
	total: number,
	offset = 0
): StructuredSearchResult {
	const summaries = items.map((item) => {
		const venue = venueOfItem(item);
		return {
			id: item.id,
			title: item.title ?? item.id,
			...(typeof item.type === 'string' ? { type: item.type } : {}),
			...(typeof item.year === 'number' ? { year: item.year } : {}),
			...(venue ? { venue } : {}),
			...(typeof item.url === 'string' ? { url: item.url } : {})
		};
	});
	const nextOffset = offset + items.length;

	return {
		total,
		count: items.length,
		offset,
		items: summaries,
		has_more: nextOffset < total,
		...(nextOffset < total ? { next_offset: nextOffset } : {}),
		...(total === 0 ? { hint: NO_MATCH_HINT } : {})
	};
}

/** No record has the id asked for, as against a dataset that could not be read. */
export class RecordNotFoundError extends Error {}

/**
 * Look up one record by id, with a message that helps the caller recover: the
 * ids that contain (or are contained in) the one asked for, or else the search
 * tool that lists valid ones.
 */
export function findRecord(items: Item[], dataset: DatasetName, id: string): Item {
	const item = items.find((candidate) => candidate.id === id);
	if (item) return item;

	const suggestions = items
		.filter((candidate) => candidate.id.includes(id) || id.includes(candidate.id))
		.slice(0, 5)
		.map((candidate) => candidate.id);

	throw new RecordNotFoundError(
		`No ${dataset} record with id "${id}".` +
			(suggestions.length > 0
				? ` Did you mean: ${suggestions.join(', ')}?`
				: ` Use the matching search or list tool to find valid ids.`)
	);
}
