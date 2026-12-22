/**
 * The keys one work is matched on across databases: its DOI and its title.
 *
 * Every script that compares the bibliography with someone else's record of it
 * (OpenAlex, Wikidata, Zotero, HAL) goes through these, so two of them cannot
 * disagree about whether two spellings are one work.
 */
import { cleanTitle } from './citation-text.mjs';

/** Anchored to the host, so an address that merely mentions doi.org is not one. */
const DOI_URL = /^https?:\/\/(?:dx\.)?doi\.org\//i;

export const isDoiUrl = (value) => DOI_URL.test(value ?? '');

/** A DOI without its resolver or `doi:` prefix, lowercased. Empty when there is none. */
export const normDoi = (value) =>
	String(value ?? '')
		.trim()
		.replace(DOI_URL, '')
		.replace(/^doi:\s*/i, '')
		.toLowerCase();

/**
 * A title as the bibliography's own languages spell it, normalised hard: strip
 * diacritics (French titles are half this corpus), drop punctuation, collapse
 * whitespace. Comparing raw strings would miss "Côte d'Ivoire" vs "Cote d
 * Ivoire" and every curly-vs-straight apostrophe.
 *
 * Latin script only: a title in Arabic reduces to nothing, which its callers
 * treat as "no title to compare". For works in any script, use `titleKey`.
 */
export const normTitle = (value) =>
	String(value ?? '')
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();

/**
 * A title in whatever script it is written in, after publisher markup is
 * stripped: Wikidata labels a work in Arabic or Russian as readily as in
 * French, so letters are kept by Unicode class rather than cut to a–z, and
 * compatibility forms (ligatures, full-width) fold together.
 */
export const titleKey = (value) =>
	cleanTitle(value)
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();
