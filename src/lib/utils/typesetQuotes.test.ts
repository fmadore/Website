import { describe, expect, it } from 'vitest';
import { quoteTitle, typesetQuotes, typesetQuotesInHtml } from './typesetQuotes';

describe('quoteTitle', () => {
	it('wraps a plain title in typographic double quotes', () => {
		expect(quoteTitle('Current Dynamics of Islam in Burkina Faso')).toBe(
			'“Current Dynamics of Islam in Burkina Faso”'
		);
	});

	it('demotes a trailing curly quotation so it cannot collide with the wrapper', () => {
		expect(quoteTitle('Workshop “Religions on Campus: Reformulating the Secular”')).toBe(
			'“Workshop ‘Religions on Campus: Reformulating the Secular’”'
		);
	});

	it('demotes straight inner quotes', () => {
		expect(quoteTitle('Presenting "Islam\'s Peripheries" at the "Open Up" Kick-Off Event')).toBe(
			'“Presenting ‘Islam’s Peripheries’ at the ‘Open Up’ Kick-Off Event”'
		);
	});

	it('handles a quotation that opens the title', () => {
		expect(quoteTitle('“Political” Islam in Senegal and Burkina Faso')).toBe(
			'“‘Political’ Islam in Senegal and Burkina Faso”'
		);
	});

	it('closes a quotation that ends on punctuation', () => {
		expect(quoteTitle('“Madame est au niveau 2, et moi…?” Gendered Dynamics')).toBe(
			'“‘Madame est au niveau 2, et moi…?’ Gendered Dynamics”'
		);
	});

	it('resolves German low/high marks by position, not by character', () => {
		expect(quoteTitle('Koranlektüre-Kurse für „Intellektuelle“ in Dakar')).toBe(
			'“Koranlektüre-Kurse für ‘Intellektuelle’ in Dakar”'
		);
	});

	it('resolves French guillemets', () => {
		expect(quoteTitle('Les « intellectuels musulmans » et la laïcité')).toBe(
			'“Les ‘intellectuels musulmans’ et la laïcité”'
		);
	});

	it('curls apostrophes without treating them as quotations', () => {
		expect(quoteTitle("Présentation de l'ouvrage sur la Côte d'Ivoire")).toBe(
			'“Présentation de l’ouvrage sur la Côte d’Ivoire”'
		);
	});

	it('curls a possessive apostrophe that ends a word', () => {
		expect(quoteTitle("Students' Associations on Campus")).toBe(
			'“Students’ Associations on Campus”'
		);
	});

	it('leaves an already-curled apostrophe alone', () => {
		expect(quoteTitle('Islam’s Peripheries')).toBe('“Islam’s Peripheries”');
		expect(typesetQuotes('Joint Conference on Digital Libraries (JCDL ’26)')).toBe(
			'Joint Conference on Digital Libraries (JCDL ’26)'
		);
	});

	it('does not double-wrap a title that is itself only a quotation', () => {
		expect(quoteTitle('“Good Muslim, Bad Muslim”')).toBe('“Good Muslim, Bad Muslim”');
		expect(quoteTitle('"West African Newspaper Archive"')).toBe('“West African Newspaper Archive”');
	});

	it('still demotes when a wrapped-looking title holds a second quotation', () => {
		expect(quoteTitle('“Good Muslim, Bad Muslim” in “Togo”')).toBe(
			'“‘Good Muslim, Bad Muslim’ in ‘Togo’”'
		);
	});

	it('trims surrounding whitespace', () => {
		expect(quoteTitle('  Islam and Muslims in West Africa  ')).toBe(
			'“Islam and Muslims in West Africa”'
		);
	});

	it('returns an empty string for missing titles', () => {
		expect(quoteTitle(undefined)).toBe('');
		expect(quoteTitle(null)).toBe('');
		expect(quoteTitle('   ')).toBe('');
	});
});

