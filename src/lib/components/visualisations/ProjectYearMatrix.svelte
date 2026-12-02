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
	import { buildProjectYearMatrix, type ProjectTimelineEntry } from '#lib/utils/vizAggregation.ts';
	import { periodLabel } from '#lib/utils/projectPeriod.ts';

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

	/** Ink behind a cell: the cross-tab's ramp and its contrast ceiling. */
	function ink(n: number): number {
		if (n === 0 || matrix.maxCell === 0) return 0;
		return Math.round(8 + (n / matrix.maxCell) * 30);
	}

	function cellLabel(n: number, project: string, year: number, inPeriod: boolean): string {
		const where = inPeriod ? 'within the recorded period' : 'outside the recorded period';
		const when = year > buildYear ? `${year}, forthcoming` : String(year);
		return `${n} ${noun(n)}: ${project}, ${when}, ${where}`;
	}
</script>

<div class="matrix-scroll">
	<table class="project-matrix">
		<caption class="sr-only">{caption}</caption>
		<thead>
			<tr>
				<th scope="col" class="matrix-corner">Project</th>
				{#each matrix.years as year (year)}
					<th scope="col" class="matrix-year" class:forthcoming={year > buildYear}>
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
					<th scope="row" class="matrix-row">
						{#if rowHref}
							<a class="matrix-row-link" rel="nofollow" href={rowHref(entry.name)}>{entry.name}</a>
						{:else}
							{entry.name}
						{/if}
						<span class="matrix-period">{periodLabel(entry.period)}</span>
					</th>
					{#each cells as { year, items, inPeriod } (year)}
						{@const n = items.length}
						<td class="matrix-cell" class:in-period={inPeriod}>
							{#if n === 0}
								<span class="sr-only">0</span>
							{:else if cellHref}
								<a
									class="matrix-fill"
									class:forthcoming={year > buildYear}
									style="--ink: {ink(n)}%"
									rel="nofollow"
									href={cellHref(entry.name, year)}
									aria-label={cellLabel(n, entry.name, year, inPeriod)}
								>
									{n}
								</a>
							{:else}
								<span
									class="matrix-fill"
									class:forthcoming={year > buildYear}
									style="--ink: {ink(n)}%"
								>
									{n}
								</span>
							{/if}
						</td>
					{/each}
					<td class="matrix-total">
						<span class="matrix-total-figure">{entry.items.length}</span>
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
				<th scope="row" class="matrix-row matrix-row--total">All projects</th>
				{#each matrix.columnTotals as n, i (matrix.years[i])}
					<td class="matrix-foot">{n || ''}<span class="sr-only">{n ? '' : '0'}</span></td>
				{/each}
				<td class="matrix-total">
					<span class="matrix-total-figure">{matrix.total}</span>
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
	/*
	 * Twenty-odd year columns are wider than the reading column on any screen,
	 * so the table scrolls inside its own box, as the cross-tab does: `contain:
	 * inline-size` keeps its width out of the box's own, and `position:
	 * relative` holds the `sr-only` zeros inside the scroll box's clip.
	 */
	.matrix-scroll {
		position: relative;
		overflow-x: auto;
		contain: inline-size;
	}

	.project-matrix {
		width: 100%;
		margin: 0;
		border-collapse: collapse;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		font-variant-numeric: tabular-nums;
	}

	/* The document `th`/`td` is a filled band closed by a box edge
	 * (typography.css); a ledger wants a hairline between entries instead. */
	.project-matrix th,
	.project-matrix td {
		background: transparent;
		border: 0;
		border-top: var(--rule-hairline) solid var(--color-hairline);
		padding: var(--space-1) 0;
		vertical-align: middle;
	}

	.project-matrix thead th {
		border-top: 0;
		border-bottom: var(--rule-hairline) solid var(--color-hairline);
		padding-bottom: var(--space-2);
		vertical-align: bottom;
	}

	.matrix-corner,
	.matrix-year,
	.matrix-total-head {
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		line-height: var(--line-height-snug);
		color: var(--color-text-light);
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

	.matrix-total-head {
		text-align: left;
	}

	/*
	 * The project: a title, so it takes the document voice, with its period in
	 * the data voice beneath. The column stays put while the years scroll under
	 * it, on the page ground so they pass beneath rather than through.
	 */
	.project-matrix .matrix-corner,
	.project-matrix .matrix-row {
		position: sticky;
		left: 0;
		z-index: 1;
		min-width: 11rem;
		max-width: 16rem;
		padding-inline-end: var(--space-md);
		background: var(--color-background);
		text-align: left;
	}

	/* On a phone the sticky column must leave room for the years beside it. */
	@media (--sm-down) {
		.project-matrix .matrix-corner,
		.project-matrix .matrix-row {
			min-width: 8.5rem;
			max-width: 8.5rem;
			padding-inline-end: var(--space-sm);
		}
	}

	.matrix-row {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-normal);
		line-height: var(--line-height-snug);
		color: var(--color-text-emphasis);
	}

	.matrix-row-link {
		color: inherit;
		text-decoration: none;
	}

	.matrix-row-link:hover {
		color: var(--color-accent);
		text-decoration: underline;
		text-decoration-thickness: var(--border-width-thin);
		text-underline-offset: 0.2em;
	}

	.matrix-row-link:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	.matrix-period {
		display: block;
		margin-top: var(--space-0-5);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-figures);
		color: var(--color-text-light);
	}

	/*
	 * The recorded period: a 3px ink rule along the foot of the years it
	 * covers. The cells touch, so consecutive years draw one unbroken rule.
	 */
	.matrix-cell {
		position: relative;
	}

	.matrix-cell.in-period::after {
		content: '';
		position: absolute;
		inset-inline: 0;
		bottom: 0;
		height: var(--rule-section);
		background: var(--color-primary);
	}

	/* A figure is a tile inside its year, with a sliver of paper either side. */
	.matrix-fill {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: var(--space-8);
		margin-inline: var(--space-0-5);
		background: color-mix(in srgb, var(--color-primary) var(--ink, 0%), transparent);
		color: var(--color-text-emphasis);
		font-weight: var(--font-weight-semibold);
		text-decoration: none;
	}

	/* Forthcoming work is drawn in outline, as on the year charts. */
	.matrix-fill.forthcoming {
		background: transparent;
		box-sizing: border-box;
		border: var(--border-width-thin) solid var(--color-border);
	}

	a.matrix-fill:hover {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
	}

	a.matrix-fill:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
	}

	@media (--touch) {
		.matrix-fill {
			min-height: 44px;
		}
	}

	/* Scoped to the table so they outrank its `th`/`td` padding reset. */
	.project-matrix .matrix-total-head,
	.project-matrix .matrix-total,
	.project-matrix .matrix-outside {
		padding-inline-start: var(--space-md);
	}

	.project-matrix .matrix-total {
		min-width: 7rem;
	}

	.matrix-total .hbar {
		display: block;
		margin-top: var(--space-1);
	}

	.matrix-total-figure {
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-emphasis);
	}

	.matrix-outside {
		color: var(--color-text-soft);
	}

	.project-matrix tfoot th,
	.project-matrix tfoot td {
		padding-block: var(--space-2);
	}

	.matrix-row--total {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	.matrix-foot {
		text-align: center;
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-soft);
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
		.matrix-scroll {
			overflow: visible;
		}

		.matrix-fill,
		.matrix-cell.in-period::after,
		.project-matrix .hbar,
		.matrix-key-rule,
		.matrix-key-fill {
			print-color-adjust: exact;
		}
	}
</style>
