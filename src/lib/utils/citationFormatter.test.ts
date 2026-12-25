import { describe, it, expect } from 'vitest';
import {
	getAuthorsArray,
	formatAuthorList,
	formatCitation,
	formatReferenceHtml,
	formatReferenceText,
	formatCommunicationCitation
} from './citationFormatter';
import type { Publication } from '#lib/types/publication.ts';

// Minimal fixture factory: supplies every required Publication field so tests
// only spell out the fields the formatter branch under test actually reads.
const pub = (over: Partial<Publication>): Publication => ({
	id: 'sample',
	type: 'book',
	title: 'Sample Title',
	authors: ['Frédérick Madore'],
	date: '2024',
	dateISO: '2024-01-01',
	year: 2024,
	language: 'English',
	...over
});

describe('getAuthorsArray', () => {
	it('reads mixed legacy names and person references in credited order', () => {
		expect(
			getAuthorsArray([
				'Jane Doe',
				{ name: "John N'Dri", personId: 'john-ndri' },
				{ name: 'Alex Example' }
			])
		).toEqual(['Jane Doe', "John N'Dri", 'Alex Example']);
	});

	it('returns an empty array for undefined', () => {
		expect(getAuthorsArray(undefined)).toEqual([]);
	});

	it('splits a string on " and "', () => {
		expect(getAuthorsArray('Jane Doe and John Smith')).toEqual(['Jane Doe', 'John Smith']);
	});

	it('wraps a single-name string without " and " as a one-element array', () => {
		expect(getAuthorsArray('Jane Doe')).toEqual(['Jane Doe']);
	});

	it('passes an array through unchanged', () => {
		const authors = ['Jane Doe', 'John Smith'];
		expect(getAuthorsArray(authors)).toBe(authors);
	});
});

describe('formatAuthorList', () => {
	it('returns an empty string for no authors', () => {
		expect(formatAuthorList(undefined)).toBe('');
		expect(formatAuthorList([])).toBe('');
	});

	it('returns a single name as-is', () => {
		expect(formatAuthorList(['Jane Doe'])).toBe('Jane Doe');
	});

	it('joins two names with " and "', () => {
		expect(formatAuthorList(['Jane Doe', 'John Smith'])).toBe('Jane Doe and John Smith');
	});

	it('joins three or more names with ", " and a final " and "', () => {
		expect(formatAuthorList(['A', 'B', 'C'])).toBe('A, B and C');
		expect(formatAuthorList(['A', 'B', 'C', 'D'])).toBe('A, B, C and D');
	});

	it('normalises a multi-"and" string input', () => {
		expect(formatAuthorList('A and B and C')).toBe('A, B and C');
	});
});

describe('formatCitation — book', () => {
	it('formats "Place: Publisher." when both are present', () => {
		const result = formatCitation(
			pub({ type: 'book', placeOfPublication: 'Leiden', publisher: 'Brill' })
		);
		expect(result.typeLabel).toBe('Book');
		expect(result.detailsHtml).toBe('Leiden: Brill.');
		expect(result.year).toBe(2024);
	});

	it('formats place only', () => {
		expect(formatCitation(pub({ type: 'book', placeOfPublication: 'Leiden' })).detailsHtml).toBe(
			'Leiden.'
		);
	});

	it('formats publisher only', () => {
		expect(formatCitation(pub({ type: 'book', publisher: 'Brill' })).detailsHtml).toBe('Brill.');
	});

	it('produces an empty details string when neither is present', () => {
		const result = formatCitation(pub({ type: 'book' }));
		expect(result.detailsHtml).toBe('');
		expect(result.year).toBe(2024);
	});
});

