import type { Person } from '#lib/types/person.ts';

export const person: Person = {
	id: 'issouf-binate',
	name: 'Issouf Binaté',
	affiliations: [
		{
			institution: 'Université Alassane Ouattara',
			years: [2023],
			confidence: 'verified',
			sources: [
				{
					url: 'https://github.com/fmadore/Website/blob/250c6bce6209ccaee96e7c136251a969bfc97ae8/static/images/communications/poster-launch-IWAC-hero.webp',
					label: 'Contemporaneous event poster',
					quote: 'Issouf Binaté (Université Alassane Ouattara, Côte d’Ivoire)'
				}
			],
			institutionId: 'universite-alassane-ouattara',
			reviewNote: 'Affiliation read directly from the ZMO launch poster dated 9 November 2023.'
		}
	]
};
