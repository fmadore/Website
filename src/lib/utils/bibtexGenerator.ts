import type { Publication } from '#lib/types/index.ts';
import type { Contributor } from '#lib/types/contributor.ts';
import { getContributorName } from '#lib/utils/contributor.ts';
import { parseAuthorName, splitNames, toLastFirstFormat } from '#lib/utils/nameUtils.ts';
import { stripHtml } from '#lib/utils/textUtils.ts';

/**
 * A name as BibTeX should read it. It files a name under its last word, so one
 * whose family name has several ("Ngue Um", "El Matine") is written "Last,
 * First"; every other keeps its credited form.
 */
function bibtexName(contributor: Contributor): string {
	return parseAuthorName(contributor).last?.includes(' ')
		? toLastFirstFormat(contributor)
		: getContributorName(contributor);
}

// Helper function to format authors for BibTeX
function formatAuthors(authors: readonly Contributor[] | undefined): string {
	if (!authors || authors.length === 0) return '';
	return authors.map(bibtexName).map(escapeBibtex).join(' and ');
}

// Helper function to format page ranges for BibTeX
function formatPageRange(pages: string): string {
	// Replace various dash types with BibTeX double dash
	return pages
		.replace(/[-–—]/g, '--') // Replace hyphen, en-dash, em-dash with double hyphen
		.replace(/\s*--\s*/g, '--'); // Remove spaces around double dashes
}

// Helper function to escape special BibTeX characters
function escapeBibtex(text: string | undefined): string {
	if (!text) return '';
	return text
		.replace(/\\/g, '\\\\') // Must escape backslashes first
		.replace(/\{/g, '\\{')
		.replace(/\}/g, '\\}')
		.replace(/%/g, '\\%')
		.replace(/\$/g, '\\$')
		.replace(/&/g, '\\&')
		.replace(/#/g, '\\#')
		.replace(/_/g, '\\_')
		.replace(/\^/g, '\\^')
		.replace(/~/g, '\\~');
}

// Helper function to get BibTeX month string
function getBibtexMonth(dateISO: string | undefined): string | undefined {
	if (!dateISO) return undefined;
	const parts = dateISO.split('-');
	if (parts.length >= 2) {
		const monthNum = parseInt(parts[1]!, 10);
		if (monthNum >= 1 && monthNum <= 12) {
			return ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'][
				monthNum - 1
			];
		}
	}
	return undefined;
}

/**
 * The BibTeX entry type of each publication type. A `Record`, so a new
 * publication type fails the type-check until it is given one here. An edited
 * special issue is the one exception, settled in `entryTypeOf`.
 *
 * Working papers join reports as @techreport: the entry type that carries an
 * issuing body (institution) plus a series number. BibTeX has no entry for an
 * encyclopedia article, which is a signed piece in an edited work, as a chapter
 * is, nor for a blog post, which keeps its host in `howpublished`.
 */
const ENTRY_TYPES: Record<Publication['type'], string> = {
	article: 'article',
	'bulletin-article': 'article',
	'special-issue': 'article',
	book: 'book',
	chapter: 'incollection',
	encyclopedia: 'incollection',
	'conference-proceedings': 'inproceedings',
	report: 'techreport',
	'working-paper': 'techreport',
	'phd-dissertation': 'phdthesis',
	'masters-thesis': 'mastersthesis',
	blogpost: 'misc'
};

function entryTypeOf({ type, isEditedWork }: Publication): string {
	// The issue itself is the work, credited to its editors.
	if (type === 'special-issue' && isEditedWork) return 'book';
	return ENTRY_TYPES[type] ?? 'misc';
}

/** The work a chapter, encyclopedia entry or proceedings paper appeared in. */
function hostTitle({ type, book, encyclopediaTitle, proceedingsTitle }: Publication) {
	if (type === 'encyclopedia') return encyclopediaTitle;
	if (type === 'conference-proceedings') return proceedingsTitle;
	return book;
}

