import { buildSearchDocument } from '#lib/server/searchIndex.ts';
import { SEARCH_SECTIONS } from '#lib/utils/siteSearch.ts';
import type { PageServerLoad } from './$types';

/** How many records each section holds; the records arrive with `/search.json`. */
export const load: PageServerLoad = () => {
	const { entries } = buildSearchDocument();
	return {
		total: entries.length,
		sections: SEARCH_SECTIONS.map((section) => ({
			...section,
			count: entries.filter((entry) => entry.section === section.key).length
		}))
	};
};
