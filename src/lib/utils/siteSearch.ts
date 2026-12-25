/**
 * The site-wide search (`/search`): the shape of the index it reads and the
 * matcher that reads it.
 *
 * `/search.json` is built from the datasets (`#lib/server/searchIndex.ts`) and
 * downloaded by the search page alone. Queries follow the index pages' rule
 * (`searchText.ts`): every word must occur, quoted words are one phrase, case
 * and accents do not count, and a short word ("AI") is matched whole.
 */
import {
	countNeedle,
	haystackMatches,
	indexOfNeedle,
	normalizeSearchText,
	parseSearchQuery,
	searchHaystack,
	shortWordsIn,
	toNeedles,
	type Needle
} from './searchText.ts';

/** The sections a result is filed under, in the order the page prints them. */
export const SEARCH_SECTIONS = [
	{ key: 'research', label: 'Research projects', path: '/research' },
	{ key: 'publications', label: 'Publications', path: '/publications' },
	{ key: 'talks', label: 'Talks & events', path: '/conference-activity' },
	{ key: 'activities', label: 'Activities', path: '/activities' },
	{ key: 'digital-humanities', label: 'DH & software', path: '/digital-humanities' },
	{ key: 'teaching', label: 'Teaching', path: '/teaching' },
	{ key: 'cv', label: 'Grants & awards', path: '/cv' }
] as const;

export type SearchSection = (typeof SEARCH_SECTIONS)[number]['key'];

/** One record, as the index carries it: plain text, already typeset. */
export interface SearchEntry {
	section: SearchSection;
	/** Site path of the page the record is on. */
	path: string;
	title: string;
	/** BCP 47 tag of the title, when it is not English. */
	lang?: string;
	/** The hanging key: a year or a span. */
	when: string;
	/** What kind of record it is ("Journal article"). */
	kind: string;
	/** The line under the title: who, where. */
	byline?: string;
	/** What the search reads but a row does not print, one field per item. */
	text: string[];
}

export interface SearchDocument {
	entries: SearchEntry[];
}

/** A run of text, marked where the query matched. */
export interface TextRun {
	text: string;
	hit: boolean;
}

export interface SearchHit {
	entry: SearchEntry;
	title: TextRun[];
	byline: TextRun[];
	/** The passage that matched, when the title and byline do not show the match. */
	snippet: TextRun[];
}

export interface SearchIndex {
	size: number;
	/** The matching records, best first. */
	search: (query: string) => SearchEntry[];
	/**
	 * A result as its row prints it, the query's words marked. Finding a passage
	 * folds the record's text character by character, some thirty times the cost
	 * of ranking it, so this is for the rows on screen, never the whole result.
	 */
	show: (entry: SearchEntry, query: string) => SearchHit;
}

/** Characters of context printed either side of a match. */
const SNIPPET_BEFORE = 70;
const SNIPPET_AFTER = 130;

/**
 * The text folded for comparison, with the span in the original of each folded
 * character: folding can lengthen a string (`œ` → `oe`) or shorten it, so a
 * match's offsets are not the original's.
 */
function foldWithPositions(text: string): { folded: string; starts: number[]; ends: number[] } {
	let folded = '';
	const starts: number[] = [];
	const ends: number[] = [];
	let index = 0;
	for (const character of text) {
		const form = normalizeSearchText(character);
		folded += form;
		const end = index + character.length;
		for (let i = 0; i < form.length; i++) {
			starts.push(index);
			ends.push(end);
		}
		// A mark that folds away (a combining accent) stays with its letter.
		if (form === '' && ends.length > 0) ends[ends.length - 1] = end;
		index = end;
	}
	return { folded, starts, ends };
}

