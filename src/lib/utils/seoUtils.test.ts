import { describe, it, expect } from 'vitest';
import {
	createPublicationSEODescription,
	createPublicationSEOKeywords,
	createCommunicationSEODescription,
	createCommunicationSEOKeywords,
	createActivitySEODescription,
	createActivitySEOKeywords,
	recordPageTitle,
	TITLE_MAX_LENGTH,
	truncateTitle
} from './seoUtils';
import { author } from '#lib/data/siteConfig.ts';
import type { Publication } from '#lib/types/publication.ts';
import type { Communication } from '#lib/types/communication.ts';
import type { Activity } from '#lib/types/activity.ts';

// Minimal fixtures: cast through `unknown` (same style as jsonLdSchemas.test.ts)
// so tests can omit or blank out required fields the builders guard against.
const pub = (over: Record<string, unknown>): Publication =>
	({
		id: 'sample',
		type: 'article',
		title: 'Sample Title',
		year: 2021,
		...over
	}) as unknown as Publication;

const act = (over: Record<string, unknown>): Activity =>
	({
		id: 'sample',
		title: 'Sample Activity',
		date: '1 January 2024',
		dateISO: '2024-01-01',
		year: 2024,
		description: '',
		...over
	}) as unknown as Activity;

const comm = (over: Record<string, unknown>): Communication =>
	({
		id: 'sample',
		type: 'conference',
		title: 'Sample Talk',
		year: 2023,
		...over
	}) as unknown as Communication;

describe('createPublicationSEODescription', () => {
	it('front-loads "Label: Title" and appends the venue sentence when it fits', () => {
		const result = createPublicationSEODescription(
			pub({
				type: 'book',
				title: 'Islam and Politics',
				publisher: 'Brill',
				placeOfPublication: 'Leiden',
				year: 2021
			})
		);
		expect(result).toBe('Book: Islam and Politics. Published in Brill, Leiden, 2021.');
	});

	it('uses the journal as venue for articles', () => {
		const result = createPublicationSEODescription(
			pub({ type: 'article', title: 'Salafism in Benin', journal: 'Islamic Africa', year: 2019 })
		);
		expect(result).toBe('Journal article: Salafism in Benin. Published in Islamic Africa, 2019.');
	});

	it('uses the containing book as the venue for chapters', () => {
		const result = createPublicationSEODescription(
			pub({ type: 'chapter', title: 'A Chapter', book: 'An Edited Volume', year: 2020 })
		);
		expect(result).toBe('Book chapter: A Chapter. Published in An Edited Volume, 2020.');
	});

	it('names the venue of proceedings papers, bulletin articles and blog posts', () => {
		const venue = (over: Record<string, unknown>) =>
			createPublicationSEODescription(pub({ title: 'A Title', year: 2026, ...over }));
		expect(
			venue({ type: 'conference-proceedings', proceedingsTitle: 'Proceedings of JCDL' })
		).toMatch(/: A Title\. Published in Proceedings of JCDL, 2026\.$/);
		expect(venue({ type: 'bulletin-article', journal: 'ZMO Bulletin' })).toMatch(
			/: A Title\. Published in ZMO Bulletin, 2026\.$/
		);
		expect(venue({ type: 'blogpost', publisher: 'The Digital Orientalist' })).toMatch(
			/: A Title\. Published in The Digital Orientalist, 2026\.$/
		);
	});

	it('adds no second stop to a title that ends its own sentence', () => {
		const result = createPublicationSEODescription(
			pub({ type: 'article', title: 'Whose Islam?', journal: 'Africa', year: 2020 })
		);
		expect(result).toBe('Journal article: Whose Islam? Published in Africa, 2020.');
	});

	it('falls back to the compact venue when the lead is short but the full sentence overflows', () => {
		const title = 'Muslim Activism and the Politics of Belonging in Francophone West Africa';
		const journal = 'Journal of Religious Movements in Contemporary Francophone Africa';
		const lead = `Journal article: ${title}`;
		const sentence = `. Published in ${journal}, 2021.`;
		// Preconditions that select the compact branch:
		expect(lead.length).toBeLessThan(100);
		expect(lead.length + sentence.length).toBeGreaterThan(160);
		expect(lead.length + ` (${journal})`.length).toBeLessThanOrEqual(160);

		const result = createPublicationSEODescription(pub({ title, journal, year: 2021 }));
		expect(result).toBe(`${lead} (${journal})`);
	});

	it('drops the venue entirely when the lead is 100+ chars and the sentence overflows', () => {
		const title =
			'Religious Activism on University Campuses in Togo and Benin: A Longitudinal Study of Muslim and Christian Student Associations';
		const journal = 'Journal of Religious Movements in Contemporary Francophone Africa';
		const lead = `Journal article: ${title}`;
		expect(lead.length).toBeGreaterThanOrEqual(100);
		expect(lead.length + `. Published in ${journal}, 2021.`.length).toBeGreaterThan(160);

		const result = createPublicationSEODescription(pub({ title, journal, year: 2021 }));
		expect(result).toBe(lead);
	});

	it('fills remaining space with the abstract when the description is under 120 chars', () => {
		const result = createPublicationSEODescription(
			pub({
				type: 'book',
				title: 'Islam in Benin',
				publisher: 'Brill',
				year: 2021,
				abstract: 'Examines Muslim student activism on university campuses.'
			})
		);
		expect(result).toBe(
			'Book: Islam in Benin. Published in Brill, 2021. Examines Muslim student activism on university campuses.'
		);
	});

	it('skips abstract previews of 20 chars or fewer', () => {
		const result = createPublicationSEODescription(
			pub({
				type: 'book',
				title: 'Islam in Benin',
				publisher: 'Brill',
				year: 2021,
				abstract: 'Too short.'
			})
		);
		expect(result).toBe('Book: Islam in Benin. Published in Brill, 2021.');
	});

	it('caps the description at 160 chars via smart truncation', () => {
		const title =
			'An Extremely Long Publication Title That Keeps Going On and On About Muslim Politics, ' +
			'Media, and Public Religion in Francophone West Africa Since the Democratic Transitions of the Nineties';
		const result = createPublicationSEODescription(pub({ title }));
		expect(result.length).toBeLessThanOrEqual(160);
		expect(result.startsWith('Journal article: An Extremely Long Publication Title')).toBe(true);
	});

	it('uses the "Label by Author" fallback when the title is empty and nothing else fits', () => {
		const result = createPublicationSEODescription(
			pub({ title: '', year: undefined, authors: ['Jane Doe'] })
		);
		expect(result).toBe('Journal article by Jane Doe');
	});
});

