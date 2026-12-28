import type { CitationContextSet } from '#lib/types/index.ts';

// Full run of 28 December 2026 (see src/lib/types/citationContext.ts).
export const islamBurkinaFasoCollection2021Contexts: CitationContextSet = {
	id: 'islam-burkina-faso-collection-2021',
	model: 'Claude Sonnet 5.6',
	extracted: '2026-12-28',
	contexts: [
		{
			citing: 'Q120042160',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: "Cette question ouvre les sciences sociales à de nouveaux univers de connaissances nécessitant une réadaptation des approches méthodologiques. À cet effet, le projet de mise en place de base de données digitales initié par Frédérick Madore (2021) – portant sur la numérisation des vidéos inédites, de textes écrits de la presse généraliste, des images d'intérêts scientifiques – semble être un début de réponse à ces défis.",
					citedAs: 'Madore (2021)'
				}
			]
		},
		{
			citing: 'Q123928021',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'In general, archives remain scattered due to financial constraints, lack of research support and inconsistent approaches to cultural policies. Therefore, some archives in Europe have greater holdings of materials from Africa than collections and libraries on the African continent (Madore 7–8).',
					page: '5',
					citedAs: 'Madore 7–8'
				}
			]
		},
		{
			citing: 'Q131747431',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'De nombreuses expériences dans différents pays africains anglophones sont inspirantes et plusieurs méthodes de réusages des archives sont désormais admises et répandues (Marzo et Gomez-Perez, 2020 ; Madore, 2021 ; Zeitlyn, 2022).',
					citedAs: 'Madore, 2021'
				}
			]
		},
		{
			citing: 'Q122948173',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'Quite interestingly, if users want to understand the copyright or the licence for the digitized material, they would have to read the article Madore wrote in French in 2021.',
					page: '326',
					citedAs: 'note 3'
				},
				{
					text: 'The article mentioned above also retraces the genealogy of the project, and having such a text somewhere on the website would also be beneficial for future researchers.',
					page: '326'
				}
			]
		},
		{
			citing: 'Q126191736',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'The site features a large collection of articles from the African media, including Burkinabe sources, from 1996 onward. It complements the Omeka platform, which provides free access to more than seven thousand articles from the mainstream media, including items dealing with Muslims in Burkina Faso dating as far back as the 1970s and some one thousand issues of publications produced by various Burkinabe Islamic associations, most of which are out of print.',
					citedAs: 'note 231'
				},
				{
					text: 'For more information on this project, launched by Frédérick Madore, see Frédérick Madore, “La Collection Islam Burkina Faso: promesses et défis des humanités numériques <https://doi.org/10.51185/journals/rhca.2021.e610>,” Revue d’Histoire Contemporaine de l’Afrique (December 2021).',
					citedAs: 'note 231',
					inNote: true
				}
			]
		}
	]
};
