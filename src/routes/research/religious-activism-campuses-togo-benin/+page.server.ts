import { researchProjectPage } from '#lib/server/researchProjectPage.ts';
import type { PageServerLoad } from './$types';

/** The dossier's rows: this project's record, grants, publications and talks. */
export const load: PageServerLoad = () =>
	researchProjectPage('religious-activism-campuses-togo-benin');