describe('createCommunicationSEODescription', () => {
	it('front-loads "Label: Title" and appends conference, location, country and year', () => {
		const result = createCommunicationSEODescription(
			comm({
				title: 'Salafism on Campus',
				conference: 'ECAS 2023',
				location: 'Cologne',
				country: 'Germany',
				year: 2023
			})
		);
		expect(result).toBe(
			'Conference paper: Salafism on Campus Presented at ECAS 2023, Cologne, Germany, 2023.'
		);
	});

	it('skips the country when the location already contains it, and skips location equal to conference', () => {
		const withCountryInLocation = createCommunicationSEODescription(
			comm({
				title: 'Salafism on Campus',
				conference: 'ECAS 2023',
				location: 'Cologne, Germany',
				country: 'Germany',
				year: 2023
			})
		);
		expect(withCountryInLocation).toBe(
			'Conference paper: Salafism on Campus Presented at ECAS 2023, Cologne, Germany, 2023.'
		);

		const locationEqualsConference = createCommunicationSEODescription(
			comm({ title: 'A Talk', conference: 'RSA Panel', location: 'RSA Panel', year: 2020 })
		);
		expect(locationEqualsConference).toBe('Conference paper: A Talk Presented at RSA Panel, 2020.');
	});

	// Podcast was missing from the untyped register and fell to the fallback.
	it('labels a podcast as a podcast episode', () => {
		const result = createCommunicationSEODescription(
			comm({ type: 'podcast', title: 'On Archives', year: 2022 })
		);
		expect(result).toBe('Podcast episode: On Archives Presented at 2022.');
	});

	it('labels unknown types as "Academic presentation"', () => {
		const result = createCommunicationSEODescription(
			comm({ type: 'unknown' as Communication['type'], title: 'On Archives', year: 2022 })
		);
		expect(result).toBe('Academic presentation: On Archives Presented at 2022.');
	});

	it('falls back to the compact " at <conference>" when the full sentence overflows a short lead', () => {
		const title = 'Muslim Activism and the Politics of Belonging in Francophone West Africa';
		const conference = 'European Conference on African Studies and Digital Humanities';
		const lead = `Conference paper: ${title}`;
		const sentence = ` Presented at ${conference}, 2023.`;
		// Preconditions that select the compact branch:
		expect(lead.length).toBeLessThan(100);
		expect(lead.length + sentence.length).toBeGreaterThan(160);
		expect(lead.length + ` at ${conference}`.length).toBeLessThanOrEqual(160);

		const result = createCommunicationSEODescription(comm({ title, conference, year: 2023 }));
		expect(result).toBe(`${lead} at ${conference}`);
	});

	it('fills remaining space with the abstract when the description is under 120 chars', () => {
		const result = createCommunicationSEODescription(
			comm({
				title: 'On Archives',
				conference: 'ECAS 2023',
				year: 2023,
				abstract: 'A talk about digitised newspaper corpora in West Africa.'
			})
		);
		expect(result).toBe(
			'Conference paper: On Archives Presented at ECAS 2023, 2023. A talk about digitised newspaper corpora in West Africa.'
		);
	});

	it('uses the fallback string when the title is empty and there is no context', () => {
		const result = createCommunicationSEODescription(
			comm({
				title: '',
				type: undefined,
				conference: undefined,
				location: undefined,
				country: undefined,
				year: undefined,
				authors: ['Jane Doe']
			})
		);
		expect(result).toBe('Academic presentation by Jane Doe');
	});
});

