import { allPublications } from '#lib/data/publications/index.ts';
import { publicationPeopleNames } from '#lib/server/networkNames.ts';
import type { PageServerLoad } from './$types';

/** The page computes its charts itself; only the people registry stays here. */
export const load: PageServerLoad = () => ({
	peopleNames: publicationPeopleNames(allPublications)
});
