import type { CitationContextSet } from '#lib/types/index.ts';

// Pilot run of 12 October 2026, and the full run of 28 December (see src/lib/types/citationContext.ts).
export const islamUniversityCampusesCoteDivoire2023Contexts: CitationContextSet = {
	id: 'islam-university-campuses-cote-divoire-2023',
	model: 'Claude Haiku 5.5',
	extracted: '2026-10-12',
	contexts: [
		{
			citing: 'Q141697091',
			language: 'id',
			status: 'quoted',
			passages: [
				{
					text: 'para ulama sejak awal sudah menegaskan bahwa terorisme tidak memiliki legitimasi dalam Islam.',
					page: '242',
					citedAs: 'note 27'
				}
			]
		},
		{
			citing: 'Q142564852',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Les Indiens et Pakistanais parlaient l’anglais et l’ourdou, langue traditionnelle indienne et pakistanaise. Pourtant, les langues d’expression de l’islam en Côte d’Ivoire sont le malinké et le français (Madore et Binaté, 2023) qui sont couramment parlées dans les milieux musulmans ivoiriens.',
					page: '572',
					citedAs: 'Madore et Binaté, 2023'
				}
			]
		},
		{
			citing: 'Q140912844',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'La langue officielle en Inde et au Pakistan est l’anglais, auquel s’ajoutent les langues employées par les prédicateurs – l’hindi, l’ourdou et l’arabe. Or, ces langues sont largement méconnues des musulmans ivoiriens, chez qui le malinké et le français priment (Miran & Oyewolé 2015 ; Madore & Binaté 2023) et parmi lesquels les arabisants locaux sont rares (Koné 2012).',
					citedAs: 'Madore & Binaté 2023'
				}
			]
		},
		{
			citing: 'Q121125890',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'The few ethnographic studies on Muslim student organizations illustrate the often gender-specific constructions of Muslim subjectivity and personal responsibility that these groups articulate, constructions that are fuelled by and feed into intergenerational conflicts over notions of respectability, propriety and religious authority.',
					page: '247',
					citedAs: 'note 17'
				}
			]
		}
	]
};