describe('formatCitation — chapter', () => {
	it('formats book, editors, pages and imprint with a final period', () => {
		const result = formatCitation(
			pub({
				type: 'chapter',
				book: 'Muslim Minorities',
				editors: 'Jane Doe and John Smith',
				pages: '45-67',
				placeOfPublication: 'Berlin',
				publisher: 'De Gruyter'
			})
		);
		expect(result.typeLabel).toBe('Book Chapter');
		expect(result.detailsHtml).toBe(
			'In <em>Muslim Minorities</em>, ed. Jane Doe and John Smith, 45–67. Berlin: De Gruyter.'
		);
	});

	it('formats book and pages without an imprint (no trailing separator space)', () => {
		const result = formatCitation(
			pub({ type: 'chapter', book: 'Muslim Minorities', pages: '45-67' })
		);
		expect(result.detailsHtml).toBe('In <em>Muslim Minorities</em>, 45–67.');
	});

	it('formats book only (no trailing separator space)', () => {
		expect(formatCitation(pub({ type: 'chapter', book: 'Muslim Minorities' })).detailsHtml).toBe(
			'In <em>Muslim Minorities</em>.'
		);
	});

	it('normalises comma/and editor strings to ", … and …"', () => {
		const result = formatCitation(pub({ type: 'chapter', book: 'B', editors: 'A, B and C' }));
		expect(result.detailsHtml).toBe('In <em>B</em>, ed. A, B and C.');
	});

	it('appends the imprint after the book info and closes with a period', () => {
		const result = formatCitation(
			pub({ type: 'chapter', book: 'B', placeOfPublication: 'Paris', publisher: 'Karthala' })
		);
		expect(result.detailsHtml).toBe('In <em>B</em>. Paris: Karthala.');
	});
});

describe('formatCitation — article / bulletin-article', () => {
	it('formats journal, volume, issue and pages with citation punctuation', () => {
		const result = formatCitation(
			pub({
				type: 'article',
				journal: 'Cahiers d’études africaines',
				volume: '58',
				issue: '2',
				pages: '113-138'
			})
		);
		expect(result.typeLabel).toBe('Journal Article');
		expect(result.detailsHtml).toBe('<em>Cahiers d’études africaines</em> 58 (2): 113–138.');
	});

	it('formats journal only', () => {
		expect(formatCitation(pub({ type: 'article', journal: 'Africa' })).detailsHtml).toBe(
			'<em>Africa</em>.'
		);
	});

	it('formats journal and pages without volume/issue', () => {
		expect(
			formatCitation(pub({ type: 'article', journal: 'Africa', pages: '1-20' })).detailsHtml
		).toBe('<em>Africa</em>: 1–20.');
	});

	it('produces an empty details string when no journal fields are present', () => {
		expect(formatCitation(pub({ type: 'article' })).detailsHtml).toBe('');
	});

	it('uses the same format for bulletin articles with their own label', () => {
		const result = formatCitation(
			pub({ type: 'bulletin-article', journal: 'ISITA Bulletin', volume: '4' })
		);
		expect(result.typeLabel).toBe('Bulletin Article');
		expect(result.detailsHtml).toBe('<em>ISITA Bulletin</em> 4.');
	});
});

describe('formatCitation — encyclopedia', () => {
	it('formats title, editors, pages and imprint', () => {
		const result = formatCitation(
			pub({
				type: 'encyclopedia',
				encyclopediaTitle: 'Encyclopaedia of Islam',
				editors: 'Jane Doe and John Smith',
				pages: '12-14',
				placeOfPublication: 'Leiden',
				publisher: 'Brill'
			})
		);
		expect(result.typeLabel).toBe('Encyclopedia Entry');
		expect(result.detailsHtml).toBe(
			'In <em>Encyclopaedia of Islam</em>, ed. Jane Doe and John Smith, 12–14. Leiden: Brill.'
		);
	});

	it('renders empty <em></em> when the encyclopedia title is missing (no trailing space)', () => {
		expect(formatCitation(pub({ type: 'encyclopedia' })).detailsHtml).toBe('In <em></em>.');
	});
});

describe('formatCitation — dissertations and theses', () => {
	it('formats a PhD dissertation with department and university', () => {
		const result = formatCitation(
			pub({ type: 'phd-dissertation', department: 'History', university: 'Université Laval' })
		);
		expect(result.typeLabel).toBe('PhD Dissertation');
		expect(result.detailsHtml).toBe('PhD Dissertation, History, Université Laval.');
		expect(result.year).toBe(2024);
	});

	it('formats a master’s thesis with university only', () => {
		const result = formatCitation(pub({ type: 'masters-thesis', university: 'Université Laval' }));
		// `typeLabel` is the raw registry value — callers use it as a badge/key.
		// `detailsHtml` is display copy, so the same words take the typographic
		// apostrophe there and nowhere else.
		expect(result.typeLabel).toBe('Master’s Thesis');
		expect(result.detailsHtml).toBe('Master’s Thesis, Université Laval.');
	});

	it('falls back to the bare type label when no institution fields exist', () => {
		expect(formatCitation(pub({ type: 'phd-dissertation' })).detailsHtml).toBe('PhD Dissertation.');
	});
});

