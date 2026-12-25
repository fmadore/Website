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
 * Letters are kept in every script: cut to a–z, a title in Arabic reduced to
 * nothing, so two of them compared equal and a new one passed for recorded.
 */
export const normTitle = (value) =>
	String(value ?? '')
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();

/**
 * `normTitle` for a title as another database holds it: publisher markup is
 * stripped first, and compatibility forms (ligatures, full-width) fold
 * together. Key the site's own title the same way when comparing the two: the
 * keys of one title can differ between the two functions.
 */
export const titleKey = (value) =>
	cleanTitle(value)
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();
