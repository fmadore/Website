<script lang="ts" generics="TItem, K extends string">
	/**
	 * The year-bar strip of an index hero: entries per year as ink bars, the
	 * running year in pine, its first and last year printed under the ends.
	 *
	 * A bar is also a shortcut: pressing it narrows the list to that year without
	 * opening `More filters`, and pressing it again gives the years back. The
	 * strip then draws the filter it set, the years outside the range in the
	 * faint ink. It stays out of the accessibility tree and the tab order,
	 * because the filters disclosure holds the same control as a labelled slider
	 * and the tally names what is set; twenty extra tab stops before the search
	 * box would cost a keyboard more than they give.
	 */
	import type { EntityFilterSystem } from '#lib/utils/entityFilterSystem.svelte.ts';
	import { currentBarYear, type YearBar } from '#lib/utils/entityFilterCore.ts';
	import { BUILT_DATE } from '#lib/utils/buildDate.ts';

	interface Props {
		filters: EntityFilterSystem<TItem, K>;
		bars: readonly YearBar[];
		/** What a bar counts, singular and plural: `['talk', 'talks']`. */
		noun: readonly [string, string];
	}

	let { filters, bars, noun }: Props = $props();

	const current = $derived(currentBarYear(bars, Number(BUILT_DATE.slice(0, 4))));
	const range = $derived(filters.activeFilters.yearRange);
	const isOnly = (year: number) => range?.min === year && range.max === year;

	function toggleYear(year: number) {
		if (isOnly(year)) filters.resetYearRange();
		else filters.updateYearRange(year, year);
	}
</script>

<div class="index-hero-bars" aria-hidden="true">
	<div class="year-bars">
		{#each bars as bar (bar.year)}
			<button
				type="button"
				tabindex="-1"
				class={[
					'year-bar-hit btn-bare',
					{ 'year-bar-hit--outside': range && (bar.year < range.min || bar.year > range.max) }
				]}
				title="{bar.year}: {bar.count} {bar.count === 1 ? noun[0] : noun[1]}"
				disabled={bar.count === 0}
				onclick={() => toggleYear(bar.year)}
			>
				<span
					class={['year-bar', { 'year-bar--current': bar.year === current }]}
					style="height: {bar.pct}%"
				></span>
			</button>
		{/each}
	</div>
	<div class="year-bars-legend">
		<span>{bars[0]?.year}</span>
		<span>Filter by year</span>
		<span>{bars.at(-1)?.year}</span>
	</div>
</div>
