/**
 * Cuts a selection out of `/publications.bib`.
 *
 * The publications index does not hold what a BibTeX record needs (its
 * summaries drop the abstract), so a filtered export downloads the whole
 * prerendered document and keeps the entries the list shows, in the list's
 * order. Entries are keyed on the publication id, which is their citation key.
 */

/** An entry's opening, `@article{some-id,`, with the `%` comment lines above it. */
const ENTRY_START = /^(?:%[^\n]*\n)*@[a-z]+\{([^,\s]+),/gim;

export function selectBibtexEntries(document: string, ids: readonly string[]): string {
	const starts = [...document.matchAll(ENTRY_START)];
	const entries = new Map(
		starts.map((match, i) => [
			match[1],
			document.slice(match.index, starts[i + 1]?.index ?? document.length).trim()
		])
	);
	const selected = ids.map((id) => {
		const entry = entries.get(id);
		// A short file would look complete: fail, and the caller offers the full one.
		if (!entry) throw new Error(`No BibTeX entry for "${id}"`);
		return entry;
	});
	return `${selected.join('\n\n')}\n`;
}
