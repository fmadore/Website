/**
 * Quotation marks, typeset.
 *
 * Data files spell quotes however their source spells them — straight
 * ("Peripheries"), English curly (“Religions on Campus”), German
 * („Intellektuelle“), French (« imams chocos ») — and titles are wrapped in a
 * further pair of marks when they render as citations. Left alone that produced
 * two collisions in the CV ledger: a title ending on its own closing quote ran
 * `”"` against the wrapper, and one row could mix registers, e.g.
 * `“Digital Archives…”. 12th European Summer University "Culture & Technology"`.
 *
 * Normalising happens here at render time rather than in the data, so a new
 * entry can be typed faithfully to its source and still typeset correctly. Two
 * entry points:
 *
 * - `typesetQuotes()` — curl marks in place, keeping doubles double
 * - `quoteTitle()`    — wrap a title in double marks, demoting anything inside
 *                       it to singles so the nesting reads
 *
 * Both also bind the two spaces French sets inside a line that must never end
 * one: before a colon, a semicolon, a question or an exclamation mark, and
 * between the thousands of a number. Typed as ordinary spaces they let a line
 * open on `: vers des pratiques durables`, or on the `000` of `30 000`. A day
 * stays with its month in the same way (28 January 2027). And both
 * set a span of years typed with a hyphen (1970-2017) with the closed-up en dash
 * `numberRange()` gives a page range. Only years: between any other digits the
 * hyphen may belong to an identifier. A hyphen with a space on each side is a
 * dash, and is set as one. A dash that parts two halves of a title, or two dates,
 * may end a line and never opens one.
 */

// Typographic marks, spelled out so the intent survives a diff.
const LEFT_DOUBLE = '“'; // “
const RIGHT_DOUBLE = '”'; // ”
const LEFT_SINGLE = '‘'; // ‘
const RIGHT_SINGLE = '’'; // ’ (also the apostrophe)

