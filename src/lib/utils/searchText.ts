/**
 * Shared comparison form for the francophone corpus; never changes stored
 * labels. Case, diacritics and typographic apostrophes fold away, every dash is
 * read as the keyboard's hyphen, so "1970-2023" finds "1970–2023", and the
 * ligatures NFD leaves whole are spelled out (`œ` → `oe`, `æ` → `ae`, `ß` →
 * `ss`), so "oeuvre" finds "Œuvre". A German umlaut is not respelled: NFD
 * already folds `ö` to `o`, and respelling it `oe` would stop "Schonfeld"
 * finding "Schönfeld".
 */
export function normalizeSearchText(value: string): string {
	return value
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/[‘’ʼ′]/g, "'")
		.replace(/[\u2010-\u2015\u2212]/g, '-')
		.toLowerCase()
		.replace(/œ/g, 'oe')
		.replace(/æ/g, 'ae')
		.replace(/ß/g, 'ss');
}

export function searchTerms(query: string): string[] {
	return normalizeSearchText(query).split(/\s+/).filter(Boolean);
}

/**
 * The index search's reading of a query: whitespace-separated terms, except
 * that a run in double quotes (straight or typographic) is one phrase, matched
 * as written with its inner whitespace collapsed. `"religious authority" togo`
 * is two needles. A quote left open runs to the end of the query; a stray
 * quote inside a bare term is dropped rather than searched for, since no field
 * prints one in the place a reader would type it.
 */
export function parseSearchQuery(query: string): string[] {
	const folded = normalizeSearchText(query).replace(/[“”„«»]/g, '"');
	const needles: string[] = [];
	for (const match of folded.matchAll(/"([^"]*)(?:"|$)|([^\s"]+)/g)) {
		const needle = (match[1] ?? match[2] ?? '').trim().replace(/\s+/g, ' ');
		if (needle) needles.push(needle);
	}
	return needles;
}

/**
 * One row's searchable text, folded once. Fields are joined by a newline and
 * each field's own whitespace collapses to single spaces, so a phrase can
 * match across the words of one field but never across the boundary between
 * two (a needle never holds a newline).
 */
export function searchHaystack(fields: readonly string[]): string {
	return fields
		.map((field) => normalizeSearchText(field).replace(/\s+/g, ' ').trim())
		.filter(Boolean)
		.join('\n');
}

/** A term or phrase of a query, folded, and how it must stand in the text. */
export interface Needle {
	text: string;
	/** A short word counts only as a word of its own; anything else matches anywhere. */
	wholeWord: boolean;
}

const inWord = (character: string | undefined) =>
	character !== undefined && /[\p{L}\p{N}]/u.test(character);

/** Whether `[start, end)` is a word of its own, or that word's plural ("LLMs"). */
function standsAlone(text: string, start: number, end: number): boolean {
	if (inWord(text[start - 1])) return false;
	return !inWord(text[end]) || (text[end] === 's' && !inWord(text[end + 1]));
}

/** Where the needle next occurs in folded text, or -1. */
export function indexOfNeedle(text: string, needle: Needle, from = 0): number {
	let at = text.indexOf(needle.text, from);
	while (needle.wholeWord && at !== -1 && !standsAlone(text, at, at + needle.text.length)) {
		at = text.indexOf(needle.text, at + 1);
	}
	return at;
}

/** How often the needle occurs in folded text. */
export function countNeedle(text: string, needle: Needle): number {
	let count = 0;
	for (
		let at = indexOfNeedle(text, needle);
		at !== -1;
		at = indexOfNeedle(text, needle, at + needle.text.length)
	) {
		count += 1;
	}
	return count;
}

/**
 * The short words the texts hold, folded, that a query has to find whole: every
 * word of two letters, and those of three printed mostly in capitals (`ocr`,
 * `zmo`). Of three, the acronyms alone: "art" and "mus" are also the start of
 * the longer word a reader is still typing.
 */
export function shortWordsIn(texts: Iterable<string>): Set<string> {
	const found = new Set<string>();
	const capitals = new Map<string, number>();
	for (const text of texts) {
		for (const [word] of text.matchAll(/[\p{L}\p{N}]+/gu)) {
			if (word.length < 2 || word.length > 3) continue;
			const folded = normalizeSearchText(word);
			if (word.length === 2) found.add(folded);
			else capitals.set(folded, (capitals.get(folded) ?? 0) + (/^\p{Lu}+$/u.test(word) ? 1 : -1));
		}
	}
	for (const [word, balance] of capitals) if (balance > 0) found.add(word);
	return found;
}

/**
 * The query's terms, each marked with how it must stand. A few letters turn up
 * inside ordinary words: read anywhere, "AI" was in "maintain" and
 * "contemporain", and matched 188 of the 229 records. `shortWords` is read only
 * for a term short enough to be one.
 */
export function toNeedles(
	terms: readonly string[],
	shortWords: () => ReadonlySet<string>
): Needle[] {
	return terms.map((text) => ({
		text,
		wholeWord: /^\p{L}{2,3}$/u.test(text) && shortWords().has(text)
	}));
}

/** Every needle of the query occurs in the haystack (AND); a blank query matches all. */
export function haystackMatches(haystack: string, needles: readonly Needle[]): boolean {
	return needles.every((needle) => indexOfNeedle(haystack, needle) !== -1);
}

/** Every query term (or quoted phrase) must occur somewhere in the searchable fields. */
export function matchesSearchTerms(fields: readonly string[], query: string): boolean {
	const needles = toNeedles(parseSearchQuery(query), () => shortWordsIn(fields));
	return haystackMatches(searchHaystack(fields), needles);
}
