import { describe, it, expect } from 'vitest';
import { generateBibtex } from './bibtexGenerator';
import type { Publication } from '#lib/types/publication.ts';
import { allPublications } from '#lib/data/publications/index.ts';

// Minimal fixture factory: supplies every required Publication field so tests
// only spell out the fields the branch under test actually reads.
const pub = (over: Partial<Publication>): Publication =>
	({
		id: 'madore2024',
		type: 'book',
		title: 'Sample Title',
		authors: ['Frédérick Madore'],
		date: '2024',
		dateISO: '2024-01-01',
		year: 2024,
		language: 'English',
		...over
	}) as Publication;

describe('generateBibtex', () => {
	it('exports linked authors and editors with unchanged names and escaping', () => {
		const names = ['Jane Doe', "John N'Dri & Co"];
		const linked = ['Jane Doe', { name: "John N'Dri & Co", personId: 'john-ndri' }];
		for (const isEditedVolume of [false, true]) {
			expect(generateBibtex(pub({ authors: linked, isEditedVolume }))).toBe(
				generateBibtex(pub({ authors: names, isEditedVolume }))
			);
		}
	});

	it('emits an @book entry keyed by the publication id', () => {
		const bib = generateBibtex(pub({ id: 'madore2024', type: 'book', publisher: 'Brill' }));
		expect(bib).toMatch(/^@book\{madore2024,/);
		expect(bib.trimEnd().endsWith('}')).toBe(true);
	});

	it('maps publication types to BibTeX entry types', () => {
		expect(generateBibtex(pub({ type: 'article', journal: 'JRA' }))).toMatch(/^@article\{/);
		expect(generateBibtex(pub({ type: 'chapter', book: 'A Volume', publisher: 'Brill' }))).toMatch(
			/^@incollection\{/
		);
		expect(generateBibtex(pub({ type: 'phd-dissertation', university: 'Laval' }))).toMatch(
			/^@phdthesis\{/
		);
		expect(generateBibtex(pub({ type: 'report', institution: 'ZMO' }))).toMatch(/^@techreport\{/);
		expect(generateBibtex(pub({ type: 'blogpost' }))).toMatch(/^@misc\{/);
	});

	it('gives a proceedings paper its proceedings, pages, publisher and editors', () => {
		const bib = generateBibtex(
			pub({
				type: 'conference-proceedings',
				proceedingsTitle: 'Proceedings of JCDL',
				editors: 'Jane Doe, John Smith',
				pages: '1-12',
				publisher: 'ACM',
				placeOfPublication: 'New York, NY'
			})
		);
		expect(bib).toMatch(/^@inproceedings\{/);
		expect(bib).toContain('booktitle = {Proceedings of JCDL}');
		expect(bib).toContain('editor = {Jane Doe and John Smith}');
		expect(bib).toContain('pages = {1--12}');
		expect(bib).toContain('publisher = {ACM}');
		expect(bib).toContain('address = {New York, NY}');
	});

	it('gives an encyclopedia entry its encyclopedia', () => {
		const bib = generateBibtex(
			pub({
				type: 'encyclopedia',
				encyclopediaTitle: 'EI Three',
				publisher: 'Brill',
				pages: '66-67'
			})
		);
		expect(bib).toMatch(/^@incollection\{/);
		expect(bib).toContain('booktitle = {EI Three}');
		expect(bib).toContain('pages = {66--67}');
	});

	it('gives a bulletin article its journal and a blog post its blog', () => {
		const bulletin = generateBibtex(
			pub({ type: 'bulletin-article', journal: 'ZMO Bulletin', issue: '44' })
		);
		expect(bulletin).toMatch(/^@article\{/);
		expect(bulletin).toContain('journal = {ZMO Bulletin}');
		expect(bulletin).toContain('number = {44}');
		expect(generateBibtex(pub({ type: 'blogpost', publisher: 'Remoboko blog' }))).toContain(
			'howpublished = {Remoboko blog}'
		);
	});

	it('gives an edited special issue its journal, volume and number', () => {
		const bib = generateBibtex(
			pub({
				type: 'special-issue',
				isEditedWork: true,
				journal: 'Islamic Africa',
				volume: '12',
				issue: '2',
				publisher: 'Brill'
			})
		);
		expect(bib).toMatch(/^@book\{/);
		expect(bib).toContain('editor = {Frédérick Madore}');
		expect(bib).toContain('journal = {Islamic Africa}');
		expect(bib).toContain('volume = {12}');
		expect(bib).toContain('number = {2}');
	});

	it('numbers a working paper in its series', () => {
		const bib = generateBibtex(
			pub({ type: 'working-paper', series: 'ZMO Texts', issue: '16', publisher: 'ZMO' })
		);
		expect(bib).toMatch(/^@techreport\{/);
		expect(bib).toContain('series = {ZMO Texts}');
		expect(bib).toContain('number = {16}');
	});

	it('writes the DOI and URL as they are', () => {
		const bib = generateBibtex(
			pub({ doi: '10.1163/1573-3912_ei3_com_27698', url: 'https://example.org/a_b?c=1&d=2' })
		);
		expect(bib).toContain('doi = {10.1163/1573-3912_ei3_com_27698}');
		expect(bib).toContain('url = {https://example.org/a_b?c=1&d=2}');
	});

	it('loses no recorded host, and lacks nothing its entry type requires', () => {
		for (const record of allPublications) {
			const bib = generateBibtex(record);
			// One proceedings paper has no publisher on record; BibTeX does not ask for it.
			expect(bib, record.id).not.toMatch(/^% WARNING/);
			for (const host of [
				record.journal,
				record.book,
				record.proceedingsTitle,
				record.encyclopediaTitle,
				record.series,
				record.publisher
			].filter(Boolean)) {
				if (record.type === 'article' || record.type === 'bulletin-article') {
					if (host !== record.journal) continue;
				}
				expect(bib.replaceAll('\\', ''), `${record.id}: ${host}`).toContain(`{${host}}`);
			}
		}
	});

	it('treats an edited volume as a book with an editor field', () => {
		const bib = generateBibtex(
			pub({
				type: 'book',
				publisher: 'Brill',
				isEditedVolume: true,
				authors: ['Jane Doe', 'John Smith']
			})
		);
		expect(bib).toMatch(/^@book\{/);
		expect(bib).toContain('editor = {Jane Doe and John Smith}');
		expect(bib).not.toContain('author =');
	});

	it('joins multiple authors with " and "', () => {
		const bib = generateBibtex(pub({ authors: ['Jane Doe', 'John Smith'] }));
		expect(bib).toContain('author = {Jane Doe and John Smith}');
	});

	it('names each editor of an edited book credited in one string', () => {
		const bib = generateBibtex(
			pub({ authors: [], editors: 'Jane Doe, John Smith and Ann Lee', isEditedVolume: true })
		);
		expect(bib).toContain('editor = {Jane Doe and John Smith and Ann Lee}');
	});

	it('writes a family name of several words last-first, and no other', () => {
		const bib = generateBibtex(
			pub({
				authors: [
					{ name: 'Emmanuel Ngue Um', familyName: 'Ngue Um' },
					'Rakiya El Matine',
					'Frédérick Madore'
				]
			})
		);
		expect(bib).toContain(
			'author = {Ngue Um, Emmanuel and El Matine, Rakiya and Frédérick Madore}'
		);
	});

	it('prints an abstract without its inline markup', () => {
		const bib = generateBibtex(pub({ abstract: 'The <i>hadj</i> &\nits <em>politics</em>.' }));
		expect(bib).toContain('abstract = {The hadj \\& its politics.}');
	});

	it('derives the year from dateISO, preferring it over the year field', () => {
		const bib = generateBibtex(pub({ dateISO: '2019-06-01', year: 2024 }));
		expect(bib).toContain('year = {2019}');
	});

	it('escapes BibTeX special characters in the title', () => {
		const bib = generateBibtex(pub({ title: 'Faith & Power: 50% of #1' }));
		expect(bib).toContain('title = {Faith \\& Power: 50\\% of \\#1}');
	});

	it('normalises page ranges to a double dash for articles', () => {
		const bib = generateBibtex(pub({ type: 'article', journal: 'JRA', pages: '12–34' }));
		expect(bib).toContain('pages = {12--34}');
		expect(bib).toContain('journal = {JRA}');
	});

	it('includes article-specific fields only for articles', () => {
		const article = generateBibtex(
			pub({ type: 'article', journal: 'JRA', volume: '5', issue: '2' })
		);
		expect(article).toContain('volume = {5}');
		expect(article).toContain('number = {2}');

		const book = generateBibtex(pub({ type: 'book', publisher: 'Brill' }));
		expect(book).not.toContain('journal =');
		expect(book).toContain('publisher = {Brill}');
	});

	it('renders tags as a keywords field', () => {
		const bib = generateBibtex(pub({ tags: ['Islam', 'West Africa'] }));
		expect(bib).toContain('keywords = {Islam, West Africa}');
	});

	it('prepends a warning comment when required fields are missing', () => {
		const bib = generateBibtex(pub({ type: 'article', journal: undefined }));
		expect(bib).toMatch(/^% WARNING: Missing required fields/);
	});
});
