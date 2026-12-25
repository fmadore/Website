import { assetHref } from '#lib/utils/paths.ts';
/**
 * Layout primitives for the CV PDF (see pdfCvGenerator.ts for the design
 * brief). This module owns the typeset mechanics — page cursor, page breaks,
 * running foot, section heads, year gutter, ledger entries — plus the pure
 * helpers (font embedding, contact-link classification). The generator keeps
 * only the DOM reading and document orchestration.
 */
import {
	extractRichText,
	renderRichText,
	measureRichTextHeight,
	trimFragments,
	type TextFragment
} from '#lib/utils/pdfRichText.ts';
import { FONT_SIZE, SPACING, RULE, COLORS, LETTER_SPACING } from '#lib/utils/pdfDesignTokens.ts';

type JsPdf = import('jspdf').jsPDF;

/** Points to millimetres — the sheet is laid out in mm, type is set in pt. */
const PT_TO_MM = 25.4 / 72;

/** The three Ink + Signal voices resolved to registered jsPDF family names. */
export interface CvPdfVoices {
	DISPLAY: string;
	SERIF: string;
	MONO: string;
}

/**
 * CV PDF web fonts — the three Ink + Signal voices as static TTFs served from
 * /static/fonts/pdf. Registered into jsPDF's virtual file system at generation
 * time so the PDF renders in the real faces (Archivo / Newsreader / Spline Sans
 * Mono) instead of the Helvetica/Times/Courier stand-ins. Fetched on demand, so
 * they never touch the page's critical path.
 */
const CV_FONTS: { file: string; family: string; style: string }[] = [
	{ file: 'Archivo-Regular.ttf', family: 'Archivo', style: 'normal' },
	{ file: 'Archivo-Bold.ttf', family: 'Archivo', style: 'bold' },
	{ file: 'Newsreader-Regular.ttf', family: 'Newsreader', style: 'normal' },
	{ file: 'Newsreader-SemiBold.ttf', family: 'Newsreader', style: 'bold' },
	{ file: 'Newsreader-Italic.ttf', family: 'Newsreader', style: 'italic' },
	{ file: 'Newsreader-MediumItalic.ttf', family: 'Newsreader', style: 'bolditalic' },
	{ file: 'SplineSansMono-Regular.ttf', family: 'SplineSansMono', style: 'normal' },
	{ file: 'SplineSansMono-Bold.ttf', family: 'SplineSansMono', style: 'bold' }
];

/** Encode a font's bytes as base64 for jsPDF's VFS. Chunked so a large TTF
 * doesn't overflow the call stack via String.fromCharCode(...spread). */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
	const bytes = new Uint8Array(buffer);
	let binary = '';
	const chunkSize = 0x8000;
	for (let i = 0; i < bytes.length; i += chunkSize) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
	}
	return btoa(binary);
}

/**
 * Fetch and register the three CV voices into the jsPDF instance. Returns true
 * when every face loaded, false on any failure — the caller then falls back to
 * the standard PDF fonts so a font hiccup never blocks the download.
 */
export const CV_FONT_TIMEOUT_MS = 5000;

export async function registerCvFonts(pdf: JsPdf): Promise<boolean> {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), CV_FONT_TIMEOUT_MS);
	try {
		// Load the entire set before touching the document. A late response must not
		// mutate a PDF that has already selected its fallback voices.
		const fonts = await Promise.all(
			CV_FONTS.map(async (font) => {
				const response = await fetch(assetHref(`fonts/pdf/${font.file}`), {
					signal: controller.signal
				});
				if (!response.ok) throw new Error(`${font.file}: HTTP ${response.status}`);
				return { ...font, data: arrayBufferToBase64(await response.arrayBuffer()) };
			})
		);
		for (const { file, family, style, data } of fonts) {
			pdf.addFileToVFS(file, data);
			pdf.addFont(file, family, style);
		}
		return true;
	} catch (err) {
		if (import.meta.env.DEV) console.error('CV font embedding failed; using standard fonts:', err);
		return false;
	} finally {
		clearTimeout(timeout);
		controller.abort();
	}
}

/**
 * Classify a contact link by its actual hostname (not a substring match,
 * which would also accept e.g. "evil.com/github.com"). Returns null for
 * unrecognized links, which are then skipped.
 */
