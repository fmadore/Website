import type { CitationContextSet } from '#lib/types/index.ts';

// Full run of 28 December 2026 (see src/lib/types/citationContext.ts).
export const lutteTerrorismeSalafismeBeninTogo2022Contexts: CitationContextSet = {
	id: 'lutte-terrorisme-salafisme-benin-togo-2022',
	model: 'Claude Sonnet 5.6',
	extracted: '2026-12-28',
	contexts: [
		{ citing: 'Q141708256', language: 'fr', status: 'unread' },
		{
			citing: 'Q123192226',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'De plus, si la dimension religieuse ne peut être occultée et doit être prise au sérieux, les risques d’une sécuritisation de l’islam et d’une instrumentalisation politique de la répression sont réels dans des contextes de pression autoritaire, comme au Togo et au Bénin.',
					page: '54',
					citedAs: 'note 7'
				}
			]
		},
		{
			citing: 'Q123502317',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Au Bénin, les évidences disponibles laissent croire à la présence de groupes extrémistes violents. Dans tous les cas, ces groupes traversent régulièrement les trois départements (Alibori, Atacora et Borgou), disposent de moyens logistiques, et ont développé des liens avec des individus au Bénin (de Bruijne, 2021 ; Madore, 2022).',
					page: '60',
					citedAs: 'Madore, 2022'
				}
			]
		},
		{
			citing: 'Q140971720',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'While this is no recent phenomenon (see Driel 1999), there has been an increase in violent incidents during the last few years in northern Benin (Madore 2022), including a growing risk of violent ‘extremist spillovers’ (Bruijne 2021).',
					citedAs: 'Madore 2022'
				}
			]
		},
		{ citing: 'Q141697087', language: 'fr', status: 'bibliography-only' },
		{ citing: 'Q141697074', language: 'fr', status: 'bibliography-only' }
	]
};
