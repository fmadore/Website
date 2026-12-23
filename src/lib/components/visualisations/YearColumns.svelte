<!--
YearColumns — one count per year as a strip of ink columns, every value
printed.

It replaces the ECharts bar chart that drew pages published per year. The
year-bar strip of the index heroes (`.year-bars` in `ink-signal.css`) already
says "how much in each year" in this system's own idiom, so the plate is that
strip at plate size: an ink column per year against the largest, the build
year in pine (the accent marks the present), later years in outline because
they hold forthcoming work, and the figure printed over each column so no one
has to hover for it. The columns borrow `.year-bar` and `.year-bar--current`,
so the plate and the hero strips can never drift apart in colour.

On a phone fifteen columns would leave each one too narrow to print its
figure, so below `--sm` the same list is laid out as the year meter instead:
a row per year, the bar running across, the figure at the end.

The DOM order is year, bar, figure, which is what a screen reader reads per
item; the columns reverse it visually so the figure sits on top. It is an
ordered list with every value in it, so it needs no separate data table.
-->
<script lang="ts">
	let {
		data,
		label,
		accentYear = undefined,
		forthcomingAfter = undefined,
		itemSingular = 'item',
		itemPlural = 'items'
	}: {
		/** One entry per year, oldest first, gaps already filled with zeros. */
		data: { year: number; value: number }[];
		/** The list's accessible name; the section heading already shows it. */
		label: string;
		/** The one year drawn in pine: the build year, never simply the last. */
		accentYear?: number;
		/** The last year that has happened; later years are drawn in outline. */
		forthcomingAfter?: number;
		itemSingular?: string;
		itemPlural?: string;
	} = $props();

	const max = $derived(Math.max(0, ...data.map((d) => d.value)));
	const pct = (value: number) => (max === 0 ? 0 : (value / max) * 100).toFixed(1);
	const isForthcoming = (year: number) => forthcomingAfter !== undefined && year > forthcomingAfter;
</script>

<ol class="year-columns" aria-label={label}>
	{#each data as { year, value } (year)}
		{const forthcoming = $derived(isForthcoming(year))}
		<li
			class={[
				'year-column',
				{
					'year-column--current': year === accentYear && !forthcoming,
					'year-column--forthcoming': forthcoming
				}
			]}
		>
			<span class="year-column-year">
				{year}{#if forthcoming}<span class="sr-only"> (forthcoming)</span>{/if}
			</span>
			<span class="year-column-track" aria-hidden="true">
				<span
					class={['year-bar', { 'year-bar--current': year === accentYear && !forthcoming }]}
					style="--pct: {pct(value)}%"
				></span>
			</span>
			<span class="year-column-value">
				{value}<span class="sr-only"> {value === 1 ? itemSingular : itemPlural}</span>
			</span>
		</li>
	{/each}
</ol>

<style>
	.year-columns {
		display: flex;
		align-items: stretch;
		gap: var(--space-3);
		height: var(--year-columns-h, 18rem);
		margin: 0;
		padding: 0;
		list-style: none;
		border-bottom: var(--rule-hairline) solid var(--color-hairline);
		font-family: var(--font-family-mono);
		font-variant-numeric: tabular-nums;
	}

	/* A column reads top to bottom as figure, bar, year: the DOM reversed. */
	.year-column {
		display: flex;
		flex: 1 1 0;
		flex-direction: column-reverse;
		gap: var(--space-1);
		min-width: 0;
		margin: 0;
	}

	.year-column-track {
		display: flex;
		flex: 1 1 auto;
		align-items: flex-end;
		min-height: 0;
	}

	/* `.year-bar` brings the ink (and pine for the build year); the plate sets
	 * its extent. */
	.year-column .year-bar {
		flex: none;
		width: 100%;
		height: var(--pct);
		min-width: 0;
	}

	/* Forthcoming work: the bar's ink as an outline on the ground. */
	.year-column--forthcoming .year-bar {
		box-sizing: border-box;
		background: transparent;
		border: var(--border-width-thin) solid var(--color-primary);
	}

	.year-column-value {
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-figures);
		text-align: center;
		color: var(--color-text-soft);
	}

	.year-column-year {
		padding-top: var(--space-1);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-medium);
		letter-spacing: var(--tracking-figures);
		text-align: center;
		color: var(--color-text-light);
	}

	.year-column--current .year-column-year,
	.year-column--current .year-column-value {
		color: var(--color-accent);
		font-weight: var(--font-weight-semibold);
	}

	.year-column--forthcoming .year-column-year {
		color: var(--color-text-muted);
	}

	/*
	 * Below --sm: the year meter. Each item becomes a row (year, bar, figure,
	 * now in DOM order), with a hairline between rows like any ledger.
	 */
	@media (--sm-down) {
		.year-columns {
			display: block;
			height: auto;
			border-bottom: 0;
		}

		.year-column {
			display: grid;
			grid-template-columns: 3.25rem 1fr 4ch;
			align-items: center;
			gap: var(--space-3);
			padding: var(--space-1-5) 0;
			border-top: var(--rule-hairline) solid var(--color-hairline);
		}

		.year-column:first-child {
			border-top: 0;
		}

		.year-column-year {
			padding-top: 0;
			text-align: left;
		}

		.year-column-value {
			text-align: right;
		}

		.year-column .year-bar {
			width: var(--pct);
			height: var(--space-2-5);
		}
	}

	@media print {
		.year-column .year-bar {
			print-color-adjust: exact;
		}
	}
</style>
