import type { Person } from '#lib/types/person.ts';

export const person: Person = {
	id: 'jessica-mabaso',
	name: 'Jessica Mabaso',
	affiliations: [
		{
			institution: 'South African Centre for Digital Language Resources (SADiLaR)',
			years: [2025],
			confidence: 'uncertain',
			sources: [
				{
					url: 'https://github.com/fmadore/Website/blob/250c6bce6209ccaee96e7c136251a969bfc97ae8/src/lib/data/communications/panels/ecas-2025.ts#L72',
					label: 'Event record (this site’s data)',
					quote:
						"name: 'Jessica Mabaso',\n\t\t\t\t\taffiliation: 'South African Centre for Digital Language Resources'"
				}
			],
			reviewNote:
				'Affiliation appears in the existing website record; the original event programme or an independent source for this event year has not been inspected.'
		}
	]
};