describe('truncateTitle', () => {
	it('returns short titles unchanged', () => {
		expect(truncateTitle('Islam in Benin')).toBe('Islam in Benin');
	});

	// The colon cut gave 19 groups of pages one <title> between them.
	it('keeps the subtitle of a title within the cap', () => {
		const title = 'Religious Activism: Muslim Students and State Politics in Togo and Benin';
		expect(truncateTitle(title)).toBe(title);
		const french = 'Sécularisme et islam : les associations musulmanes du Burkina Faso';
		expect(truncateTitle(french)).toBe(french);
	});

	it('lets a title through whole up to TITLE_MAX_LENGTH', () => {
		const title = 'x'.repeat(TITLE_MAX_LENGTH);
		expect(truncateTitle(title)).toBe(title);
	});

	it('cuts an outlier at a word boundary with one ellipsis, within the cap', () => {
		const title =
			'Beyond Keywords: Training-Free Entity Linking for Research Metadata via Cross-Lingual Retrieval Consensus and Many More Words';
		const cut = truncateTitle(title);
		expect(cut.length).toBeLessThanOrEqual(TITLE_MAX_LENGTH);
		expect(cut).toBe(
			'Beyond Keywords: Training-Free Entity Linking for Research Metadata via Cross-Lingual Retrieval Consensus and…'
		);
		expect(cut.match(/…/g)).toHaveLength(1);
	});

	it('strands no space or punctuation before the ellipsis', () => {
		expect(truncateTitle('Sécularisme et islam : les associations', 22)).toBe(
			'Sécularisme et islam…'
		);
	});

	it('hard-truncates when no acceptable word boundary exists', () => {
		expect(truncateTitle('A'.repeat(60), 50)).toBe('A'.repeat(49) + '…');
	});

	it('honours a custom maxLength', () => {
		expect(truncateTitle('one two three four', 10)).toBe('one two…');
	});
});

describe('recordPageTitle', () => {
	const title = 'Beyond Keywords: Training-Free Entity Linking for Multilingual Research Metadata';

	it('gives a publication the bare title and the site name', () => {
		expect(recordPageTitle('publication', title)).toBe(`${title} | ${author.name}`);
	});

	it('qualifies a talk by family and month, so the same talk given twice differs', () => {
		expect(recordPageTitle('talk', title, '2026-03-04')).toBe(
			`${title} | Talk, March 2026 | ${author.name}`
		);
		expect(recordPageTitle('talk', title, '2026-06-29')).toBe(
			`${title} | Talk, June 2026 | ${author.name}`
		);
		expect(recordPageTitle('talk', title, '2026')).toBe(`${title} | Talk, 2026 | ${author.name}`);
		expect(recordPageTitle('talk', title)).toBe(`${title} | Talk | ${author.name}`);
	});

	it('qualifies an activity post', () => {
		expect(recordPageTitle('activity', title)).toBe(`${title} | Activity | ${author.name}`);
	});

	it('gives a talk, its paper and its activity post three different titles', () => {
		const titles = new Set([
			recordPageTitle('publication', title),
			recordPageTitle('talk', title, '2026-11-06'),
			recordPageTitle('activity', title)
		]);
		expect(titles.size).toBe(3);
	});
});

