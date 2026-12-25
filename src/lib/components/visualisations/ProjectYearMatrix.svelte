<!--
ProjectYearMatrix — research projects by year: each project's recorded period
against its outputs per year.

It replaces the ECharts Gantt chart both visualisation pages drew. The Gantt
set the period as a coloured bar and the outputs as markers floating over it,
so the count a marker stood for lived in a tooltip and "how many in 2019, across
projects?" could not be read at all. Here each year keeps its column: a cell
prints the outputs of its project and year, shaded by count like the cross-tab,
and the recorded period is a 3px ink rule under the years it covers. Work that
appeared before the funding started or after it ended sits off the rule, which
was the Gantt's point and stays the matrix's.

Every figure is printed, the footer totals each year, and a cell links to the
index filtered to its project and year. It is a native <table>, so it needs no
separate data table and no description string. The Gantt's hover list of
titles is gone with it: a figure's link opens those titles instead.
-->
<script lang="ts">
	import '#styles/components/count-table.css';
	import CountCell from './CountCell.svelte';
	import { openOnLatest } from '#lib/attachments/openOnLatest.ts';
	import { buildProjectYearMatrix, type ProjectTimelineEntry } from '#lib/utils/vizAggregation.ts';
	import { periodLabel } from '#lib/utils/projectPeriod.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	let {
		data,
		caption,
		buildYear,
		rowHref = undefined,
		cellHref = undefined,
		itemSingular = 'item',
		itemPlural = 'items'
	}: {
		data: ProjectTimelineEntry[];
		/** Read out before the rows; the section heading already shows it. */
		caption: string;
		/** The year that has happened: later columns hold forthcoming work. */
		buildYear: number;
		/** Where a row head links, e.g. the index filtered to that project. */
		rowHref?: (project: string) => string;
		/** Where a non-zero cell links, e.g. the index filtered to project and year. */
		cellHref?: (project: string, year: number) => string;
		itemSingular?: string;
		itemPlural?: string;
	} = $props();

	const matrix = $derived(buildProjectYearMatrix(data));
	const noun = (n: number) => (n === 1 ? itemSingular : itemPlural);

	function cellLabel(n: number, project: string, year: number, inPeriod: boolean): string {
		const where = inPeriod ? 'within the recorded period' : 'outside the recorded period';
		const when = year > buildYear ? `${year}, forthcoming` : String(year);
		return `${n} ${noun(n)}: ${project}, ${when}, ${where}`;
	}
</script>

