import { citedReferences } from '#lib/server/references.ts';
import { researchProjectPage } from '#lib/server/researchProjectPage.ts';
import type { PageServerLoad } from './$types';

/** The dossier's rows, and the reference-index entries its prose cites. */
export const load: PageServerLoad = (event) => ({
	...citedReferences(event),
	...researchProjectPage('youth-womens-islamic-activism-cote-divoire-burkina-faso')
});
