<!--
PublicationActions — the primary action bar of a publication record.

Placed directly under the masthead byline via <RecordLayout>'s `actions`
snippet: left-aligned in the reading column on desktop, and immediately above
the cover plate on phones so both opening and citing the work land inside the
first viewport. The formatted reference itself stays selectable in the rail's
Cite block (`#pub-cite`), with no duplicate buttons below.
-->
<script lang="ts">
	import ExternalLink from '#lib/components/atoms/ExternalLink.svelte';
	import { resolve } from '$app/paths';
	import type { Publication } from '#lib/types/index.ts';
	import { formatReferenceText } from '#lib/utils/citationFormatter.ts';
	import { createCopyFeedback } from '#lib/utils/clipboard.svelte.ts';

	interface Props {
		publication: Publication;
	}

	let { publication }: Props = $props();

	// The curated address first: a `url` points at the version the author chose
	// (a PDF, a repository copy). Failing that the DOI is the access route, not
	// merely an identifier — records with a DOI alone still get an access CTA.
	const accessHref = $derived(
		publication.url ?? (publication.doi ? `https://doi.org/${publication.doi}` : undefined)
	);
	const extraLinks = $derived(
		(publication.additionalUrls ?? []).filter((link) => link.url && link.label)
	);

	// Plain-text reference for the clipboard — the same formatter that renders
	// the selectable HTML reference in the rail's Cite block.
	const reference = $derived(formatReferenceText(publication, { doi: true }));

	const copyFeedback = createCopyFeedback();

	const COPY_LABELS = {
		idle: 'Copy reference',
		copied: 'Reference copied',
		failed: 'Copy failed'
	} as const;

	const statusAnnouncement = $derived(
		copyFeedback.state === 'copied'
			? 'Reference copied.'
			: copyFeedback.state === 'failed'
				? 'Copy failed. Select the formatted reference under Cite below.'
				: ''
	);

	function copyReference() {
		void copyFeedback.copy(reference);
	}
</script>

<div class="pub-actions">
	<div class="pub-actions-row">
		{#if accessHref}
			<ExternalLink href={accessHref} class="btn btn-accent pub-action-primary" glyph>
				Open publication
			</ExternalLink>
		{/if}

		<button
			type="button"
			onclick={copyReference}
			class={[
				'btn btn-outline-primary pub-action-copy',
				{
					'pub-action-copy--copied': copyFeedback.state === 'copied',
					'pub-action-copy--failed': copyFeedback.state === 'failed'
				}
			]}
		>
			{COPY_LABELS[copyFeedback.state]}
		</button>

		<!-- The prerendered record itself, so it downloads without JavaScript. -->
		<a
			href={resolve('/publications/[id].bib', { id: publication.id })}
			download="{publication.id}.bib"
			class="btn btn-outline-primary"
		>
			Download BibTeX
		</a>

		{#each extraLinks as link (link.url)}
			<ExternalLink href={link.url} class="btn btn-outline-secondary pub-action-extra" glyph>
				{link.label}
			</ExternalLink>
		{/each}
	</div>

	<span class="sr-only" role="status">{statusAnnouncement}</span>

	{#if copyFeedback.state === 'failed'}
		<p class="pub-actions-fallback">
			Clipboard unavailable. Select the formatted reference under
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- in-page anchor -->
			<a href="#pub-cite" class="pub-actions-fallback-link">Cite</a> below.
		</p>
	{/if}
</div>

<style>
	.pub-actions {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.pub-actions-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2-5);
	}

	/* Reserve the width of the confirmed label on wider screens so clicking
	 * "Copy reference" never shifts "Download BibTeX" beside it. */
	.pub-action-copy {
		min-width: 14.5em;
	}

	/* Confirmed: pine for the one thing that just happened. Hover inverts to
	 * a solid pine fill under inverted ink so contrast stays well above AA in
	 * both daylight and midnight. */
	.pub-action-copy--copied {
		color: var(--color-accent);
		border-color: var(--color-accent);
	}

	.pub-action-copy--copied:hover:not(:disabled) {
		background: var(--color-accent);
		color: var(--color-text-inverted);
		border-color: var(--color-accent);
	}

	/* Failed: emphasis ink, never --color-danger — a denied clipboard is not
	 * the reader's mistake (the honest-state rule). */
	.pub-action-copy--failed {
		color: var(--color-text-emphasis);
		border-color: var(--color-primary);
	}

	.pub-actions-fallback {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-snug);
		color: var(--color-text-soft);
		max-width: var(--measure-note);
	}

	.pub-actions-fallback-link {
		color: var(--color-text-emphasis);
		text-decoration: underline;
		text-decoration-color: var(--color-accent);
		text-decoration-thickness: var(--rule-hairline);
		text-underline-offset: 0.2em;
		transition: color var(--duration-fast) var(--ease-out);
	}

	.pub-actions-fallback-link:hover {
		color: var(--color-accent);
	}

	.pub-actions-fallback-link:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	/* On a phone the primary CTA spans the measure and the two citation actions
	 * sit side by side beneath it, so all three stay compact and predictable in
	 * the first viewport without reflowing on state change. */
	@media (--sm-down) {
		.pub-actions-row {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: var(--space-2);
		}

		.pub-actions-row :global(.btn) {
			width: 100%;
			padding-inline: var(--space-3);
			white-space: normal;
		}

		.pub-actions-row :global(.pub-action-primary),
		.pub-actions-row :global(.pub-action-extra) {
			grid-column: 1 / -1;
		}

		.pub-action-copy {
			min-width: 0;
		}
	}

	/* On the narrowest phones (320px), stack into one column so two mono
	 * button labels never crowd each other. */
	@media (--2xs-down) {
		.pub-actions-row {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	/* Controls do not print (the Paper Rule); the formatted reference stays in
	 * the rail's Cite block. */
	@media print {
		.pub-actions {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pub-actions-fallback-link {
			transition: none;
		}
	}
</style>