describe('formatCitation — blogpost', () => {
	it('formats the italicised publisher, then the display date, and drops year', () => {
		const result = formatCitation(
			pub({ type: 'blogpost', dateISO: '2024-03-21', publisher: 'Africa Is a Country' })
		);
		expect(result.typeLabel).toBe('Blog Post');
		expect(result.detailsHtml).toBe('<em>Africa Is a Country</em>, 21\u00a0March 2024.');
		expect(result.year).toBeUndefined();
	});

	it('reads as one reference in the CV order: authors, title, blog, date', () => {
		expect(
			formatReferenceText(
				pub({
					type: 'blogpost',
					title: 'Charting New Territory',
					dateISO: '2026-03-31',
					publisher: 'Digital History Bielefeld'
				})
			)
		).toBe('Frédérick Madore. “Charting New Territory”. Digital History Bielefeld, 31 March 2026.');
	});

	it('formats publisher alone when there is no ISO date', () => {
		const result = formatCitation(
			pub({ type: 'blogpost', dateISO: '', publisher: 'Africa Is a Country' })
		);
		expect(result.detailsHtml).toBe('<em>Africa Is a Country</em>.');
	});

	it('formats the date alone when there is no publisher', () => {
		const result = formatCitation(pub({ type: 'blogpost', dateISO: '2024-03-21' }));
		expect(result.detailsHtml).toBe('21\u00a0March 2024.');
		expect(result.year).toBeUndefined();
	});
});

describe('formatCitation — report', () => {
	it('formats italicised publisher with volume, issue and pages', () => {
		const result = formatCitation(
			pub({ type: 'report', publisher: 'ISS', volume: '12', issue: '3', pages: '1-10' })
		);
		expect(result.typeLabel).toBe('Report');
		expect(result.detailsHtml).toBe('<em>ISS</em> 12 (3): 1–10.');
		expect(result.year).toBe(2024);
	});
});

describe('formatCitation — special issue', () => {
	it('formats italicised journal with volume and issue', () => {
		const result = formatCitation(
			pub({ type: 'special-issue', journal: 'Islamic Africa', volume: '15', issue: '2' })
		);
		expect(result.typeLabel).toBe('Special Issue');
		expect(result.detailsHtml).toBe('<em>Islamic Africa</em> 15 (2).');
	});
});

describe('formatCitation — conference proceedings', () => {
	it('formats proceedings title, editors, pages and imprint', () => {
		const result = formatCitation(
			pub({
				type: 'conference-proceedings',
				proceedingsTitle: 'Proceedings of the Sahel Conference',
				editors: 'Jane Doe',
				pages: '1-9',
				placeOfPublication: 'Paris',
				publisher: 'Karthala'
			})
		);
		expect(result.typeLabel).toBe('Conference Proceedings');
		expect(result.detailsHtml).toBe(
			'In <em>Proceedings of the Sahel Conference</em>, ed. Jane Doe, 1–9. Paris: Karthala.'
		);
	});
});

describe('formatCitation — forthcoming date override', () => {
	it('surfaces "Forthcoming" as the year label instead of the numeric year', () => {
		const result = formatCitation(
			pub({ type: 'article', journal: 'Africa', date: 'Forthcoming', year: 2026 })
		);
		expect(result.year).toBe('Forthcoming');
	});

	it('trims whitespace around the forthcoming label', () => {
		expect(formatCitation(pub({ date: '  Forthcoming ' })).year).toBe('Forthcoming');
	});

	it('matches case-insensitively but preserves the original casing of the label', () => {
		expect(formatCitation(pub({ date: 'forthcoming' })).year).toBe('forthcoming');
	});

	it('recognises the French label "à paraître"', () => {
		expect(formatCitation(pub({ date: 'à paraître' })).year).toBe('à paraître');
	});

	it('leaves the numeric year untouched for a normal date', () => {
		expect(formatCitation(pub({ date: '2024', year: 2024 })).year).toBe(2024);
	});
});