// Every mark that opens or closes a quotation somewhere in the data files:
// straight, English curly, German low/high, and French guillemets.
const QUOTE_MARK = /['"‘’‚‛“”„‟«»]/;
const DOUBLE_MARK = /["“”„‟«»]/;
const SINGLE_MARK = /['‘’]/;

const WORD_CHAR = /[\p{L}\p{N}]/u;

// Marks whose direction the character itself settles. The rest — straight
// quotes, and the English opening pair that German reuses as its *closing*
// mark — have to be read from their position, which is what lets
// „Intellektuelle“ resolve correctly. A right-hand mark never opens anything:
// after a space it is the apostrophe of a shortened year (JCDL ’26).
const ALWAYS_OPENS = /[«‚‛„‟]/;
const ALWAYS_CLOSES = /[»”’]/;

// A quotation may only open at the start of the string or after whitespace or an
// opening bracket; anywhere else the mark is closing a quotation.
const OPENS_QUOTATION = /[\s([{—–/]/;

// Tags that sit inside a line of prose, so the text on either side of them is
// one run: a mark after `</a>` or `</em>` continues the sentence before it.
const INLINE_TAG = /^<\/?(?:a|abbr|b|bdi|cite|code|em|i|q|s|small|span|strong|sub|sup|u)\b/i;

// French sets its guillemets off with a space (« comme ceci »). Once the marks
// become English ones that space is an orphan. Before a word it is not: the mark
// there is an apostrophe (JCDL ’26), and the space parts two words.
const SPACE = '[ \\t\\u00A0\\u202F]+';
const ORPHAN_AFTER_OPEN = new RegExp(`([${LEFT_DOUBLE}${LEFT_SINGLE}])${SPACE}`, 'g');
const ORPHAN_BEFORE_CLOSE = new RegExp(
	`${SPACE}([${RIGHT_DOUBLE}${RIGHT_SINGLE}])(?![\\p{L}\\p{N}])`,
	'gu'
);

const NO_BREAK_SPACE = '\u00A0';
const SPACE_BEFORE_MARK = / (?=[:;?!])/g;
const SPACE_IN_NUMBER = /\b(\d{1,3}) (?=\d{3}\b)/g;
const SPACE_IN_DATE =
	/\b(\d{1,2}) (?=(?:January|February|March|April|May|June|July|August|September|October|November|December|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b)/g;
// Not in the middle of a longer run (an ORCID iD), hence the look to each side.
const HYPHEN_IN_YEARS = /(^|[^\d-])(1\d{3}|20\d{2})-(?=(?:1\d{3}|20\d{2})(?![\d-]))/g;
const SPACED_HYPHEN = /(\S) - (?=\S)/g;
const SPACED_DASH = /(\S) – (?=\S)/g;
const BOUND_DASH = `$1${NO_BREAK_SPACE}– `;

/**
 * Curl every quotation mark in a string, reading each mark's direction from its
 * position. `demote` collapses doubles to singles, for text about to be wrapped
 * in double marks of its own. `before` is the character the text follows, when
 * it continues a run of prose that markup interrupted.
 */
function curlQuotes(text: string, demote: boolean, before?: string): string {
	const chars = Array.from(text);
	const curled = chars
		.map((char, i) => {
			if (!QUOTE_MARK.test(char)) return char;

			const isSingle = demote || SINGLE_MARK.test(char);
			const open = isSingle ? LEFT_SINGLE : LEFT_DOUBLE;
			const close = isSingle ? RIGHT_SINGLE : RIGHT_DOUBLE;

			if (ALWAYS_OPENS.test(char)) return open;
			if (ALWAYS_CLOSES.test(char)) return close;

			const prev = i === 0 ? before : chars[i - 1];
			const next = chars[i + 1];

			// Between two word characters it is an apostrophe, not a quotation:
			// l'ouvrage, Islam's, d'Ivoire.
			if (SINGLE_MARK.test(char) && prev && next && WORD_CHAR.test(prev) && WORD_CHAR.test(next)) {
				return RIGHT_SINGLE;
			}

			return prev === undefined || OPENS_QUOTATION.test(prev) ? open : close;
		})
		.join('');

	const typeset = curled
		.replace(ORPHAN_AFTER_OPEN, '$1')
		.replace(ORPHAN_BEFORE_CLOSE, '$1')
		.replace(SPACE_BEFORE_MARK, NO_BREAK_SPACE)
		.replace(SPACE_IN_NUMBER, `$1${NO_BREAK_SPACE}`)
		.replace(SPACE_IN_DATE, `$1${NO_BREAK_SPACE}`)
		.replace(HYPHEN_IN_YEARS, '$1$2–')
		.replace(SPACED_HYPHEN, BOUND_DASH);

	// Two dashes set off an aside, and the first of them belongs to the words it
	// opens, so only a dash on its own is bound.
	return typeset.match(SPACED_DASH)?.length === 1
		? typeset.replace(SPACED_DASH, BOUND_DASH)
		: typeset;
}

/**
 * Typesets the quotation marks and apostrophes in a plain-text string, leaving
 * the level of each quotation as it is:
 *
 *   Cluster of Excellence "Africa Multiple"  →  Cluster of Excellence “Africa Multiple”
 *   Cahiers d'études africaines              →  Cahiers d’études africaines
 *   Les « imams chocos »                     →  Les “imams chocos”
 *
 * For plain text only — never pass a string that carries markup, since the
 * quotes around an attribute value would be curled along with the prose.
 */
export function typesetQuotes(text: string | undefined | null): string {
	if (!text) return '';
	return curlQuotes(text, false);
}

/**
 * Same as `typesetQuotes`, for a string that carries markup: only the text
 * between tags is typeset, so quotes around attribute values survive intact.
 *
 * For the trusted static markup in the data files (`<em>`, `<a href>`) — not a
 * general HTML parser, and never for untrusted input.
 */
export function typesetQuotesInHtml(html: string | undefined | null): string {
	if (!html) return '';
	// A mark straight after an inline tag reads its direction from the text
	// before the tag: in `"<a>Title</a>".` the second mark follows "e" and
	// closes the quotation, where on its own it would start the segment and open
	// one. Any other tag (a paragraph, a line break) starts a new run of prose.
	let before: string | undefined;
	return html.replace(/<[^>]*>|[^<]+/g, (segment) => {
		if (segment.startsWith('<')) {
			if (!INLINE_TAG.test(segment)) before = undefined;
			return segment;
		}
		const curled = curlQuotes(segment, false, before);
		before = Array.from(segment).at(-1);
		return curled;
	});
}

/**
 * A title that is *itself* nothing but a quotation needs no second pair of
 * marks — drop its own and let the wrapper supply them, so the citation reads
 * “Some Title” rather than “‘Some Title’”.
 */
function unwrapWholeQuotation(title: string): string {
	if (title.length < 3) return title;

	const first = title[0]!;
	const last = title[title.length - 1]!;
	if (!DOUBLE_MARK.test(first) || !DOUBLE_MARK.test(last)) return title;

	const inner = title.slice(1, -1);
	// Another double mark inside means the outer pair is not the only quotation;
	// leave the title alone and let demotion sort the nesting out.
	return DOUBLE_MARK.test(inner) ? title : inner.trim();
}

/**
 * Wraps a title in typographic double quotes for citation display, demoting any
 * quotation the title already carries to single marks:
 *
 *   Workshop “Religions on Campus”  →  “Workshop ‘Religions on Campus’”
 *   Islam's "Peripheries": …        →  “Islam’s ‘Peripheries’: …”
 */
export function quoteTitle(title: string | undefined | null): string {
	const trimmed = title?.trim();
	if (!trimmed) return '';
	return LEFT_DOUBLE + curlQuotes(unwrapWholeQuotation(trimmed), true) + RIGHT_DOUBLE;
}
