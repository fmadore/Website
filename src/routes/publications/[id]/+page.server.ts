import { relatedItems } from '#lib/server/relatedItems.ts';
import { researchProjectPath } from '#lib/data/research/index.ts';
import { allGrants } from '#lib/data/grants/index.ts';
import { allPeople } from '#lib/data/people/index.ts';
import { keyTermsByPublication } from '#lib/data/analysis/keyTerms.generated.ts';
import { allPublications, publicationsByDate } from '#lib/data/publications/index.ts';
import { buildPublicationJsonLd, resolvePublicationJsonLdType } from '#lib/utils/entityJsonLd.ts';
import { publicationGrants } from '#lib/utils/grants.ts';
import { loadEntityDetail } from '#lib/utils/entityPageLoader.ts';
import { titleLangAttr } from '#lib/utils/languageUtils.ts';
import { siteUrl } from '#lib/utils/siteHelpers.ts';
import type { Publication } from '#lib/types/index.ts';
import type { PageServerLoad } from './$types';

const peopleById = new Map(allPeople.map((person) => [person.id, person]));

/** The MonetaryGrant nodes this record names, by their `@id` on the project page. */
function publicationFundingIds(publication: Publication): string[] {
	const path = researchProjectPath(publication.project);
	if (!path) return [];
	const pageUrl = siteUrl(path);
	return publicationGrants(publication, allGrants).map((grant) => `${pageUrl}#grant-${grant.id}`);
}

/**
 * Enumerate every publication for the prerenderer.
 *
 * Without this, SvelteKit only prerenders the ids it can reach by crawling
 * links, and the index page builds its list on the client — so an item linked
 * from nowhere else silently shipped no page while `sitemap.xml`, which is
 * generated from the dataset, still advertised its URL. `npm run check:prerender`
 * guards the invariant.
 */
export const entries = () => allPublications.map(({ id }) => ({ id }));

export const load: PageServerLoad = ({ params }) => {
	const { entity: publication, jsonLdString } = loadEntityDetail({
		id: params.id,
		find: (id) => allPublications.find((p) => p.id === id),
		buildJsonLd: (record) =>
			buildPublicationJsonLd(record, {
				peopleById,
				fundingIds: publicationFundingIds(record)
			}),
		notFound: 'Publication not found'
	});

	return {
		publication,
		jsonLdString,
		// The JSON-LD @type, which the FAIR Signposting `type` link repeats.
		schemaType: resolvePublicationJsonLdType(publication),
		// Each card sets `lang` on a non-English title (WCAG 3.1.2).
		relatedInProject: relatedItems(publicationsByDate, publication).map((item) => ({
			...item,
			titleLang: titleLangAttr(allPublications.find((p) => p.id === item.id)?.language)
		})),
		projectPath: researchProjectPath(publication.project),
		// This work's own terms: the projection holds those of every analysed work.
		keyTerms: keyTermsByPublication[publication.id] ?? []
	};
};