// ── Typographic register ────────────────────────────────────────────────────
// The display formatters are where the site's quotation marks are normalised
// (see typesetQuotes.ts). Two invariants matter: prose inside the citation is
// curled, and the markup carrying it is not — a curled attribute quote would
// be a broken link.

describe('formatCitation — quotation marks', () => {
	it('curls an apostrophe in a journal name', () => {
		expect(
			formatCitation(
				pub({ type: 'article', journal: "Cahiers d'études africaines", volume: '236' })
			).detailsHtml
		).toBe('<em>Cahiers d’études africaines</em> 236.');
	});

	it('curls a quoted phrase in a host book title', () => {
		expect(
			formatCitation(
				pub({
					type: 'chapter',
					book: 'Religions on Campus: The "Secular" University',
					publisher: 'Brill'
				})
			).detailsHtml
		).toContain('The “Secular” University');
	});

	it('curls an apostrophe in a thesis institution', () => {
		expect(
			formatCitation(
				pub({
					type: 'phd-dissertation',
					university: "King's College London",
					department: 'History'
				})
			).detailsHtml
		).toContain('King’s College London');
	});

	it('converts guillemets and drops their inner space', () => {
		expect(
			formatCitation(pub({ type: 'article', journal: 'Les « imams chocos »' })).detailsHtml
		).toBe('<em>Les “imams chocos”</em>.');
	});

	it('leaves the generated markup itself untouched', () => {
		const { detailsHtml } = formatCitation(
			pub({ type: 'article', journal: "Islam's Peripheries" })
		);
		expect(detailsHtml).toContain('Islam’s Peripheries');
		// No curly mark leaked inside a tag.
		expect(detailsHtml).not.toMatch(/<[^>]*[“”‘’][^>]*>/);
	});
});

describe('formatAuthorList — quotation marks', () => {
	it('curls apostrophes in names', () => {
		expect(formatAuthorList(["Oba Christian Abel N'Dri", 'Frédérick Madore'])).toBe(
			'Oba Christian Abel N’Dri and Frédérick Madore'
		);
	});
});

describe('formatCommunicationCitation', () => {
	it('joins conference, location, country and date', () => {
		expect(
			formatCommunicationCitation({
				title: 'A talk',
				conference: 'ECAS 2025',
				location: 'Prague',
				country: 'Czechia',
				date: '25 June 2025'
			})
		).toBe('ECAS 2025, Prague, Czechia, 25\u00a0June 2025');
	});

	it('omits the conference when it merely repeats the title', () => {
		expect(
			formatCommunicationCitation({ title: 'A talk', conference: 'A talk', location: 'Lomé' })
		).toBe('Lomé');
	});

	it('appends the episode number to the conference', () => {
		expect(
			formatCommunicationCitation({ title: 'A talk', conference: 'Podcast Series', episode: 12 })
		).toBe('Podcast Series, ep. 12');
	});

	it('curls the venue line', () => {
		expect(
			formatCommunicationCitation({
				title: 'A talk',
				conference: 'Workshop "Religions on Campus"',
				country: "Côte d'Ivoire"
			})
		).toBe('Workshop “Religions on Campus”, Côte d’Ivoire');
	});

	it('returns an empty string when there is nothing to print', () => {
		expect(formatCommunicationCitation({ title: 'A talk' })).toBe('');
	});
});

