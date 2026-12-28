import type { CitationContextSet } from '#lib/types/index.ts';

// Full run of 28 December 2026 (see src/lib/types/citationContext.ts).
export const salafismCoteIvoireMande2017Contexts: CitationContextSet = {
	id: 'salafism-cote-ivoire-mande-2017',
	model: 'Claude Sonnet 5.6',
	extracted: '2026-12-28',
	contexts: [
		{ citing: 'Q141776469', language: 'fr', status: 'unread' },
		{ citing: 'Q142346628', language: 'fr', status: 'unread' },
		{
			citing: 'Q140913766',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Nombre d’imams utilisent la sono pour « visibiliser » l’implantation de leur mosquée, et simultanément pour servir leurs intérêts personnels et ceux de leur groupe ou de leur communauté (Madore 2017 ; Coulibaly 2016 ; Guibléhon 2014 ; Miran 2000).',
					citedAs: 'Madore 2017'
				}
			]
		},
		{
			citing: 'Q123192203',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Il y a cependant lieu de préciser que, loin d’être des acteurs engagés dans la crise identitaire ivoirienne, les représentants de l’Islam ivoirien (plus particulièrement les sunnites) se sont abstenus de prendre part aux débats médiatiques qui ont marqués la décennie 1990-2000, préférant davantage se focaliser sur le prosélytisme. Dès lors, ils n’ont pas pris de position à l’égard de la question de l’ivoirité qui stigmatisait les populations du Nord, ni pris part aux querelles partisanes enclenchées dans le sillage de la crise politique qui opposa les prétendants à la succession d’Houphouët-Boigny.',
					page: '248',
					citedAs: 'note 1'
				}
			]
		}
	]
};
