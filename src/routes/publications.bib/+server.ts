import type { RequestHandler } from '@sveltejs/kit';
import { publicationsByDate } from '#lib/data/publications/index.ts';
import { generateBibtex } from '#lib/utils/bibtexGenerator.ts';

/**
 * Every publication's BibTeX record in one file, newest first. The index links
 * it as "Download BibTeX", and cuts a filtered export out of the same document
 * (`selectBibtexEntries`), so a selection carries exactly the records the
 * per-publication `/publications/<id>.bib` files do.
 */
export const prerender = true;

export const GET: RequestHandler = () =>
	new Response(`${publicationsByDate.map(generateBibtex).join('\n\n')}\n`, {
		headers: { 'Content-Type': 'application/x-bibtex; charset=utf-8' }
	});