describe('formatReferenceText', () => {
	it('preserves HTML and copied references when bylines acquire person links', () => {
		const legacy = pub({ authors: ['Jane Doe', "John N'Dri"] });
		const linked = pub({ authors: ['Jane Doe', { name: "John N'Dri", personId: 'john-ndri' }] });
		expect(formatReferenceHtml(linked)).toBe(formatReferenceHtml(legacy));
		expect(formatReferenceText(linked)).toBe(formatReferenceText(legacy));
		expect(formatReferenceText(linked)).toContain('Jane Doe and John N’Dri');
	});

	const article = pub({
		type: 'article',
		title: 'Muslim Minorities in Africa',
		authors: ['Frédérick Madore', 'Dorothea Schulz'],
		journal: 'Islamic Africa',
		volume: '12',
		issue: '1',
		pages: '1-24',
		doi: '10.1163/21540993-01201007'
	});

	it('assembles authors, year, title and venue into one plain-text line', () => {
		expect(formatReferenceText(article)).toBe(
			'Frédérick Madore and Dorothea Schulz. (2024). “Muslim Minorities in Africa”. Islamic Africa 12 (1): 1–24.'
		);
	});

	it('strips the display formatter’s markup rather than printing it', () => {
		expect(formatReferenceText(article)).not.toContain('<em>');
	});

	it('appends the resolvable DOI only when asked', () => {
		expect(formatReferenceText(article, { doi: true })).toContain(
			'https://doi.org/10.1163/21540993-01201007'
		);
		expect(formatReferenceText(article)).not.toContain('doi.org');
	});

	it('omits the DOI address when the record has no DOI', () => {
		const noDoi = pub({ type: 'article', journal: 'Africa', doi: undefined });
		expect(formatReferenceText(noDoi, { doi: true })).not.toContain('doi.org');
	});

	// The MCP server's `reference` citation style is this call: the server and
	// the page's copy control must never assemble the same work differently.
	it('closes with the bracketed type label for the MCP reference style', () => {
		expect(formatReferenceText(article, { typeLabel: true })).toBe(
			'Frédérick Madore and Dorothea Schulz. (2024). “Muslim Minorities in Africa”. Islamic Africa 12 (1): 1–24. [Journal Article]'
		);
	});

	it('typesets the title, so it matches the register of the venue beside it', () => {
		expect(
			formatReferenceText(
				pub({ type: 'article', title: "Women's Activism in Côte d'Ivoire", journal: 'Africa' })
			)
		).toContain('Women’s Activism in Côte d’Ivoire');
	});

	it('does not revive markup an escaped entity had neutralised', () => {
		const escaped = pub({ type: 'article', journal: '&lt;script&gt;' });
		expect(formatReferenceText(escaped)).toContain('&lt;script&gt;');
		expect(formatReferenceText(escaped)).not.toContain('<script>');
	});

	it('prints a bare author, year and title when the record carries no venue', () => {
		expect(formatReferenceText(pub({ type: 'article', title: 'A Title' }))).toBe(
			'Frédérick Madore. (2024). “A Title”.'
		);
	});
});

