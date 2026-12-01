<script lang="ts">
	import BibliographyGlyphs from '#lib/components/molecules/BibliographyGlyphs.svelte';
	import SEO from '#lib/SEO.svelte';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import '#styles/components/entity-index.css';
	import { createSectionBreadcrumbs } from '#lib/utils/jsonLdSchemas.ts';
	import { communicationFilters } from '#lib/data/communications/filters.svelte.ts';
	import CommunicationItem from '#lib/components/communications/CommunicationItem.svelte';
	import UpcomingCommunications from '#lib/components/communications/UpcomingCommunications.svelte';
	import { usePagination } from '#lib/utils/pagination.svelte.ts';
	import Pagination from '#lib/components/molecules/Pagination.svelte';
	import EntityFilterBar from '#lib/components/entity-index/EntityFilterBar.svelte';
	import EntityFacetGrid from '#lib/components/entity-index/EntityFacetGrid.svelte';
	import EntityEmptyState from '#lib/components/entity-index/EntityEmptyState.svelte';
	import { onMount } from 'svelte';
	import { snapshot } from '$app/navigation';
	import { urlFilterSync } from '#lib/actions/urlFilterSync.svelte.ts';
	import { BUILT_DATE } from '#lib/utils/buildDate.ts';
	import { localISODate } from '#lib/utils/date-formatter.ts';
	import { sortItems, type SortKey } from '#lib/utils/sortUtils.ts';
	import {
		COMMUNICATION_TYPE_LIST_LABELS,
		COMMUNICATION_TYPE_CHIP_LABELS
	} from '#lib/utils/typeUtils.ts';
	import { summariseYears } from '#lib/utils/entityFilterCore.ts';
	// The index lists talks, it never opens one: the committed projection
	// (no abstracts) is what the rows, the facets and the map markers need.
	import { allCommunicationSummaries as allCommunications } from '#lib/data/communications/summaries.ts';
	import JsonLd from '#lib/components/common/JsonLd.svelte';
	import { organisedWorkshopsJsonLd } from '#lib/data/organisedWorkshops.ts';
	import type { CommunicationSummary } from '#lib/types/communication.ts';

	// The runed filter system: `af` is the stable deep-reactive filter state.
	// (Mirrors the /publications page.)
	const filters = communicationFilters;

	// Breadcrumbs + organiser-role schema.org Event graph.
	const breadcrumbs = createSectionBreadcrumbs('Talks & Events', '/conference-activity');

	// ── Corpus figures for the index hero (computed from the real dataset) ──────
	// Per-year output counts → a continuous run of bars minYear..maxYear.
	const totalEntries = allCommunications.length;
	const { minYear, maxYear, bars: yearBars } = summariseYears(allCommunications.map((c) => c.year));

	// ── Local presentation state (does NOT touch the filter system) ──────────
	// The sort is page-local, synced as `sort` (omitted for the default).
	let activeSort = $state<SortKey>('date');
	const sort = {
		get value(): string {
			return activeSort;
		},
		set value(next: string) {
			activeSort = next as SortKey;
		},
		options: ['date', 'title'],
		fallback: 'date'
	};
	const PER_PAGE = 15;

	// The facet grid is closed behind `More filters` at every width; the filter
	// bar opens it when one of its facets is set.
	let facetsOpen = $state(false);

	// ── Map (lazy — maplibre-gl is only fetched when the reader asks for it) ─────
	let MapVisualization:
		typeof import('#lib/components/visualisations/MapVisualization.svelte').default | null =
		$state(null);
	let mapLoadError = $state(false);
	let showMap = $state(false);

	async function loadMapComponent() {
		if (MapVisualization) return;
		try {
			const module = await import('#lib/components/visualisations/MapVisualization.svelte');
			MapVisualization = module.default;
		} catch (e) {
			if (import.meta.env.DEV) console.error('Failed to load MapVisualization:', e);
			mapLoadError = true;
		}
	}

	function toggleMap() {
		showMap = !showMap;
		if (showMap) loadMapComponent();
	}

	// Today (YYYY-MM-DD, local) for the upcoming/past split. The page is
	// prerendered, so it hydrates with the build's date — the split the HTML was
	// rendered with — and moves to the reader's own day once mounted, when a
	// talk that has happened since the build drops out of "Upcoming".
	let today = $state(BUILT_DATE);
	onMount(() => {
		today = localISODate(new Date());
	});

	// The system's filtered list: facets and the free-text search.
	const searchedCommunications = $derived(filters.filteredItems);

	// Any narrowing at all — facets, years or the search.
	const anyNarrowing = $derived(filters.narrowingCount > 0);

	// Upcoming talks surface as their own block only when nothing is narrowing the
	// list; otherwise they fold back into the main chronological record.
	const upcomingCommunications = $derived(
		sortItems(
			searchedCommunications.filter((comm) => comm.dateISO && comm.dateISO >= today),
			activeSort
		)
	);
	const shouldShowUpcoming = $derived(!anyNarrowing && upcomingCommunications.length > 0);

	// Main list: everything when narrowing; past-only when the upcoming block shows.
	const mainListBase = $derived(
		shouldShowUpcoming
			? searchedCommunications.filter((comm) => !comm.dateISO || comm.dateISO < today)
			: searchedCommunications
	);
	const sortedCommunications = $derived(sortItems(mainListBase, activeSort));
	const matchCount = $derived(sortedCommunications.length);

	// Map markers from the filtered set (independent of the upcoming/past split).
	const mapMarkers = $derived(
		searchedCommunications
			.filter((comm: CommunicationSummary) => comm.coordinates)
			.map((comm: CommunicationSummary) => ({
				id: comm.id,
				title: comm.title,
				coordinates: comm.coordinates!,
				year: comm.year,
				activityType: comm.type,
				image: comm.image
			}))
	);

	const pagination = usePagination(() => sortedCommunications, PER_PAGE);
	const pageCommunications = $derived(pagination.items);

	// The page of results belongs to the history entry, not to the link: Back
	// from a talk returns to the page it was opened from (see /publications).
	snapshot({
		id: 'talks-index-page',
		capture: () => pagination.page,
		restore: (value: number) => (pagination.page = value)
	});

	// Bibliography rows carry a hanging year, printed only when the year changes.
	// The single newest past entry is the lead — but only when the upcoming block
	// is not already carrying the "current" signal above it.
	const bibRows = $derived.by(() => {
		let lastYear: number | null = null;
		return pageCommunications.map((comm, i) => {
			// Sorted A–Z the years no longer run in order: each row keys its own.
			const showYear = activeSort !== 'date' || comm.year !== lastYear;
			lastYear = comm.year;
			const isLead =
				i === 0 &&
				pagination.page === 1 &&
				activeSort === 'date' &&
				!anyNarrowing &&
				!shouldShowUpcoming;
			return { comm, yearLabel: showYear ? comm.year : null, isLead };
		});
	});

	// A talk row prints one mark, the DOI of its published version, and few
	// talks have one: the symbol is defined only while a row on screen draws it,
	// rather than carried by every view of the page.
	const rowsPrintDoi = $derived(
		pageCommunications.some((comm) => comm.doi) ||
			(shouldShowUpcoming && upcomingCommunications.some((comm) => comm.doi))
	);

	// ── Type chips (real types + counts) ────────────────────────────────────────
	const typeLabels = COMMUNICATION_TYPE_LIST_LABELS;
	const typeChipLabels = COMMUNICATION_TYPE_CHIP_LABELS;
