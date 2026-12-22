import { allCommunicationSummaries } from '#lib/data/communications/summaries.ts';
import { institutionNames, talkPeopleNames } from '#lib/server/networkNames.ts';
import type { PageServerLoad } from './$types';

/** The page computes its charts itself; only the registries stay here. */
export const load: PageServerLoad = () => ({
	peopleNames: talkPeopleNames(allCommunicationSummaries),
	institutionNames: institutionNames(allCommunicationSummaries)
});