describe('formatReferenceHtml', () => {
	const book = pub({
		type: 'book',
		title: 'Religiosity on University Campuses in Africa',
		authors: ['Abdoulaye Sounaye', 'Frédérick Madore'],
		year: 2023,
		placeOfPublication: 'Berlin',
		publisher: 'LIT Verlag'
	});

	it('italicises the title of a book, which has no host to carry the italic', () => {
		expect(formatReferenceHtml(book)).toBe(
			'Abdoulaye Sounaye and Frédérick Madore. (2023). <em>Religiosity on University Campuses in Africa</em>. Berlin: LIT Verlag.'
		);
	});

	it('quotes an article title and italicises the journal instead', () => {
		const html = formatReferenceHtml(
			pub({ type: 'article', title: 'Muslim Minorities', journal: 'Islamic Africa', volume: '12' })
		);
		expect(html).toContain(' “Muslim Minorities”. <em>Islamic Africa</em> 12.');
		expect(html).not.toContain('<em>Muslim Minorities</em>');
	});

	it('demotes a quotation the title already carries to single marks', () => {
		expect(
			formatReferenceHtml(
				pub({ type: 'article', title: `Islam's "Peripheries": A Study`, journal: 'Africa' })
			)
		).toContain(' “Islam’s ‘Peripheries’: A Study”. <em>Africa</em>.');
	});

	it.each([
		['chapter', { book: 'Host Volume' }, 'In <em>Host Volume</em>.'],
		['encyclopedia', { encyclopediaTitle: 'EI3' }, 'In <em>EI3</em>.'],
		['conference-proceedings', { proceedingsTitle: 'Proc.' }, 'In <em>Proc.</em>.'],
		['special-issue', { journal: 'Émulations', issue: '24' }, '<em>Émulations</em> (24).'],
		[
			'working-paper',
			{ series: 'ZMO Programmatic Texts', issue: '16' },
			'<em>ZMO Programmatic Texts</em> 16.'
		],
		[
			'report',
			{ publisher: 'Bulletin FrancoPaix', volume: '7' },
			'<em>Bulletin FrancoPaix</em> 7.'
		],
		[
			'blogpost',
			{ publisher: 'Digital History Bielefeld', dateISO: '2026-03-31' },
			'<em>Digital History Bielefeld</em>, 31\u00a0March 2026.'
		]
	] as const)('sets a %s with a quoted title and an italic host', (type, fields, host) => {
		const html = formatReferenceHtml(pub({ type, title: 'Plain Title', ...fields }));
		expect(html).toContain(' “Plain Title”. ');
		expect(html).toContain(host);
	});

	it('does not add a full stop after a title that already ends in one', () => {
		expect(
			formatReferenceHtml(pub({ type: 'article', title: 'Whose Islam?', journal: 'Africa' }))
		).toContain(' “Whose Islam?” <em>Africa</em>.');
		expect(
			formatReferenceHtml(pub({ type: 'book', title: 'Whose Islam?', publisher: 'Brill' }))
		).toContain(' <em>Whose Islam?</em> Brill.');
	});

	it('quotes a dissertation title, as the CV does', () => {
		const html = formatReferenceHtml(
			pub({ type: 'phd-dissertation', title: 'Thesis', university: 'Université Laval' })
		);
		expect(html).toBe('Frédérick Madore. (2024). “Thesis”. PhD Dissertation, Université Laval.');
	});

	it('escapes markup in the title and byline rather than printing it', () => {
		const html = formatReferenceHtml(
			pub({ type: 'book', title: 'Tom & Jerry <script>', authors: ['A <b>B</b>'] })
		);
		expect(html).toContain('A &lt;b&gt;B&lt;/b&gt;.');
		expect(html).toContain('<em>Tom &amp; Jerry &lt;script&gt;</em>.');
	});

	it.each<[Publication['type'], Partial<Publication>]>([
		['book', { placeOfPublication: 'A & B', publisher: '<i>Brill</i>' }],
		['chapter', { book: '<i>B</i>', editors: 'C & D', publisher: 'E & F' }],
		['article', { journal: '<i>J</i>', volume: '1 & 2', issue: '<3>' }],
		['encyclopedia', { encyclopediaTitle: '<i>E</i>', publisher: 'E & F' }],
		['conference-proceedings', { proceedingsTitle: '<i>P</i>', editors: 'C & D' }],
		['phd-dissertation', { department: '<i>D</i>', university: 'U & V' }],
		['working-paper', { series: '<i>S</i>', publisher: 'E & F' }],
		['report', { publisher: '<i>R</i> & Co' }],
		['special-issue', { journal: '<i>J</i> & Co' }],
		['blogpost', { publisher: '<i>B</i> & Co' }]
	])('escapes the venue fields of a %s, and copies them back as they are', (type, fields) => {
		const record = pub({ type, title: 'Plain Title', ...fields });
		const html = formatReferenceHtml(record);
		// Its own italics are the only markup, and every ampersand is an entity.
		expect(html.replace(/<\/?em>/g, '')).not.toMatch(/[<>]/);
		expect(html).not.toMatch(/&(?!amp;|lt;|gt;)/);
		for (const value of Object.values(fields)) {
			expect(formatReferenceText(record)).toContain(value);
		}
	});

	it('is the source the plain-text reference is stripped from', () => {
		expect(formatReferenceText(book, { doi: true, typeLabel: true })).toBe(
			stripLikeReader(formatReferenceHtml(book, { doi: true, typeLabel: true }))
		);
	});
});

// A reader's notion of "the same text without the italics".
function stripLikeReader(html: string): string {
	return html
		.replace(/<\/?em>/g, '')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>');
}

describe('references to edited works', () => {
	it('marks the credited names as editors', () => {
		const edited = { authors: ['Jane Doe', 'John Smith'], publisher: 'Brill' };
		expect(formatReferenceText(pub({ ...edited, isEditedVolume: true }))).toBe(
			'Jane Doe and John Smith (eds.). (2024). Sample Title. Brill.'
		);
		expect(
			formatReferenceText(pub({ type: 'special-issue', isEditedWork: true, journal: 'Africa' }))
		).toBe('Frédérick Madore (ed.). (2024). “Sample Title”. Africa.');
		expect(formatReferenceText(pub(edited))).not.toContain('ed');
	});
});
