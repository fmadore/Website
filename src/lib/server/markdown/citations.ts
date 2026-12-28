/**
 * Markdown twin of `/publications/citations`: every citing work read so
 * far, the passages in which it cites the site's publications, and how far
 * the works citing each publication have been read.
 *
 * Built from the same joined rows the page's server load hands it
 * (`buildCitationContextSections`, `buildCitingWorkRows`), so the twin quotes
 * exactly what the page quotes, and is complete where the page is filtered and
 * paged.
 */
import type { CitationPassage } from '#lib/types/citationContext.ts';
import { author } from '#lib/data/siteConfig.ts';
import {
	CITING_WORK_KIND_LABELS,
	type CitationContextSection,
	type CitedPublication,
	type CitingWorkRow
} from '#lib/utils/citationContexts.ts';
import { joinNames } from '#lib/utils/nameUtils.ts';
import { blocks, bullets, document, entries, groupByYear, inline, link, section } from './markdown';
import { markdownUrl, pageUrl, resolveLink, SITE } from './site';

/** Where a passage sits, as the page's apparatus line prints it. */
function apparatus(passage: CitationPassage): string {
	return [
		passage.page ? `p. ${passage.page}` : '',
		passage.citedAs ?? '',
		passage.inNote ? 'in a note' : '',
		passage.checkedBy === 'reader' ? 'read from print' : ''
	]
		.filter(Boolean)
		.join(' · ');
}

/** One quotation, with its apparatus under it. */
function quotation(passage: CitationPassage): string {
	const where = apparatus(passage);
	return `> ${inline(passage.text)}${where ? `\n>\n> — ${inline(where)}` : ''}`;
}

const twinLink = (pub: CitedPublication) => link(pub.title, markdownUrl(`/publications/${pub.id}`));

/** One citing work: its byline and source, then the publications it cites and the passages. */
function citingWork(work: CitingWorkRow): string {
	const title = work.url ? link(work.title, resolveLink(work.url)) : `*${inline(work.title)}*`;
	const byline = `**${inline(work.authors.join(', '))} (${work.year}).** ${title}.${
		work.source ? ` ${inline(work.source)}.` : ''
	}`;
	const meta = `${CITING_WORK_KIND_LABELS[work.kind]} · ${work.language}`;
	return blocks(
		`${byline}\n${inline(meta)}`,
		...work.groups.map((group) =>
			blocks(
				`Cites ${joinNames(group.publications.map(twinLink))}:`,
				...group.passages.map(quotation)
			)
		)
	);
}

const names = (list: { authors: string[]; year: number }[]) =>
	list.map((work) => `${work.authors.join(', ')} (${work.year})`).join('; ');

/** One publication's row of the coverage table. */
function coverageRow(pub: CitationContextSection): string {
	const figures = [
		`${pub.quoted.length} quoted`,
		pub.bibliographyOnly.length > 0 && `${pub.bibliographyOnly.length} bibliography only`,
		pub.notCoveredCount > 0 && `${pub.notCoveredCount} not covered yet`
	]
		.filter(Boolean)
		.join(', ');
	const head = `${twinLink(pub)} (${pub.year}): ${figures}.`;
	return pub.bibliographyOnly.length > 0
		? `${head}\nBibliography only: ${inline(names(pub.bibliographyOnly))}.`
		: head;
}

/** `/publications/citations.md` */
export function citationsMarkdown(
	sections: readonly CitationContextSection[],
	works: readonly CitingWorkRow[]
): string {
	const passages = works.reduce((sum, work) => sum + work.passageCount, 0);
	const models = [...new Set(sections.flatMap((section) => section.models))];
	const fromPrint = works
		.flatMap((work) => work.groups.flatMap((group) => group.passages))
		.filter((passage) => passage.checkedBy === 'reader').length;
	const pilot = sections.find((section) => section.id === 'salafism-cote-divoire-2016');

	return document(
		'# Citations in context',
		`Experimental. How other scholars use ${author.name}'s work, in their own words: the sentences in which citing works cite his publications, with the page they appear on. ${entries(works.length)}, ${passages} ${passages === 1 ? 'passage' : 'passages'}. This is the complete list; the [web page](${pageUrl('/publications/citations')}) shows it a page at a time, with filters. Each publication's JSON record carries the same passages on its \`citedBy\` entries, at ${SITE}/api/publications.json.`,
		section(
			'About this experiment',
			`This is an experiment, and a work in progress. It tests whether a language model can recover, from the full texts of the works that cite ${author.name}'s, the sentences in which they do so.${
				pilot
					? ` A pilot covered one article, ${link(pilot.title, markdownUrl(`/publications/${pilot.id}`))} (${pilot.year}); the page now covers every publication with a recorded citation, as far as a full text of the works that cite it was at hand.`
					: ''
			} The rest are not covered yet; the coverage list below says how many.`,
			`${models.length > 0 ? `${inline(models.join(' and '))}, ${models.length === 1 ? 'a language model' : 'language models'} made by Anthropic, located the passages in the full text of the citing works, and a script then checked each one word for word against that text. ` : ''}${
				fromPrint > 0
					? `${fromPrint === 1 ? 'One passage was' : `${fromPrint} passages were`} read from a printed copy instead, and ${fromPrint === 1 ? 'is' : 'are'} marked as such. `
					: ''
			}The check confirms that each quotation is exact, not that it is attached to the right publication, so errors remain possible. Note numbers are removed. The quotations remain the work of their authors, and each entry links to its source.`
		),
		...groupByYear(works).map(([year, items]) => section(year, ...items.map(citingWork))),
		section(
			'Coverage',
			'How far the works citing each publication have been read. A work is quoted when it cites the publication in its text; some list it in their bibliography only, and some are not covered yet.',
			bullets(sections.map(coverageRow))
		)
	);
}