describe('typesetQuotes', () => {
	it('curls a quotation without changing its level', () => {
		expect(typesetQuotes('Cluster of Excellence "Africa Multiple", University of Bayreuth')).toBe(
			'Cluster of Excellence “Africa Multiple”, University of Bayreuth'
		);
	});

	it('keeps a single quotation single', () => {
		expect(typesetQuotes("Workshop Media and 'Public' Islam in Africa")).toBe(
			'Workshop Media and ‘Public’ Islam in Africa'
		);
	});

	it('curls apostrophes', () => {
		expect(typesetQuotes("Cahiers d'études africaines")).toBe('Cahiers d’études africaines');
		expect(typesetQuotes("Revue d'Histoire Contemporaine de l'Afrique")).toBe(
			'Revue d’Histoire Contemporaine de l’Afrique'
		);
	});

	it('converts guillemets to double marks and drops their inner space', () => {
		expect(typesetQuotes("Les « imams chocos » ou la mutation de l'autorité")).toBe(
			'Les “imams chocos” ou la mutation de l’autorité'
		);
	});

	it('keeps German low/high marks at double level', () => {
		expect(typesetQuotes('Kurse für „Intellektuelle“ in Dakar')).toBe(
			'Kurse für “Intellektuelle” in Dakar'
		);
	});

	it('handles a quotation nested inside a quotation', () => {
		expect(typesetQuotes('Vincent Hiribarren, "Review of \'Islam Burkina Faso Collection\'"')).toBe(
			'Vincent Hiribarren, “Review of ‘Islam Burkina Faso Collection’”'
		);
	});

	it('keeps a double punctuation mark on the line of the word before it', () => {
		expect(typesetQuotes('une voie d’avenir : quels usages ? Réponse !')).toBe(
			'une voie d’avenir\u00A0: quels usages\u00A0? Réponse\u00A0!'
		);
		expect(typesetQuotes('Islam in Burkina Faso: A Digital Collection')).toBe(
			'Islam in Burkina Faso: A Digital Collection'
		);
	});

	it('keeps the thousands of a number together', () => {
		expect(typesetQuotes('face à 30 000 sources, puis 1 000 000')).toBe(
			'face à 30\u00A0000 sources, puis 1\u00A0000\u00A0000'
		);
		expect(typesetQuotes('in 2020 300 people came')).toBe('in 2020 300 people came');
	});

	it('keeps a day with its month, and leaves a year before one alone', () => {
		expect(typesetQuotes('Luxembourg, 28 January 2027')).toBe('Luxembourg, 28\u00a0January 2027');
		expect(typesetQuotes('Ouagadougou, 20 novembre 2015')).toBe(
			'Ouagadougou, 20\u00a0novembre 2015'
		);
		expect(typesetQuotes('18–20 February 2026')).toBe('18–20\u00a0February 2026');
		expect(typesetQuotes('In 2026 May was dry')).toBe('In 2026 May was dry');
	});

	it('sets a span of years with an en dash, and leaves other hyphens alone', () => {
		expect(typesetQuotes('en Côte d’Ivoire et au Burkina Faso (1970-2017)')).toBe(
			'en Côte d’Ivoire et au Burkina Faso (1970–2017)'
		);
		expect(typesetQuotes('New Directions in Research 2023-2025, Jahrbuch')).toBe(
			'New Directions in Research 2023–2025, Jahrbuch'
		);
		expect(typesetQuotes('0000-0001-1234-2012, 978-2-7637-3041-4, 2026-06-30, COVID-19')).toBe(
			'0000-0001-1234-2012, 978-2-7637-3041-4, 2026-06-30, COVID-19'
		);
	});

	it('sets a hyphen between two spaces as a dash, and leaves a hanging one alone', () => {
		expect(typesetQuotes('Shared World - People, Faiths, Ideas - Practices')).toBe(
			'Shared World\u00a0– People, Faiths, Ideas\u00a0– Practices'
		);
		expect(typesetQuotes('pre- and post-colonial')).toBe('pre- and post-colonial');
	});

	it('keeps a dash on its own at the end of a line, and leaves an aside alone', () => {
		expect(typesetQuotes('Interview (Bayreuth) – Soundscapes')).toBe(
			'Interview (Bayreuth)\u00a0– Soundscapes'
		);
		expect(typesetQuotes('deux pays – l’Union et la Ligue – cherchent')).toBe(
			'deux pays – l’Union et la Ligue – cherchent'
		);
	});

	it('leaves text without marks untouched', () => {
		expect(typesetQuotes('University of Bayreuth')).toBe('University of Bayreuth');
	});

	it('returns an empty string for missing text', () => {
		expect(typesetQuotes(undefined)).toBe('');
		expect(typesetQuotes(null)).toBe('');
		expect(typesetQuotes('')).toBe('');
	});
});

describe('typesetQuotesInHtml', () => {
	it('closes a quotation that ends right after a link', () => {
		expect(typesetQuotesInHtml('my post: "<a href="/x">Hadj or El Hadj?</a>".')).toBe(
			'my post: “<a href="/x">Hadj or El Hadj?</a>”.'
		);
	});

	it('keeps an already curled closing mark after a link closing', () => {
		expect(typesetQuotesInHtml('“<a href="/x">Title</a>”.')).toBe('“<a href="/x">Title</a>”.');
	});

	it('leaves the quotes around attribute values alone', () => {
		expect(typesetQuotesInHtml(`<a href="/x" title="y">it's</a>`)).toBe(
			'<a href="/x" title="y">it’s</a>'
		);
	});

	it('binds a mark that follows a tag', () => {
		expect(typesetQuotesInHtml('<em>L’islam</em> : une histoire')).toBe(
			'<em>L’islam</em>\u00A0: une histoire'
		);
	});

	it('opens a quotation at the start of a new paragraph', () => {
		expect(typesetQuotesInHtml('<p>Done.</p><p>"Next" begins.</p>')).toBe(
			'<p>Done.</p><p>“Next” begins.</p>'
		);
	});

	it('opens a quotation inside an inline tag after a space', () => {
		expect(typesetQuotesInHtml('the term <em>"marabout"</em> here')).toBe(
			'the term <em>“marabout”</em> here'
		);
	});
});
