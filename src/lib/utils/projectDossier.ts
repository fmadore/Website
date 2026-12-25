/**
 * The shape of a research project page's data, as its server load
 * (`#lib/server/researchProjectPage.ts`) hands it over, and the two pure steps
 * the "Related publications" panel takes in the browser: tally the types, then
 * narrow and cut.
 */
import type { ResearchProject } from '#lib/types/research.ts';

/** How many rows a related-work panel prints. */
export const PANEL_ROWS = 6;

/** One publication or talk, reduced to what its panel row prints. */
export interface ProjectOutputRow {
	id: string;
	title: string;
	/** BCP-47 `lang` for a title not in English (`titleLangAttr`). */
	titleLang?: string;
	date: string;
	/** The record's type key, which the publication chips filter on. */
	type: string;
	/** The same type as the row and the chip print it. */
	typeLabel: string;
	byline: string;
	excerpt?: string;
}

/** One grant, reduced to what the Funding panel prints. */
export interface ProjectGrantRow {
	id: string;
	funder: string;
	title: string;
	projectTitle?: string;
	dateRange: string;
	amount?: string;
	status?: string;
	coApplicants?: string;
}

export interface ResearchProjectPage {
	project: ResearchProject;
	/** Co-directors: the record's own, or the headline grant's co-applicants. */
	directors: string[];
	funder?: string;
	/** Formatted grant figures, e.g. "€53,670 + €60,410". */
	grantAmount?: string;
	grantStatus?: string;
	/** How many awards the figures cover. */
	grantCount: number;
	grants: ProjectGrantRow[];
	/** Every publication of the project, newest first. */
	publications: ProjectOutputRow[];
	/** The latest talks, at most {@link PANEL_ROWS}. */
	talks: ProjectOutputRow[];
	jsonLd: string;
}

export interface OutputTypeTally {
	type: string;
	label: string;
	count: number;
}

/** The types present in a set, each with its tally, commonest first. */
export function outputTypes(rows: readonly ProjectOutputRow[]): OutputTypeTally[] {
	const tallies = new Map<string, OutputTypeTally>();
	for (const { type, typeLabel } of rows) {
		const tally = tallies.get(type);
		if (tally) tally.count += 1;
		else tallies.set(type, { type, label: typeLabel, count: 1 });
	}
	return [...tallies.values()].sort((a, b) => b.count - a.count || (a.type < b.type ? -1 : 1));
}

/**
 * The rows a panel prints: narrowed to one type first, then cut to its length,
 * so a chip finds the records the unfiltered panel had no room for.
 */
export function panelRows(
	rows: readonly ProjectOutputRow[],
	type: string | null = null
): ProjectOutputRow[] {
	return (type ? rows.filter((row) => row.type === type) : rows).slice(0, PANEL_ROWS);
}
