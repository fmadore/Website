import type { CitationContextSet } from '#lib/types/index.ts';

// Full run of 28 December 2026 (see src/lib/types/citationContext.ts).
export const religiousActorsDigitalEra2017Contexts: CitationContextSet = {
	id: 'religious-actors-digital-era-2017',
	model: 'Claude Sonnet 5.6',
	extracted: '2026-12-28',
	contexts: [
		{
			citing: 'Q141697081',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Ces travaux interrogent les modalités d’inscription de l’islam dans les médias numériques et analysent « les nouvelles pratiques, idées et sociabilités religieuses inspirées du Web qui ont émergé progressivement » (Millet-Mouity et Madore, 2017 : 11).',
					page: '132',
					citedAs: 'Millet-Mouity et Madore, 2017 : 11'
				}
			]
		},
		{
			citing: 'Q113519391',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'Although religious authorities are generally middle-aged men, online social media allows other profiles to acquire a certain religious legitimacy (see Millet-Mouity & Madore 2018, p. 14).',
					page: '67',
					citedAs: 'Millet-Mouity & Madore 2018, p. 14'
				}
			]
		},
		{ citing: 'Q126191823', language: 'en', status: 'unread' },
		{
			citing: 'Q115606103',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'La performance discursive qui émerge des néo-pentecôtismes médiatiques connaît plusieurs formats (Millet-Mouity 2018, 11-12).',
					citedAs: 'Millet-Mouity 2018, 11-12'
				},
				{
					text: 'À la différence des quelques travaux ayant pour objets les (néo-) pentecôtismes africains à l’heure du numérique (Millet-Mouity 2018, 11-12 ; Kaboré 2018, 23-35 ; Gosselin 2018, 71-86, Pype 2018, 135-144), nous nous intéressons à l’ethos des registres discursifs des récits du pasteur Jonas, particulièrement celui affiché dans son témoignage audiovisuel.',
					citedAs: 'Millet-Mouity 2018, 11-12'
				}
			]
		},
		{
			citing: 'Q142346709',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Je me contenterai donc de proposer quelques références parmi les plus marquantes : Berrou et Mellet 2020 ; Berrou ,Combarnous, Eekhout 2018 ; Grätz (2013) ; Kiyindou, Anaté et Capo-Chichi 2015 ; Millet-Mouity et Madore 2017 ; Rivron 2018.',
					citedAs: 'note 17',
					inNote: true
				}
			]
		}
	]
};
