<!--
RankedBars — a ranked list of counts, set as the proportion ledger.

It replaces the ECharts horizontal bar chart (talks by type and by country,
two-word phrases). A ranked bar chart is a list with a length beside each
entry, so it is set as one: the house `.proportion-ledger` row from
`viz-page.css`, a hanging key, an `.hbar` against the largest count, and the
count printed at the end. Nothing waits on a canvas library, nothing hides in
a tooltip, and a screen reader reads an ordered list of keys and counts, so the
plate needs neither a data table nor a description string.

The bar is a length, not a share: the top entry fills the track and the rest
are drawn against it, which is what a ranking asks. The language sections,
where the bars are shares of a whole, keep their own markup.

A row can link to the index filtered to its key; the phrases cannot (no index
filters on a phrase of the full text), so theirs are plain.
-->
<script lang="ts" module>
	export interface RankedBarRow {
		/** Stable identity for the keyed each, e.g. the raw type key. */
		id: string;
		label: string;
		value: number;
		/** Where the key links, e.g. the index filtered to it. */
		href?: string;
	}
</script>

<script lang="ts">
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	let {
		rows,
		label,
		max: fixedMax = undefined,
		itemSingular = 'entry',
		itemPlural = 'entries'
	}: {
		rows: RankedBarRow[];
		/** The list's accessible name; the section heading already shows it. */
		label: string;
		/**
		 * The count a full bar stands for. Defaults to the largest row; a
		 * paginated list passes the largest of all pages, so a bar keeps its
		 * length from one page to the next.
		 */
		max?: number;
		/** What one count counts: a talk, an occurrence. */
		itemSingular?: string;
		itemPlural?: string;
	} = $props();

	const max = $derived(fixedMax ?? Math.max(0, ...rows.map((row) => row.value)));
	const pct = (value: number) => (max === 0 ? 0 : (value / max) * 100).toFixed(1);
</script>

<ol class="proportion-ledger ranked-bars" aria-label={label}>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves the index path and appends its filter query -->
	{#each rows as row (row.id)}
		<li>
			<div class="proportion-row">
				{#if row.href}
					<a class="proportion-key ranked-key" rel="nofollow" href={row.href}>
						{typesetQuotes(row.label)}
					</a>
				{:else}
					<span class="proportion-key">{typesetQuotes(row.label)}</span>
				{/if}
				<span class="hbar" style="--pct: {pct(row.value)}%" aria-hidden="true"></span>
				<span class="proportion-meta">
					{row.value}<span class="sr-only"> {row.value === 1 ? itemSingular : itemPlural}</span>
				</span>
			</div>
		</li>
	{/each}
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</ol>

<style>
	/*
	 * A ranked key is a name or a phrase, often two words: wider than a
	 * language name, so the key track takes more of the row. The bar still
	 * keeps the larger share, and a long key wraps rather than truncates.
	 */
	.ranked-bars :global(.proportion-row) {
		grid-template-columns: minmax(8rem, 14rem) 1fr auto;
	}

	.ranked-bars :global(.proportion-meta) {
		min-width: 4ch;
	}

	.ranked-key {
		text-decoration: none;
	}

	.ranked-key:hover {
		color: var(--color-accent);
		text-decoration: underline;
		text-decoration-thickness: var(--border-width-thin);
		text-underline-offset: 0.2em;
	}

	.ranked-key:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	/* A key that links takes the 44px touch floor. */
	@media (--touch) {
		.ranked-key {
			display: flex;
			align-items: center;
			min-height: 44px;
		}
	}

	@media (--sm-down) {
		.ranked-bars :global(.proportion-row) {
			grid-template-columns: minmax(6rem, 9rem) 1fr auto;
		}
	}
</style>
