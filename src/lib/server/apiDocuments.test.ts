import { describe, expect, it } from 'vitest';

/**
 * The JSON API is read off the site, where an address without an origin leads
 * nowhere. The shared helpers (`absoluteUrl`, `apiHtml`) add it; each document
 * decides which of its fields go through them, and one HTML field once did not.
 */
const routes = import.meta.glob<{ GET: () => Promise<Response> }>(
	'/src/routes/api/*.json/+server.ts'
);

describe('API documents', () => {
	it.each(Object.entries(routes))('%s links with absolute addresses only', async (_, load) => {
		const { GET } = await load();
		const body = await (await GET()).text();
		expect(body.length).toBeGreaterThan(100);
		expect(body.match(/\b(?:href|src)=(?:\\"|')\/(?!\/)[^'"\\]*/g) ?? []).toEqual([]);
	});

	it('covers the whole API', () => {
		expect(Object.keys(routes)).toHaveLength(7);
	});
});
