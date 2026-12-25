/**
 * What a research project page prints, prepared for its server load.
 *
 * The dossier is assembled from four datasets: the project record, its grants,
 * its publications and its talks. The page prints a few dozen lines of them,
 * so the join happens here and the client receives those lines rather than the
 * datasets. Everything is gathered by `projectName`, the key the structured
 * data uses too, so the graph names exactly the work the page lists.
 */
import { allCommunicationSummaries } from '#lib/data/communications/summaries.ts';
import { allGrants } from '#lib/data/grants/index.ts';
import { allPublicationSummaries } from '#lib/data/publications/summaries.ts';
import { PANEL_EXCERPT_LENGTH } from '#lib/data/publications/summaryConfig.ts';
import { researchProject } from '#lib/data/research/index.ts';
import type { CommunicationSummary, Grant, PublicationSummary } from '#lib/types/index.ts';
import { getContributorNames } from '#lib/utils/contributor.ts';
import { formatGrantAmount, projectFunder, projectGrants } from '#lib/utils/grants.ts';
import { titleLangAttr } from '#lib/utils/languageUtils.ts';
import { formatAuthorsCompact } from '#lib/utils/nameUtils.ts';
import {
	panelRows,
	type ProjectGrantRow,
	type ProjectOutputRow,
	type ResearchProjectPage
} from '#lib/utils/projectDossier.ts';
import { PUBLICATION_TYPE_PANEL_LABELS } from '#lib/utils/publicationTypeLabels.ts';
import { buildResearchProjectGraph } from '#lib/utils/researchProjectJsonLd.ts';
import { getCommunicationTypeBadge } from '#lib/utils/typeUtils.ts';

const newestFirst = (a: string, b: string) => new Date(b).getTime() - new Date(a).getTime();

/**
 * The panel's own cut of an already-cut excerpt, at the last whole word before
 * the limit. The summaries suffice: the excerpt they carry is longer than this.
 */
function panelExcerpt(text: string | undefined): string | undefined {
	if (!text || text.length <= PANEL_EXCERPT_LENGTH) return text || undefined;
	const cut = text.slice(0, PANEL_EXCERPT_LENGTH);
	const lastSpace = cut.lastIndexOf(' ');
	return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.]+$/, '') + '…';
}

function outputRow(
	record: PublicationSummary | CommunicationSummary,
	type: string,
	typeLabel: string
): ProjectOutputRow {
	return {
		id: record.id,
		title: record.title,
		titleLang: titleLangAttr(record.language),
		date: record.date,
		type,
		typeLabel,
		byline: formatAuthorsCompact(getContributorNames(record.authors)),
		excerpt: panelExcerpt(record.abstractExcerpt)
	};
}

const grantRow = (grant: Grant): ProjectGrantRow => ({
	id: grant.id,
	funder: grant.funder,
	title: grant.title,
	projectTitle: grant.projectTitle,
	dateRange: grant.dateRangeString,
	amount: formatGrantAmount(grant),
	status: grant.status,
	coApplicants: grant.coApplicants?.join(', ')
});

/**
 * The figures the rail reports: every awarded grant carrying an amount, oldest
 * first, so a project carried by several awards states all of its support
 * (€53,670 + €60,410) rather than only the newest line. Listing rather than
 * summing keeps awards in different currencies honest and matches the itemised
 * Funding panel. A project with no award yet falls back to its headline grant,
 * so a submitted or turned-down record still reads with its own status.
 */
function ledgerGrants(grants: readonly Grant[]): Grant[] {
	const awarded = grants.filter((grant) => grant.status === 'Awarded' && grant.amount);
	if (awarded.length > 0) return awarded.reverse();
	return grants[0]?.amount ? [grants[0]] : [];
}

/** The page of the project `id`; throws, and so fails the build, on an unknown id. */
export function researchProjectPage(id: string): ResearchProjectPage {
	const project = researchProject(id);
	const ofProject = (record: { project?: string }) => record.project === project.projectName;

	// Most recently started first: the first is the headline grant, whose funder
	// and co-applicants fill the rail unless the record states its own.
	const grants = projectGrants(project, allGrants);
	const figures = ledgerGrants(grants);
	const directors = project.coDirectors?.length
		? project.coDirectors
		: (grants[0]?.coApplicants ?? []);

	return {
		project,
		directors,
		funder: projectFunder(project, allGrants),
		grantAmount: figures.map(formatGrantAmount).join(' + ') || undefined,
		grantStatus: figures[0]?.status,
		grantCount: figures.length,
		grants: grants.map(grantRow),
		// All of them, not the printed few: the panel's type chips count and
		// filter the whole set before it is cut to its length.
		publications: allPublicationSummaries
			.filter(ofProject)
			.sort((a, b) => newestFirst(a.dateISO, b.dateISO))
			.map((pub) => outputRow(pub, pub.type, PUBLICATION_TYPE_PANEL_LABELS[pub.type] || pub.type)),
		talks: panelRows(
			allCommunicationSummaries
				.filter(ofProject)
				.sort((a, b) => newestFirst(a.dateISO, b.dateISO))
				.map((talk) => {
					const type = talk.type ?? 'conference';
					return outputRow(talk, type, getCommunicationTypeBadge(type));
				})
		),
		jsonLd: buildResearchProjectGraph(project, {
			publications: allPublicationSummaries,
			communications: allCommunicationSummaries,
			directors
		})
	};
}
