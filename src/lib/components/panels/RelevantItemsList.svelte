<!--
RelevantItemsList — the ledger of a project's publications or talks, and the
link to the index filtered on the project. The rows arrive prepared by the
page's server load (`#lib/server/researchProjectPage.ts`).
-->
<script lang="ts">
	import { type Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { pageHref } from '#lib/utils/paths.ts';
	import type { ProjectOutputRow } from '#lib/utils/projectDossier.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	interface Props {
		title: string;
		/** Id for the heading, which names the section. */
		headingId: string;
		items: readonly ProjectOutputRow[];
		/** Reader-facing plural for the link, e.g. "publications", "talks & events". */
		collectionLabel: string;
		/** Base path of a row's own page, e.g. "/publications". */
		basePath: string;
		/** The index the "All …" link opens, filtered on the project. */
		viewAllPath: string;
		projectName: string;
		filters?: Snippet;
	}

	let {
		title,
		headingId,
		items,
		collectionLabel,
		basePath,
		viewAllPath,
		projectName,
		filters
	}: Props = $props();

	const viewAllUrl = $derived(
		pageHref(`${viewAllPath}?project=${encodeURIComponent(projectName)}`)
	);

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const itemHref = (id: string) => resolve(`${basePath}/${id}` as any);
</script>

<section class="section section--flush" aria-labelledby={headingId}>
	<div class="section-head relevant-head">
		<h2 id={headingId} class="section-title">{title}</h2>
		{@render filters?.()}
	</div>

	<!-- Dated, keyed records, so: the ledger. The whole row is the one anchor. -->
	<ol class="ledger ledger--ruled relevant-ledger">
		{#each items as item (item.id)}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pre-resolved via resolve() -->
				<a class="ledger-row relevant-row" href={itemHref(item.id)}>
					<span class="ledger-key">
						<span>{item.date}</span>
						<span class="ledger-status">{item.typeLabel}</span>
					</span>
					<span class="ledger-content">
						<span class="ledger-title relevant-title" lang={item.titleLang}>
							{typesetQuotes(item.title)}
						</span>
						{#if item.byline}
							<span class="relevant-byline">{typesetQuotes(item.byline)}</span>
						{/if}
						{#if item.excerpt}
							<span class="ledger-desc">{typesetQuotes(item.excerpt)}</span>
						{/if}
					</span>
				</a>
			</li>
		{/each}
	</ol>

	<!-- eslint-disable svelte/no-navigation-without-resolve -- base-prefixed by pageHref() -->
	<a class="ledger-action ledger-action--standalone" href={viewAllUrl} rel="nofollow">
		All {collectionLabel} in this project<span aria-hidden="true">&nbsp;→</span>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</section>

<style>
	/* The type chips sit beside the title while they fit and drop under it when
	 * a project has many types. */
	.relevant-head {
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--space-sm) var(--space-lg);
	}

	/* The key track holds "3 December 2026" and "Forthcoming" on one line. */
	.relevant-ledger {
		--ledger-key-w: 10.5rem;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	/* The row is the anchor, so it owns its own link language: no prose underline,
	 * ink at rest, the title warming to pine under the pointer or focus. */
	.relevant-row {
		text-decoration: none;
		color: inherit;
	}

	.relevant-row:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	/* One step below the reading column beside it: the panel is apparatus
	 * pointing at the record, not a second reading column. */
	.relevant-title {
		font-size: var(--font-size-lg);
		transition: color var(--duration-fast) var(--ease-out);
	}

	.relevant-row:hover .relevant-title {
		color: var(--color-accent);
	}

	/* Same reason as the title: the excerpt is apparatus beside a reading column,
	 * so it sets at the note size the retired card used rather than at the
	 * idiom's reading size. */
	.relevant-row :global(.ledger-desc) {
		font-size: var(--font-size-sm);
	}

	/* Byline — the document voice, one step under the title, as on a
	 * bibliography row (`.bib-byline`). */
	.relevant-byline {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		font-style: italic;
		line-height: var(--line-height-snug);
		color: var(--color-text-light);
	}

	@media (--sm-down) {
		.relevant-title {
			font-size: var(--font-size-base);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.relevant-title {
			transition: none;
		}
	}
</style>
