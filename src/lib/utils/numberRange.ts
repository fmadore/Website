/**
 * A range of numbers (pages, a double issue) as it is printed. The records
 * spell one with a hyphen, `625-646`, which is what a keyboard has; every line
 * a reader sees sets the closed-up en dash, so the dateline, the rail, the
 * reference and the CV cannot print the same range two ways. BibTeX has its
 * own `--` (`bibtexGenerator.ts`).
 */
export function numberRange(range: string | number | null | undefined): string {
	return String(range ?? '')
		.trim()
		.replace(/(\d)\s*[-–]\s*(?=\d)/g, '$1–');
}
