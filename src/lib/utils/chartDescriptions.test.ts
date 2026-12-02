import { describe, it, expect } from 'vitest';
import { describeStack } from './chartDescriptions';

describe('describeStack', () => {
	it('counts the layers and names the busiest year', () => {
		expect(
			describeStack(
				'Publications per year by type',
				[
					{ label: '2013', value: 2 },
					{ label: '2016', value: 6 },
					{ label: '2026', value: 3 }
				],
				[
					{ label: 'Book', value: 2 },
					{ label: 'Journal article', value: 6 },
					{ label: 'Blog post', value: 3 },
					{ label: 'Report', value: 0 }
				],
				{ singular: 'publication', plural: 'publications' }
			)
		).toBe(
			'Publications per year by type, 2013 to 2026, in 4 types. Largest: Journal article, 6; Blog post, 3; Book, 2. Busiest year: 2016, 6 publications.'
		);
	});

	it('takes the item noun from its caller', () => {
		expect(
			describeStack(
				'Talks per year by type',
				[
					{ label: '2019', value: 4 },
					{ label: '2020', value: 1 }
				],
				[
					{ label: 'Lecture', value: 3 },
					{ label: 'Poster', value: 2 }
				],
				{ singular: 'talk', plural: 'talks' }
			)
		).toBe(
			'Talks per year by type, 2019 to 2020, in 2 types. Largest: Lecture, 3; Poster, 2. Busiest year: 2019, 4 talks.'
		);
	});
});
