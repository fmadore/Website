import type { CitationContextSet } from '#lib/types/index.ts';

// Full run of 28 December 2026 (see src/lib/types/citationContext.ts).
export const religiousActivismCampusesContexts: CitationContextSet = {
	id: 'religious-activism-campuses',
	model: 'Claude Sonnet 5.6',
	extracted: '2026-12-28',
	contexts: [
		{ citing: 'Q141697104', language: 'de', status: 'unread' },
		{
			citing: 'https://en.wikipedia.org/wiki/Union_for_the_Republic_(Togo)',
			language: 'en',
			status: 'bibliography-only'
		},
		{ citing: 'Q141697103', language: 'fr', status: 'unread' }
	]
};