<div class="count-scroll" {@attach openOnLatest('.matrix-year')}>
	<table class="count-table project-matrix">
		<caption class="sr-only">{caption}</caption>
		<thead>
			<tr>
				<th scope="col" class="count-key matrix-key-col">Project</th>
				{#each matrix.years as year (year)}
					<th scope="col" class={['matrix-year', { forthcoming: year > buildYear }]}>
						{year}{#if year > buildYear}<span class="sr-only"> (forthcoming)</span>{/if}
					</th>
				{/each}
				<th scope="col" class="matrix-total-head">Total</th>
				<th scope="col" class="matrix-total-head">Outside period</th>
			</tr>
		</thead>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves the index path and appends its filter query -->
		<tbody>
			{#each matrix.rows as { entry, cells } (entry.name)}
				<tr>
					<th scope="row" class="count-key count-row matrix-key-col">
						{#if rowHref}
							<a class="count-row-link" rel="nofollow" href={rowHref(entry.name)}>
								{typesetQuotes(entry.name)}
							</a>
						{:else}
							{typesetQuotes(entry.name)}
						{/if}
						<span class="matrix-period">{periodLabel(entry.period)}</span>
					</th>
					{#each cells as { year, items, inPeriod } (year)}
						{const n = $derived(items.length)}
						<td class={['matrix-cell', { 'in-period': inPeriod }]}>
							{#if n === 0}
								<span class="sr-only">0</span>
							{:else}
								<CountCell
									count={n}
									max={matrix.maxCell}
									href={cellHref?.(entry.name, year)}
									label={cellLabel(n, entry.name, year, inPeriod)}
									forthcoming={year > buildYear}
								/>
							{/if}
						</td>
					{/each}
					<td class="matrix-total">
						<span class="count-total-figure">{entry.items.length}</span>
						<span
							class="hbar"
							style="--pct: {((entry.items.length / matrix.maxRowTotal) * 100).toFixed(1)}%"
							aria-hidden="true"
						></span>
					</td>
					<td class="matrix-outside">{entry.period ? entry.outsidePeriod : '–'}</td>
				</tr>
			{/each}
		</tbody>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
		<tfoot>
			<tr>
				<th scope="row" class="count-key count-row count-row--total matrix-key-col">
					All projects
				</th>
				{#each matrix.columnTotals as n, i (matrix.years[i])}
					<td class="count-foot">{n || ''}<span class="sr-only">{n ? '' : '0'}</span></td>
				{/each}
				<td class="matrix-total">
					<span class="count-total-figure">{matrix.total}</span>
				</td>
				<td class="matrix-outside">
					{data.reduce((sum, entry) => sum + entry.outsidePeriod, 0)}
				</td>
			</tr>
		</tfoot>
	</table>
</div>
<p class="matrix-key" aria-hidden="true">
	<span class="matrix-key-item"><span class="matrix-key-rule"></span>Recorded period</span>
	<span class="matrix-key-item">
		<span class="matrix-key-fill"></span>{itemPlural.charAt(0).toUpperCase() + itemPlural.slice(1)} in
		a year
	</span>
	{#if matrix.years.some((year) => year > buildYear)}
		<span class="matrix-key-item">
			<span class="matrix-key-fill matrix-key-fill--forthcoming"></span>Forthcoming
		</span>
	{/if}
</p>

<style>
	/* The shared ledger of figures is count-table.css; what is here is the year
	 * columns, the period rule and the key that names it. The cells touch, with
	 * no padding between years, so the rule under them runs unbroken. */
	.project-matrix {
		--count-cell-pad: var(--space-1) 0;
	}

	/* A year is four figures: set close, never rotated. */
	.matrix-year {
		min-width: 2.75rem;
		letter-spacing: var(--tracking-figures);
		text-align: center;
	}

	.matrix-year.forthcoming {
		color: var(--color-text-muted);
	}

	/* The project, with its period in the data voice beneath. */
	.matrix-key-col {
		min-width: 11rem;
		max-width: 16rem;
		padding-inline-end: var(--space-md);
	}

	/* On a phone the sticky column must leave room for the years beside it. */
	@media (--sm-down) {
		.matrix-key-col {
			min-width: 8.5rem;
			max-width: 8.5rem;
			padding-inline-end: var(--space-sm);
		}
	}

	.matrix-period {
		display: block;
		margin-top: var(--space-0-5);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-figures);
		color: var(--color-text-light);
	}

	/* A figure is a tile inside its year, with a sliver of paper either side. */
	.matrix-cell {
		position: relative;
		padding-inline: var(--space-0-5);
	}

	/* The recorded period: a 3px ink rule along the foot of the years it covers. */
	.matrix-cell.in-period::after {
		content: '';
		position: absolute;
		inset-inline: 0;
		bottom: 0;
		height: var(--rule-section);
		background: var(--color-primary);
	}

	.matrix-total-head,
	.matrix-total,
	.matrix-outside {
		padding-inline-start: var(--space-md);
	}

	.matrix-total {
		min-width: 7rem;
	}

	.matrix-outside {
		color: var(--color-text-soft);
	}

	/* A small laptop holds the whole run of years once they close up a little. */
	@media (--lg) and (--xl-down) {
		.matrix-year {
			min-width: 2.375rem;
		}

		.matrix-total {
			min-width: 6rem;
		}
	}

	/* The key: what the rule and the shading stand for. */
	.matrix-key {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2) var(--space-lg);
		margin: var(--space-sm) 0 0;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		letter-spacing: var(--tracking-figures);
		color: var(--color-text-light);
	}

	.matrix-key-item {
		display: inline-flex;
		align-items: center;
		gap: var(--space-xs);
	}

	.matrix-key-rule {
		width: var(--space-6);
		height: var(--rule-section);
		background: var(--color-primary);
	}

	.matrix-key-fill {
		width: var(--space-3-5);
		height: var(--space-3-5);
		background: color-mix(in srgb, var(--color-primary) 23%, transparent);
	}

	.matrix-key-fill--forthcoming {
		background: transparent;
		border: var(--border-width-thin) solid var(--color-border);
	}

	@media print {
		.matrix-year,
		.matrix-key-col,
		.matrix-total {
			min-width: 0;
		}

		.matrix-key-col {
			padding-inline-end: var(--space-xs);
		}

		.matrix-total-head,
		.matrix-total,
		.matrix-outside {
			padding-inline-start: var(--space-xs);
		}

		.matrix-cell.in-period::after,
		.matrix-key-rule,
		.matrix-key-fill {
			print-color-adjust: exact;
		}
	}
</style>
