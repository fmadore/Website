import type { Person } from '#lib/types/person.ts';

export const person: Person = {
	id: 'katrin-langewiesche',
	name: 'Katrin Langewiesche',
	affiliations: [
		{
			institution: 'Johannes Gutenberg University Mainz',
			years: [2019],
			confidence: 'uncertain',
			sources: [
				{
					url: 'https://github.com/fmadore/Website/blob/250c6bce6209ccaee96e7c136251a969bfc97ae8/src/lib/data/communications/panels/asa-2019.ts#L41',
					label: 'Event record (this site’s data)',
					quote:
						"name: 'Katrin Langewiesche', affiliation: 'Johannes Gutenberg University of Mainz'"
				}
			],
			institutionId: 'johannes-gutenberg-university-mainz',
			reviewNote:
				'Affiliation appears in the existing website record; the original event programme or an independent source for this event year has not been inspected.'
		}
	]
};
