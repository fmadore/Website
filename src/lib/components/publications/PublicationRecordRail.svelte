<!--
PublicationRecordRail — block one of the publication metadata rail.

What identifies the record: the cover plate, the "Record" ledger, and the
selectable formatted reference under Cite. Rendered into <RecordLayout>'s
`railPrimary` snippet, so below --lg it sits directly beneath the masthead
and its action bar, ahead of the document.

The interactive access and citation controls (Open publication, Copy
reference, Download BibTeX) live in <PublicationActions> under the masthead
byline so they stay above the fold without duplicating buttons here.

The other half of the old <PublicationAside> — tags and key terms — is
<PublicationIndexRail>, which belongs *after* the document it indexes.
-->
<script lang="ts">
	import { basePrefix } from '#lib/utils/paths.ts';
	import type { Publication } from '#lib/types/index.ts';
	import RecordLedger, { type MetaRow } from '#lib/components/molecules/RecordLedger.svelte';
	import { formatReferenceHtml } from '#lib/utils/citationFormatter.ts';
	import { resolveImagePath } from '#lib/utils/imageVariants.ts';
	import RecordPlate from '#lib/components/molecules/RecordPlate.svelte';
	import { numberRange } from '#lib/utils/numberRange.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	interface Props {
		publication: Publication;
		/** Human-readable type badge (e.g. 'Journal Article'). */
		typeLabel: string;
		/** Internal research-project URL for the Project ledger row, when mapped. */
		projectUrl?: string;
	}

	let { publication, typeLabel, projectUrl }: Props = $props();

	// Cover image (aside plate). Prefer the dedicated cover; fall back to hero.
	const coverSrc = $derived(
		resolveImagePath(publication.image ?? publication.heroImage?.src, basePrefix())
	);
	const coverAlt = $derived(
		typesetQuotes(publication.heroImage?.alt ?? `Cover of ${publication.title}`)
	);

	// ── Metadata ledger rows — render only fields present in the data. ──────────
	const metadataRows = $derived.by((): MetaRow[] => {
		const rows: MetaRow[] = [];
		// Ledger values are journal / publisher / university / advisor fields —
		// prose, not identifiers — so they take the display register. The DOI row
		// passes its raw value through as the href and only the printed copy is
		// typeset (a curled apostrophe in a DOI would break the link).
		const push = (key: string, value: string | undefined | null, extra: Partial<MetaRow> = {}) => {
			if (value != null && String(value).trim() !== '') {
				rows.push({ key, value: typesetQuotes(String(value)), ...extra });
			}
		};

		push('Type', typeLabel);

		// A working paper's series plays the role a journal plays elsewhere, so it
		// leads the volume/issue rows below rather than sitting with the imprint.
		const isWorkingPaper = publication.type === 'working-paper';
		if (isWorkingPaper) {
			push('Series', publication.series);
		}

		// Journal-family fields.
		if (
			['article', 'special-issue', 'bulletin-article', 'working-paper'].includes(publication.type)
		) {
			push('Journal', publication.journal);
			push('Volume', publication.volume);
			push('Issue', numberRange(publication.issue));
		}

		// Host fields: the book a chapter is in, the proceedings a paper is in.
		const isChapter = publication.type === 'chapter';
		const isProceedings = publication.type === 'conference-proceedings';
		if (isChapter) push('In', publication.book);
		if (isProceedings) push('Proceedings', publication.proceedingsTitle);
		if (isChapter || isProceedings) {
			push(
				'Editors',
				Array.isArray(publication.editors) ? publication.editors.join(', ') : publication.editors
			);
		}
		if (isProceedings) {
			push(
				'Conference',
				[publication.conferenceName, publication.conferenceLocation].filter(Boolean).join(', ')
			);
		}
		if (publication.type === 'encyclopedia') {
			push('Encyclopedia', publication.encyclopediaTitle);
		}

		push('Publisher', publication.publisher);
		push('Place', publication.placeOfPublication);
		if (!isWorkingPaper) push('Series', publication.series);

		// Thesis fields.
		if (['masters-thesis', 'phd-dissertation'].includes(publication.type)) {
			push('University', publication.university);
			push('Department', publication.department);
			push('Advisors', (publication.advisors ?? []).join(', '));
		}

		push('Date', publication.date);
		push('Pages', numberRange(publication.pages || publication.pageCount));
		push('Language', publication.language);
		push('ISBN', publication.isbn);
		push('ISSN', publication.issn);

		if (publication.doi) {
			push('DOI', publication.doi, {
				href: `https://doi.org/${publication.doi}`,
				external: true,
				accent: true,
				icon: 'academicons:doi'
			});
		}

		push('Countries', (publication.country ?? []).join(' · '));

		if (publication.project) {
			push('Project', publication.project, {
				href: projectUrl,
				accent: true
			});
		}

		return rows;
	});

	// ── Cite ───────────────────────────────────────────────────────────────────
	// The formatted reference is set here as real, selectable text — keeping
	// the italics a bibliography owes its host (or, for a book, its title) and
	// serving as the fallback if the clipboard is ever denied. The copy and
	// BibTeX actions live directly under the masthead byline (<PublicationActions>)
	// so they stay above the fold without duplicating controls in the rail.
	const referenceHtml = $derived(formatReferenceHtml(publication, { doi: true }));
</script>

<RecordPlate src={coverSrc} alt={coverAlt} caption="Fig. 1. Cover." />

<RecordLedger rows={metadataRows} />

<!-- ═══ CITE ═══
     The record's own formatted reference, selectable on screen and printed on
     paper. Interactive copy/export actions live under the byline. -->
<div class="cite-block" id="pub-cite">
	<h2 class="rail-label">Cite</h2>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- Safe: formatReferenceHtml escapes the data fields; the only markup is its own <em> -->
	<p class="cite-reference">{@html referenceHtml}</p>
</div>

<style>
	/* The action stack moved under the masthead byline, so the formatted
	 * reference closes the Cite block without trailing margin. */
	.cite-block .cite-reference:last-child {
		margin-bottom: 0;
	}
</style>