export function classifyContactLink(
	href: string,
	label: string
): { displayLabel: string; displayValue: string } | null {
	if (href.startsWith('mailto:')) return { displayLabel: 'Email:', displayValue: label };
	let url: URL;
	try {
		url = new URL(href);
	} catch {
		return null;
	}
	const host = url.hostname.toLowerCase();
	const isHost = (domain: string) => host === domain || host.endsWith(`.${domain}`);
	const pathValue = url.pathname.replace(/^\//, '').replace(/\/$/, '');
	if (isHost('frederickmadore.com')) return { displayLabel: 'Web:', displayValue: label };
	if (isHost('linkedin.com'))
		return {
			displayLabel: 'LinkedIn:',
			displayValue: url.pathname.split('/in/')[1]?.replace('/', '') || label
		};
	if (isHost('github.com')) return { displayLabel: 'GitHub:', displayValue: pathValue || label };
	if (isHost('orcid.org')) return { displayLabel: 'ORCID:', displayValue: pathValue || label };
	if (isHost('openalex.org'))
		return { displayLabel: 'OpenAlex:', displayValue: pathValue || label };
	return null;
}

/**
 * The typeset sheet: owns the y cursor, page geometry, and the rule-drawn
 * layout idioms (running foot, section heads, year gutter, ledger rows).
 */
export class CvPdfLayout {
	readonly pageWidth: number;
	readonly pageHeight: number;
	readonly contentWidth: number;
	y: number;
	/** Heads waiting for the row they open, each with the space it takes. */
	private heads: { height: number; set: () => void }[] = [];

	constructor(
		private readonly pdf: JsPdf,
		private readonly voices: CvPdfVoices,
		readonly margin: number
	) {
		this.pageWidth = pdf.internal.pageSize.getWidth();
		this.pageHeight = pdf.internal.pageSize.getHeight();
		this.contentWidth = this.pageWidth - 2 * margin;
		this.y = margin;
	}

	/** Close the current page (running foot) and start a fresh one. */
	newPage(): void {
		this.addPageNumber();
		this.pdf.addPage();
		this.y = this.margin;
	}

	/**
	 * Start a new page when fewer than `requiredSpace` mm remain, then set the
	 * heads that were waiting for whatever comes next. They are counted in, so a
	 * head is never the last thing on a page. Each used to reserve a fixed space
	 * for its first row instead, and a taller row left it behind.
	 */
	checkPageBreak(requiredSpace: number = 15): void {
		const heads = this.heads.splice(0);
		const needed = heads.reduce((sum, head) => sum + head.height, requiredSpace);
		if (this.y > this.pageHeight - this.margin - needed) this.newPage();
		for (const head of heads) head.set();
	}

	/** Space under a head, before its first row: set with the head. */
	addHeadSpace(height: number): void {
		this.heads.push({ height, set: () => (this.y += height) });
	}

	/**
	 * Page footer — running-foot metadata in the DATA voice (mono), closed
	 * by a faint hairline. Name/document label left, page number right.
	 */
	addPageNumber(): void {
		const { pdf } = this;
		const pageNum = pdf.internal.pages.length - 1;

		// Footer hairline
		pdf.setDrawColor(...COLORS.HAIRLINE);
		pdf.setLineWidth(RULE.FOOTER);
		pdf.line(this.margin, this.pageHeight - 14, this.pageWidth - this.margin, this.pageHeight - 14);

		// Name / document label on left — mono data voice
		pdf.setFontSize(FONT_SIZE.FOOTER);
		pdf.setFont(this.voices.MONO, 'normal');
		pdf.setTextColor(...COLORS.TEXT_MUTED);
		pdf.text('Frédérick Madore, PhD — Curriculum Vitae', this.margin, this.pageHeight - 9);

		// Page number on right — mono data voice
		pdf.text(`Page ${pageNum}`, this.pageWidth - this.margin, this.pageHeight - 9, {
			align: 'right'
		});

		pdf.setTextColor(...COLORS.TEXT);
	}

	/** Draw a full-content-width rule at the current cursor. */
	rule(weight: number, colour: readonly [number, number, number]): void {
		const { pdf } = this;
		pdf.setDrawColor(...colour);
		pdf.setLineWidth(weight);
		pdf.line(this.margin, this.y, this.pageWidth - this.margin, this.y);
	}

	/**
	 * Section head — a heavy ink rule, `--rule-gap`, then the title in the
	 * DISPLAY voice, exactly as `.cv-section-wrapper > section` draws it on
	 * screen. It used to set the title first and then draw a 0.2mm rule
	 * *underneath* it in the border colour: with the letterhead line, the
	 * pre-content separator and the footer all also at 0.2–0.3mm in that same
	 * colour, the export had four rules of one weight and no hierarchy at all,
	 * while RULE.SECTION and SPACING.SECTION_RULE_GAP — defined here for
	 * exactly this — went unused. Rule weight is how this system says what
	 * opens what.
	 *
	 * Set with the row that follows it: see `checkPageBreak`.
	 */
	addSection(title: string): void {
		const height =
			SPACING.SECTION_TOP +
			SPACING.SECTION_RULE_GAP +
			FONT_SIZE.SECTION_HEADING * PT_TO_MM +
			SPACING.SECTION_BOTTOM;
		this.heads.push({ height, set: () => this.setSection(title) });
	}

	private setSection(title: string): void {
		const { pdf } = this;
		this.y += SPACING.SECTION_TOP;

		this.rule(RULE.SECTION, COLORS.PRIMARY);
		this.y += SPACING.SECTION_RULE_GAP;

		// Section heading — DISPLAY voice, deep ink, title case. Title case (not
		// uppercase) keeps the editorial register rather than a CMS label.
		pdf.setFontSize(FONT_SIZE.SECTION_HEADING);
		pdf.setFont(this.voices.DISPLAY, 'bold');
		pdf.setTextColor(...COLORS.TEXT_EMPHASIS);
		// Seated by its top edge, not its baseline: jsPDF's default baseline
		// put the 13pt caps ~3.3mm *above* `y`, which is more than the 3.2mm
		// rule gap — so the rule struck through the head it was meant to open.
		pdf.text(title, this.margin, this.y, { baseline: 'top' });
		this.y += FONT_SIZE.SECTION_HEADING * PT_TO_MM;

		pdf.setTextColor(...COLORS.TEXT); // Reset text color
		this.y += SPACING.SECTION_BOTTOM;
	}

	/**
	 * Subsection label — the DATA voice: mono, uppercase and letterspaced
	 * (e.g. "DEGREES", "BOOKS"). A grouping key, not a heading, so it never
	 * competes with the Archivo section head above it. Set with the row that
	 * follows it: see `checkPageBreak`.
	 */
	addSubsectionLabel(label: string): void {
		const height = SPACING.SUBSECTION_TOP + SPACING.SUBSECTION_BOTTOM;
		this.heads.push({ height, set: () => this.setSubsectionLabel(label) });
	}

	private setSubsectionLabel(label: string): void {
		const { pdf } = this;
		this.y += SPACING.SUBSECTION_TOP;

		pdf.setFontSize(FONT_SIZE.SUBSECTION);
		pdf.setFont(this.voices.MONO, 'bold');
		pdf.setTextColor(...COLORS.TEXT_LIGHT);
		pdf.setCharSpace(LETTER_SPACING.LABEL);
		pdf.text(label.toUpperCase(), this.margin, this.y);
		pdf.setCharSpace(LETTER_SPACING.NONE);
		this.y += SPACING.SUBSECTION_BOTTOM;
		pdf.setTextColor(...COLORS.TEXT);
	}

	/*
	 * The hanging key — the DATA voice, faint ink, exactly as `.ledger-key` /
	 * `.cv-entry-year` sets it on screen. It was cast in the DISPLAY voice at
	 * body size in full ink: a bold Archivo "2019-24" is a headline standing
	 * where the page hangs a mono stamp, which is the one error the Two Voices
	 * Rule calls unforgivable, and the export was the only place it survived.
	 *
	 * `current` marks the standing record (an ongoing appointment) in pine, the
	 * one accent the web CV spends on a key. Numeric years sit at FONT_SIZE.YEAR;
	 * long word labels ("Forthcoming", a skills category) would overrun the
	 * fixed gutter and collide with the entry text, so they auto-shrink to fit
	 * the column instead of widening it, keeping every entry's content
	 * indentation identical.
	 */
	drawYearLabel(
		label: string,
		x: number,
		y: number,
		columnWidth: number,
		current: boolean = false
	): number {
		const { pdf } = this;
		// Leaves the pen in the key's face, at the size it is set at.
		const lines = this.wrapKey(label, columnWidth - (x - this.margin));
		pdf.setTextColor(...(current ? COLORS.ACCENT : COLORS.TEXT_MUTED));
		for (const [i, line] of lines.entries()) {
			pdf.text(line, x, y + i * SPACING.LINE_HEIGHT_TIGHT);
		}
		pdf.setTextColor(...COLORS.TEXT);
		pdf.setFont(this.voices.SERIF, 'normal');
		pdf.setFontSize(FONT_SIZE.BODY); // reset for following body text
		// One line below the key's last, where `renderRichText` also leaves off,
		// so that a multi-line key can hold the row open past a one-line entry.
		return y + lines.length * SPACING.LINE_HEIGHT_TIGHT;
	}

	/** The lines a hanging key takes in a column of `width` mm. */
	private wrapKey(label: string, width: number): string[] {
		const { pdf } = this;
		pdf.setFont(this.voices.MONO, 'normal');
		pdf.setFontSize(FONT_SIZE.YEAR);
		// Less a ~1mm gutter before the content column.
		const maxWidth = width - 1;
		const text = label.toUpperCase();
		// A key wider than its column wraps at its spaces, as the web key does —
		// "2024, 2015, 2014" becomes two lines. Only a single unbreakable word
		// wider than the column ("FORTHCOMING") shrinks, and no further than 6pt.
		// Shrinking a multi-year key had left it running under the content.
		const words = text.split(' ');
		const widest = Math.max(...words.map((w) => pdf.getTextWidth(w)));
		if (widest > maxWidth && maxWidth > 0) {
			pdf.setFontSize(Math.max(6, (FONT_SIZE.YEAR * maxWidth) / widest));
		}
		const lines: string[] = [];
		let line = '';
		for (const word of words) {
			const candidate = line ? `${line} ${word}` : word;
			if (line && maxWidth > 0 && pdf.getTextWidth(candidate) > maxWidth) {
				lines.push(line);
				line = word;
			} else {
				line = candidate;
			}
		}
		if (line) lines.push(line);
		return lines;
	}

	/**
	 * Render a ledger entry (year column + rich-text content with optional
	 * detail lines) — the shared shape between subsection entries and
	 * top-level entries.
	 *
	 * A detail line is cast as the screen casts it. A `.cv-detail` is the
	 * entry's own prose a step down, in ink; a `.cv-note` is the same in muted
	 * ink; a `.dh-links` address row is apparatus and takes the DATA voice,
	 * with its key in bold muted caps. All three used to be forced into muted
	 * serif italic, which put addresses in the prose voice and cost every
	 * journal and dissertation title the italic that marks it as a title.
	 */
	renderLedgerEntry(
		year: string,
		contentDiv: Element,
		currentColumnWidth: number,
		isCurrent: boolean = false
	): void {
		const { pdf, contentWidth } = this;
		// Get main text and nested detail lines separately
		const clone = contentDiv.cloneNode(true) as HTMLElement;

		// Detail lines, in document order: paragraphs, direct child blocks and
		// the CV's own detail and note classes (a note may be a `<span>`).
		const details: { fragments: TextFragment[]; mono: boolean; light: boolean }[] = [];
		clone.querySelectorAll('p, :scope > div, .cv-detail, .cv-note').forEach((el) => {
			// Already taken with an enclosing detail line.
			if (!clone.contains(el)) return;
			const mono = el.classList.contains('dh-links');
			const fragments = trimFragments(extractRichText(el));
			if (mono) {
				// The mono face ships in two weights and no italic.
				for (const f of fragments) {
					if (f.style === 'italic') f.style = 'normal';
					else if (f.style === 'bolditalic') f.style = 'bold';
				}
			}
			if (fragments.length > 0) {
				details.push({ fragments, mono, light: el.classList.contains('cv-note') });
			}
			el.remove();
		});
		const detailFont = (d: { mono: boolean }) => (d.mono ? this.voices.MONO : this.voices.SERIF);
		const detailSize = (d: { mono: boolean }) =>
			d.mono ? FONT_SIZE.ADDRESS : FONT_SIZE.BODY_SMALL;

		// Get main fragments
		const mainFragments = trimFragments(extractRichText(clone));

		// Calculate height
		let estimatedHeight = 0;
		if (mainFragments.length > 0) {
			estimatedHeight += measureRichTextHeight(
				pdf,
				mainFragments,
				contentWidth - currentColumnWidth,
				FONT_SIZE.BODY,
				SPACING.LINE_HEIGHT_TIGHT
			);
		}

		// Add height for nested paragraphs
		details.forEach((detail) => {
			estimatedHeight +=
				measureRichTextHeight(
					pdf,
					detail.fragments,
					contentWidth - currentColumnWidth,
					detailSize(detail),
					SPACING.LINE_HEIGHT_TIGHT,
					detailFont(detail)
				) + SPACING.PARAGRAPH_GAP;
		});

		// The row is as tall as the longer of its two columns.
		const keyHeight = this.wrapKey(year, currentColumnWidth).length * SPACING.LINE_HEIGHT_TIGHT;
		estimatedHeight = Math.max(estimatedHeight, keyHeight);

		// The hairline and the space between it and the row's first baseline are
		// part of the row for page-break purposes. The estimate is the row's real
		// advance and no more: it used to add a spare line per block, so a row
		// that fitted was sent to the next page and each sheet closed short.
		estimatedHeight += SPACING.ENTRY_PAD_TOP + SPACING.LINE_HEIGHT_TIGHT;
		this.checkPageBreak(estimatedHeight);

		// The row's own hairline, drawn above it exactly as `.cv-entry`'s
		// `border-top` does on screen. The docstring claimed "ledger rows
		// separated by ink hairlines, exactly like the web CVEntry" while
		// RULE.HAIRLINE and SPACING.ENTRY_PAD_TOP sat unused and the export
		// shipped an unruled list.
		this.rule(RULE.HAIRLINE, COLORS.HAIRLINE);
		this.y += SPACING.ENTRY_PAD_TOP + SPACING.LINE_HEIGHT_TIGHT;

		// Year/Category column (wraps a multi-year key; shrinks only an
		// unbreakable word like "Forthcoming"). It holds the row open when the
		// key runs longer than the content beside it.
		// The key hangs flush with the rules and heads, as it does on screen.
		const keyBottom = this.drawYearLabel(year, this.margin, this.y, currentColumnWidth, isCurrent);

		// Render main text
		if (mainFragments.length > 0) {
			this.y = renderRichText(
				pdf,
				mainFragments,
				this.margin + currentColumnWidth,
				this.y,
				contentWidth - currentColumnWidth,
				FONT_SIZE.BODY,
				SPACING.LINE_HEIGHT_TIGHT
			);
			// Tighter gap when detail lines follow. The trailing line that used
			// to close a detail-free entry now lives above the next row's
			// hairline instead, so the inter-row interval is unchanged.
			this.y += details.length > 0 ? SPACING.PARAGRAPH_GAP : 0;
		}

		// Render detail lines (reviews, amounts, co-applicants, addresses…)
		details.forEach((detail, idx) => {
			const colour = detail.light ? COLORS.TEXT_LIGHT : COLORS.TEXT;
			pdf.setTextColor(...colour);

			this.y = renderRichText(
				pdf,
				detail.fragments,
				this.margin + currentColumnWidth,
				this.y,
				contentWidth - currentColumnWidth,
				detailSize(detail),
				SPACING.LINE_HEIGHT_TIGHT,
				detailFont(detail),
				// An address row's key (SITE, CODE, DATA) is muted, as on screen.
				detail.mono ? COLORS.TEXT_LIGHT : undefined,
				[...colour]
			);

			pdf.setTextColor(...COLORS.TEXT);
			// Tight gap between detail lines; the last one closes on the next
			// row's hairline.
			this.y += idx < details.length - 1 ? SPACING.PARAGRAPH_GAP : 0;
		});

		// A wrapped key may run past a one-line content column; the row ends
		// where its longer column ends.
		this.y = Math.max(this.y, keyBottom);
		this.y += SPACING.ENTRY_GAP;
	}
}