// The blocks below lock representative per-entity outputs so future refactors
// of the shared config-driven builders can be verified against exact strings.

describe('createActivitySEODescription', () => {
	it('uses a 50+ char description as-is, with no call to action', () => {
		const description = 'A hands-on workshop on mapping Islamic associations in Benin.';
		const result = createActivitySEODescription(act({ type: 'workshop', description }));
		expect(result).toBe(description);
	});

	it('synthesizes a publication lead when the description is too short', () => {
		const result = createActivitySEODescription(
			act({ type: 'publication', title: 'New Article Out', description: 'Short.' })
		);
		expect(result).toBe('Publication (2024): New Article Out');
	});

	it('synthesizes a research-grant lead for grants', () => {
		const result = createActivitySEODescription(act({ type: 'grant' }));
		expect(result).toBe('Research grant (2024): Sample Activity');
	});

	it('uses the "<label> from <title>" form for conference-like types', () => {
		const result = createActivitySEODescription(act({ type: 'conference', title: 'ECAS 2025' }));
		expect(result).toBe('Conference paper from ECAS 2025 (2024)');
	});

	it('falls back to "Academic update" for unknown types', () => {
		const result = createActivitySEODescription(act({ type: 'something-else' }));
		expect(result).toBe('Academic update (2024): Sample Activity');
	});

	// The three types the untyped register lacked fell to "Academic update".
	it.each([
		['career', 'Career news (2024): Sample Activity'],
		['presentation', 'Presentation (2024): Sample Activity'],
		['podcast', 'Podcast episode (2024): Sample Activity']
	])('labels a %s activity from the register', (type, expected) => {
		expect(createActivitySEODescription(act({ type }))).toBe(expected);
	});

	it('appends up to two subject-matter tags as "Topics:" when they fit', () => {
		const description = 'An extended report on recent fieldwork among Muslim student associations.';
		const result = createActivitySEODescription(
			act({ description, tags: ['Islam in Benin', 'West Africa press', 'Other topic'] })
		);
		expect(result).toBe(`${description} Topics: Islam in Benin, West Africa press.`);
	});

	it('caps overlong descriptions at 160 chars via smart truncation', () => {
		const description =
			'A very long activity description that keeps going on about newspapers, archives, ' +
			'digitisation pipelines, computational text analysis, and the many collaborations ' +
			'that made the work possible across several West African countries.';
		const result = createActivitySEODescription(act({ description }));
		expect(result.length).toBeLessThanOrEqual(160);
		expect(result.startsWith('A very long activity description')).toBe(true);
	});
});

describe('SEO keyword builders', () => {
	it('builds communication keywords in source order, deduped, with static academic terms', () => {
		const result = createCommunicationSEOKeywords(
			comm({
				type: 'conference',
				tags: ['Salafism'],
				authors: ['Jane Doe'],
				country: 'Benin',
				language: ['English', 'French']
			})
		);
		expect(result).toBe(
			'conference, Salafism, Jane Doe, Benin, English, French, academic presentation, ' +
				`conference paper, Islam, West Africa, digital humanities, ${author.name}`
		);
	});

	it('builds publication keywords including venue and project terms', () => {
		const result = createPublicationSEOKeywords(
			pub({
				type: 'article',
				tags: ['Benin'],
				authors: ['Jane Doe'],
				language: 'English',
				journal: 'Islamic Africa',
				project: 'IWAC'
			})
		);
		expect(result).toBe(
			'article, Benin, Jane Doe, English, Islamic Africa, academic publication, ' +
				`journal article, Islam, West Africa, digital humanities, ${author.name}, IWAC`
		);
	});

	it('builds activity keywords from the type map and caps the list at 15', () => {
		const result = createActivitySEOKeywords(
			act({ type: 'conference', tags: ['IWAC'], year: 2025, content: '<p>Full post</p>' })
		);
		expect(result).toBe(
			'conference, academic conference, research presentation, IWAC, blog post, ' +
				`academic blog, research update, ${author.name}, digital humanities, Islam studies, ` +
				'West Africa research, academic researcher, 2025, analysis, insights'
		);
	});

	it('maps unknown activity types to the generic "academic activity" keyword', () => {
		const result = createActivitySEOKeywords(act({ type: 'other' }));
		expect(result.startsWith('academic activity, blog post, academic blog')).toBe(true);
	});
});
