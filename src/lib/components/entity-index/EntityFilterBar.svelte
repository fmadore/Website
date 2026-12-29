<script lang="ts" module>
	import type { SortKey } from '#lib/utils/sortUtils.ts';

	/** One option of the sort row. */
	export interface SortOption {
		value: SortKey;
		label: string;
		/** A direction glyph after the label, decoration only (`aria-hidden`). */
		glyph?: string;
	}

	/** The order every index offers: newest first, or by title. */
	export const DEFAULT_SORT_OPTIONS: readonly SortOption[] = [
		{ value: 'date', label: 'Date', glyph: '↓' },
		{ value: 'title', label: 'A–Z' }
	];
</script>

<script lang="ts" generics="TItem, K extends string">
	// Filter bar of the entity-index pages (/publications, /conference-activity,
	// the citations page): free-text search, the tally, sort, export/page
	// controls, and the facet disclosure. On desktop (--lg+) type, language and
	// one-value toggle chips stay outside as quick controls while `More filters`
	// toggles the additional facet grid. On mobile/tablet (--lg-down) type,
	// language, toggle chips and the facet grid consolidate behind a single
	// initially collapsed `Filters` disclosure placed right before the panel so
	// visual and keyboard order stay aligned. Styled by entity-index.css.
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';
	import type { EntityFilterSystem } from '#lib/utils/entityFilterSystem.svelte.ts';
	import { hasGridFilters } from '#lib/utils/entityFilterCore.ts';
	import { createFacetCollapsible } from '#lib/utils/facetDisclosure.svelte.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';
	import { FACET_GRID_ID } from './EntityFacetGrid.svelte';
	import EntityFilterSummary from './EntityFilterSummary.svelte';

	/** The quick-facets block held inside the mobile/tablet consolidated disclosure. */
	const QUICK_FACETS_ID = 'entity-quick-facets';

	interface Props {
		filters: EntityFilterSystem<TItem, K>;
		/** Full type labels (title attribute, and the tally's "Type:" values). */
		typeLabels: Record<string, string>;
		/** Short chip labels for the compact type row. */
		typeChipLabels: Record<string, string>;
		ariaLabel: string;
		searchPlaceholder: string;
		searchAriaLabel: string;
		sortAriaLabel: string;
		/** The corpus figures the tally and its year read-out print. */
		totalEntries: number;
		minYear: number;
		maxYear: number;
		/** The list below is empty: its empty state carries the clear control. */
		empty?: boolean;
		facetsOpen?: boolean;
		activeSort?: SortKey;
		sortOptions?: readonly SortOption[];
		extraControls?: Snippet;
	}

	let {
		filters,
		typeLabels,
		typeChipLabels,
		ariaLabel,
		searchPlaceholder,
		searchAriaLabel,
		sortAriaLabel,
		totalEntries,
		minYear,
		maxYear,
		empty = false,
		facetsOpen = $bindable(false),
		activeSort = $bindable('date'),
		sortOptions = DEFAULT_SORT_OPTIONS,
		extraControls
	}: Props = $props();

	const af = $derived(filters.activeFilters);
	const compact = createFacetCollapsible();

	// The bar draws the page's two bar facets: the primary row (types, opened by
	// "All N") and the labelled secondary row (language), whatever their keys,
	// then its toggles.
	const primary = $derived(filters.dimensions.find((d) => d.placement === 'bar-primary'));
	const secondary = $derived(filters.dimensions.find((d) => d.placement === 'bar-secondary'));
	// One-value facets a reader asks for by name (open access, with slides).
	const toggles = $derived(
		filters.dimensions.filter((d) => d.placement === 'bar-toggle' && d.options.length > 0)
	);
	const hasQuickFacets = $derived(Boolean(primary || secondary || toggles.length > 0));
	const disclosedFilterCount = $derived(filters.activeFilterCount);

	/* The types past the dimension's `limit` wait behind one chip: a phone spent
	 * three of its rows on kinds of work with one entry each. A type that is set
	 * is always drawn, however rare, so an active filter is never hidden, and a
	 * remainder of one or two is printed outright: the chip would save nothing. */
	let allTypes = $state(false);
	const primaryCut = $derived.by(() => {
		if (!primary?.limit || primary.options.length - primary.limit < 3) return [];
		return primary.options.slice(primary.limit).filter((type) => !af[primary.key].includes(type));
	});
	const primaryOptions = $derived(
		primary?.options.filter((type) => allTypes || !primaryCut.includes(type)) ?? []
	);

	/* The grid is closed by default at every width, so the list starts in the
	 * first viewport. A filter on a grid-only facet (a `?tag=` deep link, Back
	 * to a filtered view, an agent's `show_publications`) opens it: an active
	 * grid-only filter is never left behind a closed disclosure. Year-bar
	 * selection is excluded by `hasGridFilters` because `YearStrip` and the
	 * tally already expose it, and any panel the user opened manually remains
	 * under user control. */
	const gridActive = $derived(hasGridFilters(af, filters.dimensions));
	$effect(() => {
		if (gridActive) untrack(() => (facetsOpen = true));
	});
