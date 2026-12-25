<!--
CrossTabTable — a two-way count table, shaded by count.

It replaces the ECharts treemap that drew talks by research project. Projects
by kinds of talk is a contingency table: a handful of rows, a handful of
columns. The treemap set it as nested rectangles, so "conference papers" in
one project and in the next sat in different blocks with different shapes and
could not be compared. Here each kind keeps its column, so the comparison is a
glance down it, and each project keeps its row, closed by its total and a bar.

Every figure is printed. The ink behind a cell only repeats it so the busy
cells stand out: one hue, light to dark, kept light enough that the figure
on it stays readable. A cell or a row head can link to the index filtered to
it, so the table is also a way into the talks it counts.

It is a native <table>, so it needs no separate data table and no description
string: a screen reader reads it as what it is.
-->
<script lang="ts">
	import '#styles/components/count-table.css';
	import CountCell from './CountCell.svelte';
	import { openOnLatest } from '#lib/attachments/openOnLatest.ts';
	import type { CrossTab } from '#lib/utils/vizAggregation.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	let {
		table,
		caption,
		rowHeading,
		totalLabel = 'All',
		rowLabel = (key: string) => key,
		columnLabel = (key: string) => key,
		rowHref = undefined,
		cellHref = undefined,
		itemSingular = 'item',
		itemPlural = 'items',
		fit = false,
		compact = false
	}: {
		table: CrossTab;
		/** Read out before the rows; the section heading already shows it. */
		caption: string;
		/** Head of the row-key column: "Project". */
		rowHeading: string;
		/** Head of the totals row: "All projects". */
		totalLabel?: string;
		rowLabel?: (key: string) => string;
		columnLabel?: (key: string) => string;
		/** Where a row head links, e.g. the index filtered to that project. */
		rowHref?: (row: string) => string;
		/** Where a non-zero cell links, e.g. the index filtered to both keys. */
		cellHref?: (row: string, column: string) => string;
		itemSingular?: string;
		itemPlural?: string;
		/**
		 * Take the content's width instead of the column's. A table of three
		 * columns stretched to the full measure sets each row key 800px from
		 * its figures; fitted, the eye goes straight across.
		 */
		fit?: boolean;
		/**
		 * Narrow columns for a run of years (the citation matrix). Where they do
		 * not all fit, the table opens on the recent ones.
		 */
		compact?: boolean;
	} = $props();

	const noun = (n: number) => (n === 1 ? itemSingular : itemPlural);
	const rowName = (key: string) => typesetQuotes(rowLabel(key));
</script>

<div class="count-scroll" {@attach compact && openOnLatest('.crosstab-col')}>
	<table class={['count-table crosstab', { 'crosstab--fit': fit, 'crosstab--compact': compact }]}>
		<caption class="sr-only">{caption}</caption>
		<thead>
			<tr>
				<th scope="col" class="count-key">{rowHeading}</th>
				{#each table.columns as column (column.key)}
					<th scope="col" class="crosstab-col">{columnLabel(column.key)}</th>
				{/each}
				<th scope="col" class="crosstab-total-head">Total</th>
			</tr>
		</thead>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves the index path and appends its filter query -->
		<tbody>
			{#each table.rows as row (row.key)}
				<tr>
					<th scope="row" class="count-key count-row crosstab-row">
						{#if rowHref}
							<a class="count-row-link" rel="nofollow" href={rowHref(row.key)}>
								{rowName(row.key)}
							</a>
						{:else}
							{rowName(row.key)}
						{/if}
					</th>
					{#each row.cells as n, i (table.columns[i]!.key)}
						{const column = $derived(table.columns[i]!.key)}
						<td>
							{#if n === 0}
								<span class="count-fill crosstab-empty">
									<span aria-hidden="true">·</span><span class="sr-only">0</span>
								</span>
							{:else}
								<CountCell
									count={n}
									max={table.maxCell}
									href={cellHref?.(row.key, column)}
									label="{n} {noun(n)}: {rowName(row.key)}, {columnLabel(column)}"
								/>
							{/if}
						</td>
					{/each}
					<td>
						<span class="count-total-figure">{row.total}</span>
						<span
							class="hbar"
							style="--pct: {((row.total / table.maxRowTotal) * 100).toFixed(1)}%"
							aria-hidden="true"
						></span>
					</td>
				</tr>
			{/each}
		</tbody>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
		<tfoot>
			<tr>
				<th scope="row" class="count-key count-row count-row--total crosstab-row">{totalLabel}</th>
				{#each table.columns as column (column.key)}
					<td class="count-foot">{column.total}</td>
				{/each}
				<td>
					<span class="count-total-figure">{table.total}</span>
				</td>
			</tr>
		</tfoot>
	</table>
</div>

<style>
	/* The shared ledger of figures is count-table.css; what is here is the
	 * widths of this table's columns, in its three settings. */
	.crosstab {
		min-width: 40rem;
	}

	.crosstab--fit {
		width: auto;
		min-width: 0;
	}

	.crosstab-col {
		width: 6.5rem;
		text-align: center;
	}

	.crosstab-total-head {
		width: 9rem;
	}

	.crosstab-row {
		min-width: 11rem;
	}

	.crosstab--compact .crosstab-col {
		width: 2.75rem;
		min-width: 2.5rem;
	}

	.crosstab--compact .crosstab-row {
		min-width: 14rem;
		max-width: 22rem;
	}

	.crosstab--compact .crosstab-total-head {
		width: 6.5rem;
	}

	/* The key column is sticky, so what it takes comes off the figures: narrower,
	 * talks by project fits a tablet whole, and a phone keeps room for more years. */
	@media (--lg-down) {
		.crosstab-row {
			min-width: 8rem;
		}

		.crosstab--compact .crosstab-row {
			min-width: 11rem;
		}
	}

	@media (--sm-down) {
		.crosstab--compact .crosstab-row {
			min-width: 9.5rem;
		}
	}

	/* Block-level, so the whole head cell is the target, not just the type. */
	.count-row-link {
		display: block;
	}

	.crosstab-empty {
		color: var(--color-text-muted);
		font-weight: var(--font-weight-normal);
	}

	@media print {
		.crosstab,
		.crosstab .crosstab-row,
		.crosstab .crosstab-col {
			min-width: 0;
		}
	}
</style>
