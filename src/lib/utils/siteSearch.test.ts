import { describe, expect, it } from 'vitest';
import { createSearchIndex, markMatches, type SearchEntry } from './siteSearch.ts';

const entry = (over: Partial<SearchEntry>): SearchEntry => ({
	section: 'publications',
	path: '/publications/x',
	title: 'Untitled',
	when: '2020',
	kind: 'Article',
	text: [],
	...over
});
const anywhere = (...terms: string[]) => terms.map((text) => ({ text, wholeWord: false }));
const plain = (runs: { text: string }[]) => runs.map((run) => run.text).join('');
const marked = (runs: { text: string; hit: boolean }[]) =>
	runs.filter((run) => run.hit).map((run) => run.text);

describe('markMatches', () => {
	it('marks the original spelling of a folded match', () => {
		const runs = markMatches('L’œuvre de Côte d’Ivoire', anywhere('oeuvre', "cote d'ivoire"));
		expect(plain(runs)).toBe('L’œuvre de Côte d’Ivoire');
		expect(marked(runs)).toEqual(['œuvre', 'Côte d’Ivoire']);
	});

	it('merges overlapping and touching matches', () => {
		expect(marked(markMatches('activism', anywhere('active', 'activ', 'tivi', 'sm')))).toEqual([
			'activism'
		]);
	});

	it('marks a whole ligature when the match holds half of it', () => {
		expect(marked(markMatches('œuvre', anywhere('o')))).toEqual(['œ']);
		expect(marked(markMatches('œuvre', anywhere('euv')))).toEqual(['œuv']);
		expect(marked(markMatches('Straße', anywhere('stras')))).toEqual(['Straß']);
	});

	it('keeps a combining accent with its letter', () => {
		expect(marked(markMatches('Be\u0301nin', anywhere('be')))).toEqual(['Be\u0301']);
	});
});

describe('createSearchIndex', () => {
	it('needs every word, across any of a record’s fields', () => {
		const index = createSearchIndex([
			entry({ path: '/a', title: 'Togo', text: ['Students'] }),
			entry({ path: '/b', title: 'Togo' })
		]);
		expect(index.search('togo students').map((hit) => hit.path)).toEqual(['/a']);
		expect(index.search('  ')).toEqual([]);
	});

	it('reads quoted words as one phrase', () => {
		const index = createSearchIndex([
			entry({ path: '/a', text: ['religious authority'] }),
			entry({ path: '/b', text: ['authority, religious'] })
		]);
		expect(index.search('"religious authority"').map((hit) => hit.path)).toEqual(['/a']);
	});

	it('finds a short word whole, never inside another', () => {
		const index = createSearchIndex([
			entry({ path: '/ai', text: ['How AI reads a newspaper'] }),
			entry({ path: '/maintain', title: 'Maintaining the contemporain' })
		]);
		const [hit, ...rest] = index.search('ai');
		expect(hit?.path).toBe('/ai');
		expect(rest).toEqual([]);
		expect(marked(index.show(hit!, 'ai').snippet)).toEqual(['AI']);
	});

	it('puts titles holding the query first, then keeps the index order', () => {
		const index = createSearchIndex([
			entry({ path: '/body', text: ['campus campus campus campus campus campus campus'] }),
			entry({ path: '/words', title: 'Campus life in Togo' }),
			entry({ path: '/phrase', title: 'Togo campus' }),
			entry({ path: '/body-2', text: ['togo campus'] })
		]);
		expect(index.search('togo campus').map((hit) => hit.path)).toEqual([
			'/phrase',
			'/words',
			'/body-2'
		]);
	});

	it('quotes the passage that matched only when the row does not show it', () => {
		const long = `${'word '.repeat(60)}the Tijaniyya order ${'word '.repeat(60)}`.trim();
		const index = createSearchIndex([
			entry({ path: '/a', text: [long] }),
			entry({ path: '/b', title: 'Tijaniyya', text: [long] })
		]);
		const [b, a] = index.search('tijaniyya').map((found) => index.show(found, 'tijaniyya'));
		expect(b?.entry.path).toBe('/b');
		expect(b?.snippet).toEqual([]);
		expect(marked(a!.snippet)).toEqual(['Tijaniyya']);
		expect(plain(a!.snippet)).toMatch(/^… word .* word …$/);
		expect(plain(a!.snippet).length).toBeLessThan(230);
	});
});