</script>

{#snippet searchField()}
	<div class="pub-search">
		<span class="pub-search-icon" aria-hidden="true">⌕</span>
		<input
			type="search"
			class="pub-search-input"
			placeholder={searchPlaceholder}
			aria-label={searchAriaLabel}
			bind:value={filters.searchTerm}
		/>
	</div>
{/snippet}

<!-- Both facet rows are groups: their chips read "All 44", "English 24" on
     screen and must keep those as their accessible names (SC 2.5.3), so the
     thing being filtered is named on the container instead of being smuggled
     into each chip's `aria-label`. -->
{#snippet primaryChips()}
	{#if primary}
		{const key = $derived(primary.key)}
		<div class="chip-row type-chips" role="group" aria-label={primary.label}>
			<!-- "All" prints what clearing this row returns, not the corpus total:
			     under another active facet the two differ, and the chip would be
			     asserting a count clicking it does not produce. Same rule below
			     for the language row. -->
			<button
				type="button"
				class={['chip', { 'chip--selected': af[key].length === 0 }]}
				aria-pressed={af[key].length === 0}
				data-count={filters.totals[key]}
				onclick={() => filters.setValues(key, [])}
			>
				All <span class="chip-count">{filters.totals[key]}</span>
			</button>
			{#each primaryOptions as type (type)}
				<button
					type="button"
					class={['chip', { 'chip--selected': af[key].includes(type) }]}
					aria-pressed={af[key].includes(type)}
					data-count={filters.counts[key][type] ?? 0}
					onclick={() => filters.toggle(key, type)}
					title={typesetQuotes(typeLabels[type] ?? type)}
				>
					{typesetQuotes(typeChipLabels[type] ?? typeLabels[type] ?? type)}
					<span class="chip-count">{filters.counts[key][type] ?? 0}</span>
				</button>
			{/each}
			{#if primaryCut.length > 0}
				<button
					type="button"
					class="facet-toggle"
					aria-expanded={allTypes}
					onclick={() => (allTypes = !allTypes)}
				>
					{allTypes ? 'Fewer' : `${primaryCut.length} more`}
					<span aria-hidden="true">{allTypes ? '▴' : '▾'}</span>
				</button>
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet secondaryChips(inlineLabel: boolean)}
	{#if secondary}
		{const key = $derived(secondary.key)}
		<div class="chip-row language-chips" role="group" aria-label={secondary.label}>
			{#if inlineLabel}
				<span class="filter-group-label">{secondary.label}:</span>
			{/if}
			<button
				type="button"
				class={['chip', { 'chip--selected': af[key].length === 0 }]}
				aria-pressed={af[key].length === 0}
				data-count={filters.totals[key]}
				onclick={() => filters.setValues(key, [])}
			>
				All <span class="chip-count">{filters.totals[key]}</span>
			</button>
			{#each secondary.options as lang (lang)}
				<button
					type="button"
					class={['chip', { 'chip--selected': af[key].includes(lang) }]}
					aria-pressed={af[key].includes(lang)}
					data-count={filters.counts[key][lang] ?? 0}
					onclick={() => filters.toggle(key, lang)}
				>
					{lang}
					<span class="chip-count">{filters.counts[key][lang] ?? 0}</span>
				</button>
			{/each}
		</div>
	{/if}
{/snippet}

{#snippet toggleFacets(showHeading: boolean)}
	{#each toggles as dimension (dimension.key)}
		{const key = $derived(dimension.key)}
		{#if showHeading}
			<div class="filter-disclosure-group">
				<h2 class="facet-label">{dimension.label}</h2>
				<div class="chip-row toggle-chips" role="group" aria-label={dimension.label}>
					{#each dimension.options as value (value)}
						<button
							type="button"
							class={['chip', { 'chip--selected': af[key].includes(value) }]}
							aria-pressed={af[key].includes(value)}
							data-count={filters.counts[key][value] ?? 0}
							onclick={() => filters.toggle(key, value)}
						>
							{filters.valueLabel(key, value)}
							<span class="chip-count">{filters.counts[key][value] ?? 0}</span>
						</button>
					{/each}
				</div>
			</div>
		{:else}
			<div class="chip-row toggle-chips" role="group" aria-label={dimension.label}>
				{#each dimension.options as value (value)}
					<button
						type="button"
						class={['chip', { 'chip--selected': af[key].includes(value) }]}
						aria-pressed={af[key].includes(value)}
						data-count={filters.counts[key][value] ?? 0}
						onclick={() => filters.toggle(key, value)}
					>
						{filters.valueLabel(key, value)}
						<span class="chip-count">{filters.counts[key][value] ?? 0}</span>
					</button>
				{/each}
			</div>
		{/if}
	{/each}
{/snippet}

{#snippet sortControl()}
	<div class="sort-control" role="group" aria-label={sortAriaLabel}>
		<span class="filter-group-label">Sort:</span>
		{#each sortOptions as option, i (option.value)}
			{#if i > 0}<span class="sort-sep" aria-hidden="true">·</span>{/if}
			<button
				type="button"
				class={['sort-opt', { 'sort-opt--active': activeSort === option.value }]}
				aria-pressed={activeSort === option.value}
				onclick={() => (activeSort = option.value)}
			>
				{option.label}
				{#if option.glyph}<span aria-hidden="true">{option.glyph}</span>{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet disclosureToggle()}
	<button
		type="button"
		class="facet-toggle"
		aria-expanded={facetsOpen}
		aria-controls={compact.current && hasQuickFacets
			? `${QUICK_FACETS_ID} ${FACET_GRID_ID}`
			: FACET_GRID_ID}
		onclick={() => (facetsOpen = !facetsOpen)}
	>
		{#if compact.current}
			Filters
			{#if disclosedFilterCount > 0}
				<span class="facet-toggle-count">{disclosedFilterCount}</span>
			{/if}
		{:else}
			More filters
		{/if}
		<span aria-hidden="true">{facetsOpen ? '▴' : '▾'}</span>
	</button>
{/snippet}

<section class={['filter-bar', { 'filter-bar--open': facetsOpen }]} aria-label={ariaLabel}>
	{#if compact.current}
		<div class="filter-bar-top">
			{@render searchField()}
			<EntityFilterSummary {filters} {totalEntries} {minYear} {maxYear} {typeLabels} {empty} />
		</div>

		<div class="filter-bar-bottom">
			<div class="filter-bar-controls filter-bar-controls--compact">
				{@render sortControl()}
				<div class="filter-bar-actions">
					{@render extraControls?.()}
					{@render disclosureToggle()}
				</div>
			</div>
		</div>

		{#if hasQuickFacets}
			<div
				id={QUICK_FACETS_ID}
				class={['filter-disclosure-facets', { 'filter-disclosure-facets--open': facetsOpen }]}
			>
				{#if primary}
					<div class="filter-disclosure-group filter-disclosure-group--wide">
						<h2 class="facet-label">{primary.label}</h2>
						{@render primaryChips()}
					</div>
				{/if}
				{#if secondary}
					<div class="filter-disclosure-group">
						<h2 class="facet-label">{secondary.label}</h2>
						{@render secondaryChips(false)}
					</div>
				{/if}
				{@render toggleFacets(true)}
			</div>
		{/if}
	{:else}
		<div class="filter-bar-top">
			{@render searchField()}

			<!-- The tally follows the search in the source, so on a phone it sits
			     directly under the field being typed in, above the long type row and
			     clear of the on-screen keyboard. From --lg the row's grid sets it
			     under the search and the type chips together. -->
			<EntityFilterSummary {filters} {totalEntries} {minYear} {maxYear} {typeLabels} {empty} />

			{@render primaryChips()}
		</div>

		<div class="filter-bar-bottom">
			<!-- Language is a facet like type and tags, so it is drawn like them: the
			     same chips, not its own row of underlined options. The visible label
			     keeps it apart from the type row above, which also opens on "All N". -->
			{@render secondaryChips(true)}
			{@render toggleFacets(false)}

			<div class="filter-bar-controls">
				{@render disclosureToggle()}
				{@render extraControls?.()}
				{@render sortControl()}
			</div>
		</div>
	{/if}
</section>

<style>
	/* Controls do not print (the Paper Rule): the search, the chip rows, the
	 * disclosure and the sort are all things to act on, and paper cannot. The
	 * tally between them stays, so the printed list states its narrowing. */
	@media print {
		.pub-search,
		.type-chips,
		.filter-bar-bottom,
		.filter-disclosure-facets {
			display: none;
		}

		.filter-bar {
			margin-top: var(--space-md);
			padding-top: 0;
			border-top: none;
		}
	}
</style>
