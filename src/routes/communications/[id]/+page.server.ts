import { relatedItems } from '#lib/server/relatedItems.ts';
import { researchProjectPath } from '#lib/data/research/index.ts';
import { allCommunications, communicationsByDate } from '#lib/data/communications/index.ts';
import { allPeople } from '#lib/data/people/index.ts';
import { buildCommunicationJsonLd } from '#lib/utils/entityJsonLd.ts';
import { loadEntityDetail } from '#lib/utils/entityPageLoader.ts';
import { titleLangAttr } from '#lib/utils/languageUtils.ts';
import type { PageServerLoad } from './$types';

const peopleById = new Map(allPeople.map((person) => [person.id, person]));

/** Every communication gets a page — see the note in publications/[id]/+page.server.ts. */
export const entries = () => allCommunications.map(({ id }) => ({ id }));

export const load: PageServerLoad = ({ params }) => {
	const { entity: communication, jsonLdString } = loadEntityDetail({
		id: params.id,
		find: (id) => allCommunications.find((comm) => comm.id === id),
		buildJsonLd: (record) => buildCommunicationJsonLd(record, { peopleById }),
		notFound: 'Communication not found'
	});

	return {
		communication,
		jsonLdString,
		// Each card sets `lang` on a non-English title (WCAG 3.1.2).
		relatedInProject: relatedItems(communicationsByDate, communication).map((item) => ({
			...item,
			titleLang: titleLangAttr(allCommunications.find((comm) => comm.id === item.id)?.language)
		})),
		projectPath: researchProjectPath(communication.project)
	};
};