// Helper function to validate required fields for each BibTeX entry type
function validateRequiredFields(publication: Publication, bibtexType: string): string[] {
	const warnings: string[] = [];

	switch (bibtexType) {
		case 'article':
			if (!publication.authors || publication.authors.length === 0) warnings.push('author');
			if (!publication.title) warnings.push('title');
			if (!publication.journal) warnings.push('journal');
			if (!publication.dateISO && !publication.year) warnings.push('year');
			break;
		case 'book':
			if (!publication.authors || publication.authors.length === 0) {
				// For edited books, editors are in the authors field, so we need either authors or editors
				if (
					!publication.editors ||
					(Array.isArray(publication.editors) && publication.editors.length === 0) ||
					(typeof publication.editors === 'string' && !publication.editors.trim())
				) {
					warnings.push('author/editor');
				}
			}
			if (!publication.title) warnings.push('title');
			if (!publication.publisher) warnings.push('publisher');
			if (!publication.dateISO && !publication.year) warnings.push('year');
			break;
		case 'incollection':
			if (!publication.authors || publication.authors.length === 0) warnings.push('author');
			if (!publication.title) warnings.push('title');
			if (!hostTitle(publication)) warnings.push('booktitle');
			if (!publication.publisher) warnings.push('publisher');
			if (!publication.dateISO && !publication.year) warnings.push('year');
			break;
		case 'inproceedings':
			if (!publication.authors || publication.authors.length === 0) warnings.push('author');
			if (!publication.title) warnings.push('title');
			if (!hostTitle(publication)) warnings.push('booktitle');
			if (!publication.dateISO && !publication.year) warnings.push('year');
			break;
		case 'phdthesis':
		case 'mastersthesis':
			if (!publication.authors || publication.authors.length === 0) warnings.push('author');
			if (!publication.title) warnings.push('title');
			if (!publication.university) warnings.push('school');
			if (!publication.dateISO && !publication.year) warnings.push('year');
			break;
		case 'techreport':
			if (!publication.authors || publication.authors.length === 0) warnings.push('author');
			if (!publication.title) warnings.push('title');
			if (!publication.publisher && !publication.institution) warnings.push('institution');
			if (!publication.dateISO && !publication.year) warnings.push('year');
			break;
		case 'unpublished':
			if (!publication.authors || publication.authors.length === 0) warnings.push('author');
			if (!publication.title) warnings.push('title');
			// Note field is required but we auto-generate it, so no check needed
			break;
		// For misc, booklet, manual, proceedings - fewer required fields
		case 'booklet':
		case 'manual':
			if (!publication.title) warnings.push('title');
			break;
		case 'proceedings':
			if (!publication.title) warnings.push('title');
			if (!publication.dateISO && !publication.year) warnings.push('year');
			break;
	}

	return warnings;
}