/** Where the needles occur in the text, as merged `[start, end)` spans. */
function matchSpans(text: string, needles: readonly Needle[]): [number, number][] {
	const { folded, starts, ends } = foldWithPositions(text);
	const spans: [number, number][] = [];
	for (const needle of needles) {
		const { length } = needle.text;
		// Half a ligature marks the whole of it: "o" is in "œ", which has no half.
		for (
			let i = indexOfNeedle(folded, needle);
			i !== -1;
			i = indexOfNeedle(folded, needle, i + length)
		) {
			spans.push([starts[i]!, ends[i + length - 1]!]);
		}
	}
	spans.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const merged: [number, number][] = [];
	for (const [start, end] of spans) {
		const last = merged.at(-1);
		if (last && start <= last[1]) last[1] = Math.max(last[1], end);
		else merged.push([start, end]);
	}
	return merged;
}

/** The text cut into plain and matching runs. */
export function markMatches(text: string, needles: readonly Needle[]): TextRun[] {
	const runs: TextRun[] = [];
	let last = 0;
	for (const [start, end] of matchSpans(text, needles)) {
		if (start > last) runs.push({ text: text.slice(last, start), hit: false });
		runs.push({ text: text.slice(start, end), hit: true });
		last = end;
	}
	if (last < text.length) runs.push({ text: text.slice(last), hit: false });
	return runs;
}

/** The first field holding a needle, cut to a line around it at word boundaries. */
function snippetFor(entry: SearchEntry, needles: readonly Needle[]): TextRun[] {
	for (const field of entry.text) {
		const first = matchSpans(field, needles)[0];
		if (!first) continue;
		let start = Math.max(0, first[0] - SNIPPET_BEFORE);
		let end = Math.min(field.length, first[1] + SNIPPET_AFTER);
		if (start > 0) {
			const space = field.indexOf(' ', start);
			if (space !== -1 && space < first[0]) start = space + 1;
		}
		if (end < field.length) {
			const space = field.lastIndexOf(' ', end);
			if (space >= first[1]) end = space;
		}
		const cut = `${start > 0 ? '… ' : ''}${field.slice(start, end)}${end < field.length ? ' …' : ''}`;
		return markMatches(cut, needles);
	}
	return [];
}

/**
 * Folds the index once, then answers queries over it. Results come best first:
 * titles holding the whole query as typed, then titles holding every word, then
 * by how often the words occur; ties keep the index's order, newest first.
 */
export function createSearchIndex(entries: readonly SearchEntry[]): SearchIndex {
	const printed = (entry: SearchEntry) => [
		entry.title,
		entry.byline ?? '',
		entry.when,
		entry.kind,
		...entry.text
	];
	const rows = entries.map((entry) => ({
		entry,
		title: searchHaystack([entry.title]),
		all: searchHaystack(printed(entry))
	}));
	let shortWords: ReadonlySet<string> | undefined;
	const needlesOf = (query: string) =>
		toNeedles(
			parseSearchQuery(query),
			() => (shortWords ??= shortWordsIn(entries.flatMap(printed)))
		);

	return {
		size: rows.length,
		search(query) {
			const needles = needlesOf(query);
			if (needles.length === 0) return [];
			const phrase = needles.map(({ text }) => text).join(' ');
			return rows
				.filter(({ all }) => haystackMatches(all, needles))
				.map((row, order) => {
					const inTitle = needles.filter(
						(needle) => indexOfNeedle(row.title, needle) !== -1
					).length;
					const wholeQuery = needles.length === 1 || row.title.includes(phrase);
					const tier = inTitle < needles.length ? 0 : wholeQuery ? 2 : 1;
					const score = needles.reduce(
						(sum, needle) => sum + countNeedle(row.all, needle),
						inTitle * 5
					);
					return { entry: row.entry, tier, score, order };
				})
				.sort((a, b) => b.tier - a.tier || b.score - a.score || a.order - b.order)
				.map(({ entry }) => entry);
		},
		show(entry, query) {
			const needles = needlesOf(query);
			const shown = searchHaystack([entry.title, entry.byline ?? '']);
			return {
				entry,
				title: markMatches(entry.title, needles),
				byline: markMatches(entry.byline ?? '', needles),
				snippet: haystackMatches(shown, needles) ? [] : snippetFor(entry, needles)
			};
		}
	};
}
