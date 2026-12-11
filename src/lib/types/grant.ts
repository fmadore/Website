// src/lib/types/grant.ts
export interface Grant {
	id: string; // Unique identifier (e.g., 'fritz-thyssen-2023')
	title: string; // e.g., 'Support for an international conference', 'Banting Postdoctoral Fellowship'
	projectTitle?: string; // Optional project title (e.g., 'Digital Humanities and AI in African Studies')
	funder: string; // e.g., 'Fritz Thyssen Foundation', 'SSHRC'
	project?: string; // Optional research project association for filtering
	startYear: number;
	endYear?: number | null; // Null or omitted if single year or ongoing
	dateRangeString: string; // Display string like '2023', '2018–2020'
	dateISOStart: string; // Start date for sorting, e.g., '2023-01-01'
	dateISOEnd?: string | null; // Optional end date for sorting
	amount?: number;
	currency?: string; // e.g., 'EUR', 'CAD'
	status?: 'Awarded' | 'Turned Down' | string; // Optional status
	details?: string; // Optional extra details
	coApplicants?: string[]; // Optional list of co-applicants
	url?: string; // Optional link to funder or grant page
	/** OpenAlex award id (`G…`), resolving at `https://openalex.org/G…`. */
	openAlexId?: `G${number}`;
	/** Funder's own award / project number (e.g., Volkswagen `0200839`, SSHRC `98798`). */
	funderAwardId?: string;
	/** Reconciled Wikidata item for the grant or funded research project (`Q…`). */
	wikidataId?: `Q${number}`;
}