</script>

<SEO
	title={pageTitle('Talks & Events')}
	description="Academic conference presentations, workshops, and other speaking engagements by Frédérick Madore across Africa, Europe, and North America."
	keywords="conferences, presentations, workshops, panels, lectures, Islam, West Africa, digital humanities, Frédérick Madore"
	{breadcrumbs}
	pageType="CollectionPage"
/>

<JsonLd id="organised-workshops-json-ld" json={organisedWorkshopsJsonLd} />

<div class="entity-index" use:urlFilterSync={{ system: filters, search: filters.search, sort }}>
	<!-- ═══ INDEX HERO ═══ -->
	<header class="index-hero index-masthead">
		<div class="index-hero-lede">
			<p class="eyebrow index-eyebrow">
				Index · {totalEntries} entries · {minYear}–{maxYear}
			</p>
			<h1 class="index-title">Talks &amp; Events</h1>
			<p class="standfirst">
				Conference papers, workshops, seminars, lectures, posters and panels given since {minYear} to
				audiences across Africa, Europe and North America.
			</p>
		</div>

		<div class="index-hero-bars" aria-hidden="true">
			<div class="year-bars" style="--year-bars-h: 88px;">
				{#each yearBars as bar (bar.year)}
					<span
						class="year-bar"
						class:year-bar--current={bar.year === maxYear}
						style="height: {bar.pct}%"
						title="{bar.year}: {bar.count} {bar.count === 1 ? 'talk' : 'talks'}"
					></span>
				{/each}
			</div>
			<!-- The legend names what the bars encode and nothing else: the
			     eyebrow above already prints the span, and the strip reprinted
			     its two end years under it. -->
			<div class="year-bars-legend">
				<span>Entries by year</span>
			</div>
		</div>
	</header>

	{#if rowsPrintDoi}
		<BibliographyGlyphs icons={['academicons:doi']} />
	{/if}

	<!-- ═══ FILTER BAR ═══ -->
	<EntityFilterBar
		{filters}
		{typeLabels}
		{typeChipLabels}
		ariaLabel="Filter talks and events"
		searchPlaceholder="Title, venue, city, author, tag…"
		searchAriaLabel="Filter talks and events"
		sortAriaLabel="Sort talks"
		{totalEntries}
		{minYear}
		{maxYear}
		empty={matchCount === 0}
		bind:facetsOpen
		bind:activeSort
	>
		{#snippet extraControls()}
			<button
				type="button"
				class="map-toggle"
				class:map-toggle--active={showMap}
				aria-pressed={showMap}
				onclick={toggleMap}
			>
				Map <span aria-hidden="true">{showMap ? '▾' : '▸'}</span>
			</button>
		{/snippet}
	</EntityFilterBar>

	<!-- ═══ FACET GRID (finding-aid) ═══ -->
	<EntityFacetGrid {filters} open={facetsOpen} {minYear} {maxYear} />

	<!-- ═══ MAP (lazy, toggled from the filter bar) ═══ -->
	{#if showMap && MapVisualization}
		<section class="map-section" aria-label="Map of talks and events">
			<MapVisualization markersData={mapMarkers} showLegend />
		</section>
	{:else if showMap && mapLoadError}
		<section class="map-section map-section--loading">
			<p role="status">The map could not be loaded. The talks below are the same records.</p>
		</section>
	{:else if showMap && !MapVisualization}
		<section class="map-section map-section--loading" role="status">Loading map…</section>
	{/if}

	<!-- ═══ UPCOMING (only when nothing is narrowing the list) ═══ -->
	{#if shouldShowUpcoming}
		<UpcomingCommunications communications={upcomingCommunications} />
	{/if}

	<!-- ═══ RECORD ═══ -->
	<section class="bibliography rule-section" id="bibliography" aria-label="Talks and events">
		{#if shouldShowUpcoming}
			<div class="record-head">
				<h2 class="record-head-title">The record</h2>
				<!-- Both figures on the screen, reconciled: the pager below counts
				     the past record, the hero and the facet summary count the whole
				     index, and a reader who saw 74 against 79 had nothing to tell
				     them where the other five went. -->
				<span class="record-head-count">
					{matchCount} of {totalEntries} entries · {upcomingCommunications.length} forthcoming above
				</span>
			</div>
		{:else if !anyNarrowing}
			<!-- The unnarrowed index with nothing ahead of it. Saying so is the
			     answer to the question the upcoming block would have answered;
			     silence leaves the reader to infer it from an absence. -->
			<div class="record-head">
				<p class="dateline">No forthcoming talks are scheduled.</p>
			</div>
		{/if}

		{#if bibRows.length > 0}
			<ol class="bib-list">
				{#each bibRows as { comm, yearLabel, isLead }, i (comm.id)}
					<li class="bib-item" class:bib-item--lead={isLead}>
						<CommunicationItem communication={comm} {yearLabel} featured={isLead} index={i} />
					</li>
				{/each}
			</ol>

			<Pagination
				page={pagination.page}
				perPage={PER_PAGE}
				total={matchCount}
				onchange={(p) => (pagination.page = p)}
				scrollTargetId="bibliography"
			/>
		{:else}
			<EntityEmptyState {filters} {totalEntries} {minYear} {maxYear} />
		{/if}
	</section>
</div>

<style>
	/* Map toggle — mono, sits between advanced-filters and sort. */
	.map-toggle {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-soft);
		background: none;
		border: none;
		padding: 0;
		cursor: pointer;
		transition: color var(--duration-fast) var(--ease-out);
	}

	.map-toggle:hover {
		color: var(--color-text-emphasis);
	}

	@media (--touch) {
		.map-toggle {
			display: inline-flex;
			align-items: center;
			min-height: var(--space-11);
			min-width: var(--space-11);
		}
	}

	.map-toggle--active {
		color: var(--color-accent);
	}

	/* ═══ MAP ═══ */
	.map-section {
		margin-top: var(--space-xl);
	}

	.map-section--loading {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-2xl) 0;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	/* When upcoming is shown above, the past record gets its own labelled head. */
	.record-head {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
		margin-bottom: var(--space-sm);
	}

	.record-head-title {
		font-family: var(--font-family-display);
		font-variation-settings: var(--font-variation-headline);
		font-size: var(--font-size-xl);
		font-weight: 750;
		letter-spacing: var(--tracking-display-sm);
		line-height: 1.05;
		color: var(--color-text-emphasis);
		margin: 0;
	}

	.record-head-count {
		margin-left: auto;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-variant-numeric: tabular-nums;
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-muted);
	}

	@media (prefers-reduced-motion: reduce) {
		.map-toggle {
			transition: none;
		}
	}

	/* The map is a control surface (zoom, markers, attribution buttons) drawn
	 * on a canvas: it does not print (the Paper Rule). The list below holds
	 * the same records. */
	@media print {
		.map-section {
			display: none;
		}
	}
</style>
