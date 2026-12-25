/**
 * Pure helpers for parsing and formatting person-name strings
 * (authors, editors). Shared by metaTags, citation and BibTeX code.
 */
import type { Contributor } from '#lib/types/contributor.ts';
import {
	getContributorName,
	getContributorNames,
	isPersonContributor
} from '#lib/utils/contributor.ts';

/**
 * A word that belongs to the family name after it: any lowercase one ("van
 * Zaanen", "de Bruijn"), and the Arabic article, which bylines write with a
 * capital ("El Matine").
 */
const FAMILY_NAME_PARTICLE = /^(?:\p{Ll}[\p{L}'’-]*|El|Al)$/u;

/**
 * Family names of several words that look like a middle name and a last one.
 * Each is here because the publishers of its bearer's work file it so. A list
 * rather than a field on the record: the same people recur, and the editors of
 * a book are plain text.
 */
const COMPOUND_FAMILY_NAMES = [
	'Audet Gosselin',
	'Bello Adamou',
	'Ngue Um',
	'Pérouse de Montclos',
	'Thandayan Viswajith'
];

/**
 * Converts "First Last" to "Last, First" format for citation managers (Zotero).
 * Names already in "Last, First" format are returned as-is, and so is an
 * organisation's, which has no family name to file under.
 */
export function toLastFirstFormat(contributor: Contributor): string {
	const name = getContributorName(contributor);
	if (name.includes(',') || !isPersonContributor(contributor)) return name;
	const { first, last } = parseAuthorName(contributor);
	return first ? `${last}, ${first}` : name;
}

/**
 * Splits a comma/and-separated name string into individual trimmed names.
 *
 * "and" separates only as a whole word, so the names that contain it
 * (Diomandé, Alexander, Rolland) stay whole, and a serial comma (", and") is
 * one separator rather than leaving "and" glued to the last name. The one
 * splitter for every consumer — citations, BibTeX, meta tags, JSON-LD, the
 * publication author facet — so they can never disagree about who a
 * co-edited volume's editors are.
 */
export function splitNames(names: string): string[] {
	return names
		.split(/\s*,\s*(?:and\s+)?|\s+and\s+/)
		.map((name) => name.trim())
		.filter(Boolean);
}

/** Marker standing in for the names an et al. collapse skipped over. */
const ELISION = '…';

/** Options for {@link joinNames}. Defaults produce "A, B and C". */
export interface JoinNamesOptions {
	/** Separator between all names except before the last one (default `", "`). */
	separator?: string;
	/** Conjunction placed before the last of two or more names (default `" and "`). */
	conjunction?: string;
	/**
	 * Serial (Oxford) comma: for three or more names, keep the separator in
	 * front of the conjunction (`"A, B, and C"` instead of `"A, B and C"`).
	 */
	serialComma?: boolean;
	/**
	 * Collapse to an et al. form when there are more names than this
	 * (e.g. `2` renders one or two names in full, three or more as et al.).
	 */
	maxBeforeEtAl?: number;
	/**
	 * How many names to print ahead of "et al." once the list collapses
	 * (default `1` — `"First et al."`). Clamped so at least one name is
	 * always hidden, since printing every name before an "et al." would lie.
	 * Only read when `maxBeforeEtAl` is set.
	 */
	namesBeforeEtAl?: number;
	/**
	 * A name that must survive the collapse. Used for the site owner, so a
	 * collective paper never appears in his own bibliography under other
	 * people's names alone. If it sits past the printed window, the window is
	 * extended: `"A, B, …, Madore et al."`.
	 * Only read when `maxBeforeEtAl` is set.
	 */
	mustInclude?: string;
}

/**
 * Parameterised name-list joiner shared by the citation, CV and compact
 * display formatters. Each caller supplies its own style config; outputs
 * intentionally differ per citation style.
 */
export function joinNames(
	contributors: readonly Contributor[],
	options: JoinNamesOptions = {}
): string {
	const names = getContributorNames(contributors);
	const {
		separator = ', ',
		conjunction = ' and ',
		serialComma = false,
		maxBeforeEtAl,
		namesBeforeEtAl = 1,
		mustInclude
	} = options;
	if (!names || names.length === 0) return '';
	if (names.length === 1) return names[0]!;
	if (maxBeforeEtAl !== undefined && names.length > maxBeforeEtAl) {
		const window = Math.min(Math.max(namesBeforeEtAl, 1), names.length - 1);
		const anchor = mustInclude ? names.indexOf(mustInclude) : -1;
		if (anchor >= window) {
			// The anchor sits past the window: keep the opening names, mark the
			// gap, then print the anchor. A trailing anchor hides nothing after
			// itself, so it closes the list rather than taking an "et al.".
			const head = [...names.slice(0, Math.max(window - 1, 1)), ELISION, names[anchor]!];
			const joined = head.join(separator);
			return anchor === names.length - 1 ? joined : `${joined} et al.`;
		}
		return `${names.slice(0, window).join(separator)} et al.`;
	}
	const head = names.slice(0, -1).join(separator);
	const connector =
		serialComma && names.length > 2 ? `${separator.trimEnd()}${conjunction}` : conjunction;
	return `${head}${connector}${names[names.length - 1]}`;
}

/**
 * Compact author display for list/panel cards: single name as-is,
 * two names joined with "and", three or more collapsed to "First et al.".
 */
export function formatAuthorsCompact(authors: readonly Contributor[]): string {
	if (!authors) return '';
	return joinNames(authors, { maxBeforeEtAl: 2 });
}

/**
 * Threshold at which a byline collapses to et al., and how many names it
 * keeps when it does. Set so every ordinary co-authored piece (the corpus
 * tops out at three names) still prints in full, and only genuinely
 * collective work — a two-dozen-signatory position paper — collapses.
 */
export const ET_AL_MAX_AUTHORS = 4;
const ET_AL_NAMES_SHOWN = 3;

/**
 * Byline formatter for long author lists. Up to {@link ET_AL_MAX_AUTHORS}
 * names print in full ("A, B and C"); beyond that the list collapses to the
 * leading names plus "et al." — with `mustInclude` (normally the site owner)
 * held in view wherever it falls in the running order.
 */
export function formatAuthorsWithEtAl(
	authors: readonly Contributor[] | undefined,
	options: { max?: number; shown?: number; mustInclude?: string } = {}
): string {
	if (!authors) return '';
	const { max = ET_AL_MAX_AUTHORS, shown = ET_AL_NAMES_SHOWN, mustInclude } = options;
	return joinNames(authors, {
		maxBeforeEtAl: max,
		namesBeforeEtAl: shown,
		mustInclude
	});
}

/**
 * Parses an author name into first/last parts for COinS metadata.
 * Handles both "Last, First" and "First Last" formats. The family name is a
 * listed compound one, else the last word with its particles.
 */
export function parseAuthorName(contributor: Contributor): { first?: string; last?: string } {
	const author = getContributorName(contributor).trim();
	if (author.includes(',')) {
		const [last, first] = author.split(',').map((s) => s.trim());
		return { first, last };
	}
	const compound = COMPOUND_FAMILY_NAMES.find((family) => author.endsWith(` ${family}`));
	if (compound) {
		return { first: author.slice(0, -compound.length).trim(), last: compound };
	}
	const parts = author.split(/\s+/);
	if (parts.length < 2) return { last: author };
	// The first word is always a given name, whatever it looks like.
	let start = parts.length - 1;
	while (start > 1 && FAMILY_NAME_PARTICLE.test(parts[start - 1]!)) start--;
	return { first: parts.slice(0, start).join(' '), last: parts.slice(start).join(' ') };
}