export function generateBibtex(publication: Publication): string {
	const bibtexFields: string[] = [];
	const id = publication.id;
	const bibtexType = entryTypeOf(publication);

	// Validate required fields and add warnings as comments
	const missingFields = validateRequiredFields(publication, bibtexType);
	let warningComment = '';
	if (missingFields.length > 0) {
		warningComment = `% WARNING: Missing required fields for ${bibtexType}: ${missingFields.join(', ')}\n`;
	}

	// Common fields
	if (publication.title) bibtexFields.push(`  title = {${escapeBibtex(publication.title)}}`);

	// Authors / Editors based on type
	if (bibtexType === 'book' && (publication.isEditedVolume || publication.isEditedWork)) {
		// For edited volumes/works, the main authors are actually editors
		if (publication.authors && publication.authors.length > 0) {
			// These are editors for an edited work
			bibtexFields.push(`  editor = {${formatAuthors(publication.authors)}}`);
		} else if (typeof publication.editors === 'string' && publication.editors) {
			bibtexFields.push(`  editor = {${formatAuthors(splitNames(publication.editors))}}`);
		} else if (Array.isArray(publication.editors) && publication.editors.length > 0) {
			bibtexFields.push(`  editor = {${formatAuthors(publication.editors)}}`);
		}
	} else if (publication.authors && publication.authors.length > 0) {
		// Ensure authors array is not empty
		bibtexFields.push(`  author = {${formatAuthors(publication.authors)}}`);
	}

	if (publication.dateISO) {
		const yearPart = publication.dateISO.split('-')[0];
		if (yearPart) bibtexFields.push(`  year = {${escapeBibtex(yearPart)}}`);

		const monthName = getBibtexMonth(publication.dateISO);
		if (monthName) bibtexFields.push(`  month = ${monthName}`); // Unquoted month abbreviation
	} else if (publication.year) {
		bibtexFields.push(`  year = {${publication.year}}`);
	}

	// An abstract may carry inline markup (`<i>hadj</i>`), which BibTeX would
	// print as written.
	if (publication.abstract)
		bibtexFields.push(`  abstract = {${escapeBibtex(stripHtml(publication.abstract))}}`);
	// Verbatim fields: BibLaTeX and Zotero read both as written, so an escaped
	// underscore would become part of the address and break it.
	if (publication.doi) bibtexFields.push(`  doi = {${publication.doi}}`);
	if (publication.url) bibtexFields.push(`  url = {${publication.url}}`);
	if (publication.language)
		bibtexFields.push(`  language = {${escapeBibtex(publication.language)}}`);

	const notes: string[] = [];
	if (publication.prefacedBy) {
		notes.push(`Prefaced by ${escapeBibtex(publication.prefacedBy)}.`);
	}
	// Add other generic notes if necessary in the future by pushing to this array

	// Type-specific fields
	switch (bibtexType) {
		case 'article':
			if (publication.journal)
				bibtexFields.push(`  journal = {${escapeBibtex(publication.journal)}}`);
			if (publication.volume) bibtexFields.push(`  volume = {${escapeBibtex(publication.volume)}}`);
			if (publication.issue) bibtexFields.push(`  number = {${escapeBibtex(publication.issue)}}`);
			if (publication.pages)
				bibtexFields.push(`  pages = {${escapeBibtex(formatPageRange(publication.pages))}}`);
			if (publication.issn) bibtexFields.push(`  issn = {${escapeBibtex(publication.issn)}}`);
			break;
		case 'book': // Regular books, edited volumes and edited special issues
			if (publication.type === 'special-issue') {
				if (publication.journal)
					bibtexFields.push(`  journal = {${escapeBibtex(publication.journal)}}`);
				if (publication.volume)
					bibtexFields.push(`  volume = {${escapeBibtex(publication.volume)}}`);
				if (publication.issue) bibtexFields.push(`  number = {${escapeBibtex(publication.issue)}}`);
				if (publication.issn) bibtexFields.push(`  issn = {${escapeBibtex(publication.issn)}}`);
			}
			if (publication.publisher)
				bibtexFields.push(`  publisher = {${escapeBibtex(publication.publisher)}}`);
			if (publication.placeOfPublication)
				bibtexFields.push(`  address = {${escapeBibtex(publication.placeOfPublication)}}`);
			if (publication.isbn) bibtexFields.push(`  isbn = {${escapeBibtex(publication.isbn)}}`);
			if (publication.series) bibtexFields.push(`  series = {${escapeBibtex(publication.series)}}`);
			if (publication.pageCount && publication.pageCount > 0)
				bibtexFields.push(`  pages = {${publication.pageCount}}`);
			break;
		case 'incollection': // Chapters and encyclopedia entries
		case 'inproceedings':
			if (hostTitle(publication))
				bibtexFields.push(`  booktitle = {${escapeBibtex(hostTitle(publication))}}`);
			if (publication.publisher)
				bibtexFields.push(`  publisher = {${escapeBibtex(publication.publisher)}}`);
			if (publication.placeOfPublication)
				bibtexFields.push(`  address = {${escapeBibtex(publication.placeOfPublication)}}`);
			if (publication.pages)
				bibtexFields.push(`  pages = {${escapeBibtex(formatPageRange(publication.pages))}}`);

			if (typeof publication.editors === 'string' && publication.editors) {
				// Split string by comma or 'and', then format correctly
				const editorArray = splitNames(publication.editors);
				if (editorArray.length > 0) {
					bibtexFields.push(`  editor = {${formatAuthors(editorArray)}}`);
				}
			} else if (Array.isArray(publication.editors) && publication.editors.length > 0) {
				bibtexFields.push(`  editor = {${formatAuthors(publication.editors)}}`);
			}

			if (publication.series) bibtexFields.push(`  series = {${escapeBibtex(publication.series)}}`);
			if (publication.volume) bibtexFields.push(`  volume = {${escapeBibtex(publication.volume)}}`); // Volume of the book
			if (publication.isbn) bibtexFields.push(`  isbn = {${escapeBibtex(publication.isbn)}}`); // ISBN of the book
			break;
		case 'phdthesis':
		case 'mastersthesis':
			if (publication.university)
				bibtexFields.push(`  school = {${escapeBibtex(publication.university)}}`);
			if (publication.placeOfPublication)
				bibtexFields.push(`  address = {${escapeBibtex(publication.placeOfPublication)}}`); // University's address
			if (publication.advisors && publication.advisors.length > 0) {
				notes.push(`Advisors: ${formatAuthors(publication.advisors)}.`);
			}
			break;
		case 'techreport':
			if (publication.institution || publication.publisher)
				bibtexFields.push(
					`  institution = {${escapeBibtex(publication.institution || publication.publisher)}}`
				);
			if (publication.series) bibtexFields.push(`  series = {${escapeBibtex(publication.series)}}`);
			if (publication.volume) bibtexFields.push(`  volume = {${escapeBibtex(publication.volume)}}`);
			if (publication.reportNumber || publication.issue)
				bibtexFields.push(
					`  number = {${escapeBibtex(publication.reportNumber || publication.issue)}}`
				);
			if (publication.pages)
				bibtexFields.push(`  pages = {${escapeBibtex(formatPageRange(publication.pages))}}`);
			if (publication.placeOfPublication)
				bibtexFields.push(`  address = {${escapeBibtex(publication.placeOfPublication)}}`);
			break;
		case 'misc': // Blog posts: the blog is the venue
			if (publication.publisher)
				bibtexFields.push(`  howpublished = {${escapeBibtex(publication.publisher)}}`);
			if (publication.issn) bibtexFields.push(`  issn = {${escapeBibtex(publication.issn)}}`);
			break;
	}

	if (publication.tags && publication.tags.length > 0)
		bibtexFields.push(`  keywords = {${publication.tags.map(escapeBibtex).join(', ')}}`);

	if (notes.length > 0) {
		bibtexFields.push(`  note = {${notes.join(' ')}}`);
	}

	const fieldsString = bibtexFields.join(',\n  ');

	return `${warningComment}@${bibtexType}{${id},\n  ${fieldsString}\n}`;
}
