<script lang="ts">
	import { getActivities } from '#lib/stores/activities.ts';
	import type { ActivitySummary } from '#lib/types/index.ts';
	import { resolve } from '$app/paths';
	import SEO from '#lib/SEO.svelte';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import { createSectionBreadcrumbs } from '#lib/utils/jsonLdSchemas.ts';
	import ActivityItem from '#lib/components/activities/ActivityItem.svelte';
	import Pagination from '#lib/components/molecules/Pagination.svelte';
	import { usePagination } from '#lib/utils/pagination.svelte.ts';
	import { activityFilters } from '#lib/data/activities/filters.svelte.ts';
	import FacetCombobox from '#lib/components/entity-index/FacetCombobox.svelte';
	import EntityFilterSummary from '#lib/components/entity-index/EntityFilterSummary.svelte';
	import EntityEmptyState from '#lib/components/entity-index/EntityEmptyState.svelte';
	import { snapshot } from '$app/navigation';
	import {
		needsFacetCombobox,
		visibleFacetOptions
	} from '#lib/components/entity-index/facetSearch.ts';
	import { urlFilterSync } from '#lib/attachments/urlFilterSync.svelte.ts';
	import { createFacetCollapsible } from '#lib/utils/facetDisclosure.svelte.ts';
	import { ACTIVITY_TYPE_BADGE_LABELS } from '#lib/utils/typeUtils.ts';
	import { formatShortDateMono } from '#lib/utils/date-formatter.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';
	// Page-specific CSS relocated from the global app.css (this page renders the
	// activities log, the browse-by-year meter, and the tag facet).
	import '#styles/components/activity-list.css';
	// The search field, the tally and the empty state are the sibling indexes'
	// own, so the log takes their sheet rather than a copy of it.
	import '#styles/components/entity-index.css';

	// Breadcrumbs for this section
	const breadcrumbs = createSectionBreadcrumbs('Activities', '/activities');

	const PER_PAGE = 8;
	const PRIMARY_TAGS = 8;

	/** The id the `More filters` disclosure controls — the browse aside. */
	const FACET_ASIDE_ID = 'activities-facets';

	// Below --lg the aside is the first thing in the column, behind the same
	// disclosure the two sibling indexes use: laid out after the log, its year
	// meter, type chips and tag facet sat 5588px down a phone — past the entire
	// record they narrow. Above --lg the aside is always open and the toggle is
	// `display: none`, which is why `aria-expanded` is rendered only while the
	// control it describes is.
	let facetsOpen = $state(false);
	const collapsible = createFacetCollapsible();

	// All activities, newest first (the store pre-sorts by date).
	let activities = $derived(getActivities());

	// The shared runed filter system (same architecture as /publications and
	// /conference-activity): tag and type filters ride in the URL via
	// urlFilterSync, so filtered views stay bookmarkable/shareable — including
	// the ?tag=… deep links from activity detail pages.
	const filters = activityFilters;
	const af = filters.activeFilters;

	// The filtered record set: type, tags and the free-text search (`?q=`),
	// which the system applies to the chip counts as well.
	let filtered = $derived(filters.filteredItems);

	// --- Hero apparatus: total count + year span across ALL activities. ---
	const totalCount = $derived(activities.length);
	const allYears = $derived(
		[...new Set(activities.map((a: ActivitySummary) => a.year))].sort((a, b) => a - b)
	);
	const minYear = $derived(allYears[0] ?? new Date().getFullYear());
	const maxYear = $derived(allYears.at(-1) ?? minYear);

	// --- Browse-by-year meter (aside): counts over the FILTERED set so the
	// sidebar reflects the current view; newest year carries the lone accent. ---
	// One tally per filtered set, read by the meter, its scale and each page
	// group's header — rather than a filter pass per year per reader.
	const yearCounts = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- rebuilt whole by $derived, never mutated
		const counts = new Map<number, number>();
		for (const a of filtered) counts.set(a.year, (counts.get(a.year) ?? 0) + 1);
		return counts;
	});
	const yearsDesc = $derived([...yearCounts.keys()].sort((a, b) => b - a));
	function countForYear(year: number): number {
		return yearCounts.get(year) ?? 0;
	}
	const maxYearCount = $derived(Math.max(1, ...yearCounts.values()));
	const newestYear = $derived(yearsDesc[0]);

	// --- Tag facet (aside): the tags the current view carries, most used first.
	// The counts follow the other filters, so a type or a search can leave a
	// selected tag with no entry: it stays listed at zero, or the reader could not
	// switch it off where they set it. ---
	const tagCount = (tag: string) => filters.counts.tags[tag] ?? 0;
	const rankedTags = $derived(
		filters.filterOptions.tags
			.filter((tag) => tagCount(tag) > 0 || af.tags.includes(tag))
			.sort((a, b) => tagCount(b) - tagCount(a) || a.localeCompare(b))
	);
	// The frequency-ranked head stays printed as chips (real data as ornament);
	// the tail — 95 tags over 33 entries — is reached by typing rather than by
	// dumping the whole vocabulary into a 320px column. Any selected value the
	// cut would hide is merged back so it stays switchable off in place.
	const visibleTags = $derived(visibleFacetOptions(rankedTags, PRIMARY_TAGS, af.tags));

	// --- Type facet (aside): the activity kinds, labelled, with counts over the
	// filtered set — same convention as the entity-index facet grids. Ordered by
	// the log's own tally, commonest first, so the chips hold their places while
	// their counts follow the filters. ---
	const typeTally = (type: string) => activities.filter((a) => a.type === type).length;
	const typeOptions = [...filters.filterOptions.types].sort((a, b) => typeTally(b) - typeTally(a));

	const pagination = usePagination(() => filtered, PER_PAGE);

	// The page belongs to the history entry: Back from an activity returns to
	// it (see /publications); a shared link never carries one.
	snapshot({
		id: 'activities-log-page',
		capture: () => pagination.page,
		restore: (value: number) => (pagination.page = value)
	});

	// Group the current page's entries by year, newest year first, preserving the
	// store's within-year date order. Each group also reports its total count in
	// the full filtered set (not just this page) as the year header tally.
	const pageGroups = $derived.by(() => {
		const order: number[] = [];
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local grouping, not reactive state
		const byYear = new Map<number, ActivitySummary[]>();
		for (const a of pagination.items) {
			if (!byYear.has(a.year)) {
				byYear.set(a.year, []);
				order.push(a.year);
			}
			byYear.get(a.year)!.push(a);
		}
		return order.map((year) => ({
			year,
			items: byYear.get(year)!,
			total: countForYear(year)
		}));
	});

	// The "Updated" date in the aside footer — newest dated entry, mono form.
	const updatedLabel = $derived.by(() => {
		const iso = activities.find((a: ActivitySummary) =>
			/^\d{4}-\d{2}-\d{2}$/.test(a.dateISO ?? '')
		)?.dateISO;
		return iso ? formatShortDateMono(iso) : '';
	});
</script>

<SEO
	title={pageTitle('Activities')}
	description="Professional activities by Frédérick Madore, including workshops, talks, conferences, and other academic engagements in digital humanities and African studies."
	keywords="activities, workshops, talks, conferences, academic events, Frédérick Madore, digital humanities, Islam, West Africa"
	{breadcrumbs}
	pageType="CollectionPage"
/>

<div
	class="py-8"
	{@attach urlFilterSync({ system: filters, search: filters.search, years: false })}
>
	<div class="activities-page">
		<!-- HERO — mono log eyebrow (tally + span), Archivo masthead, serif
		     standfirst, all opened by the 4px rule the two sibling indexes open on.
		     The year distribution is not drawn here as a bar strip: the aside's
		     browse meter already draws it, with counts and a link per year, and a
		     second copy of the same data would be ornament rather than apparatus. -->
		<header class="activities-hero index-masthead">
			<p class="eyebrow activities-hero-eyebrow">
				Log
				<span class="eyebrow-facts">· {totalCount} entries · {minYear}–{maxYear}</span>
			</p>
			<h1 class="index-title">Activities</h1>
			<p class="standfirst">
				Talks, workshops, conferences, grants and publications, most recent first.
			</p>
		</header>

		<!-- Two columns opened by a 3px rule: the log and the browse aside. The
		     search, then the aside, come first in the source so that in one column
		     they reach the reader before the record they narrow; from --lg up the
		     grid places the log back in column one. -->
		<div class="activities-layout">
			<!-- The search and the narrowing, stated: what is filtering, how much
			     of the log survives it, and the way out, in the same tally the
			     sibling indexes print. Mounted permanently, so its count is a live
			     region a screen reader has already met before the first change. -->
			<div class="log-search">
				<div class="pub-search">
					<span class="pub-search-icon" aria-hidden="true">⌕</span>
					<input
						type="search"
						class="pub-search-input"
						placeholder="Title, description, tag, year…"
						aria-label="Filter activities"
						bind:value={filters.searchTerm}
					/>
				</div>
				<div class="log-tally">
					<EntityFilterSummary
						{filters}
						totalEntries={totalCount}
						{minYear}
						{maxYear}
						typeLabels={ACTIVITY_TYPE_BADGE_LABELS}
						empty={filtered.length === 0}
					/>
					<button
						type="button"
						class="facet-toggle"
						aria-expanded={collapsible.current ? facetsOpen : undefined}
						aria-controls={FACET_ASIDE_ID}
						onclick={() => (facetsOpen = !facetsOpen)}
					>
						More filters <span aria-hidden="true">{facetsOpen ? '▴' : '▾'}</span>
					</button>
				</div>
			</div>

			<!-- ASIDE — browse-by-year meter, type chips, tag facet. -->
			<aside
				id={FACET_ASIDE_ID}
				class={[
					'activities-aside activities-aside--collapsible',
					{ 'activities-aside--open': facetsOpen }
				]}
			>
				<section class="aside-block">
					<h2 class="aside-title">Years</h2>
					<ul class="year-meter">
						{#each yearsDesc as year (year)}
							{const count = $derived(countForYear(year))}
							<li>
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pre-resolved via resolve() -->
								<a
									class="year-meter-row"
									href={resolve('/activities/year/[year]', { year: String(year) })}
								>
									<span
										class={['year-meter-key', { 'year-meter-key--current': year === newestYear }]}
									>
										{year}
									</span>
									<span
										class={['hbar', { 'hbar--current': year === newestYear }]}
										style="--pct: {(count / maxYearCount) * 100}%"
										aria-hidden="true"
									></span>
									<span class="year-meter-count">{count}</span>
								</a>
							</li>
						{/each}
					</ul>
				</section>

				{#if typeOptions.length > 0}
					<section class="aside-block">
						<h2 class="aside-title" id="activities-types-head">Types</h2>
						<!-- Named as a group by the heading above, so each chip's accessible
						     name stays its visible text (SC 2.5.3), and "All" prints what
						     clearing this row returns under the other facet — the same rules
						     as the index facet bar. -->
						<div class="chip-row aside-tags" role="group" aria-labelledby="activities-types-head">
							<button
								type="button"
								class={['chip', { 'chip--selected': af.types.length === 0 }]}
								aria-pressed={af.types.length === 0}
								onclick={() => filters.setValues('types', [])}
							>
								All <span class="chip-count">{filters.totals.types}</span>
							</button>
							{#each typeOptions as type (type)}
								<button
									type="button"
									class={['chip', { 'chip--selected': af.types.includes(type) }]}
									aria-pressed={af.types.includes(type)}
									onclick={() => filters.toggle('types', type)}
								>
									{ACTIVITY_TYPE_BADGE_LABELS[type] ?? type}
									<span class="chip-count">{filters.counts.types[type] ?? 0}</span>
								</button>
							{/each}
						</div>
					</section>
				{/if}

				{#if rankedTags.length > 0}
					<section class="aside-block">
						<h2 class="aside-title" id="activities-tags-head">Tags</h2>
						<div class="chip-row aside-tags" role="group" aria-labelledby="activities-tags-head">
							<button
								type="button"
								class={['chip', { 'chip--selected': af.tags.length === 0 }]}
								aria-pressed={af.tags.length === 0}
								onclick={() => filters.setValues('tags', [])}
							>
								All <span class="chip-count">{filters.totals.tags}</span>
							</button>
							{#each visibleTags as tag (tag)}
								<button
									type="button"
									class={['chip', { 'chip--selected': af.tags.includes(tag) }]}
									aria-pressed={af.tags.includes(tag)}
									onclick={() => filters.toggle('tags', tag)}
								>
									{typesetQuotes(tag)}
									<span class="chip-count">{tagCount(tag)}</span>
								</button>
							{/each}
						</div>
						{#if needsFacetCombobox(rankedTags.length, PRIMARY_TAGS)}
							<FacetCombobox
								options={rankedTags}
								counts={filters.counts.tags}
								selected={af.tags}
								label="tags"
								ontoggle={(value) => filters.toggle('tags', value)}
							/>
						{/if}
					</section>
				{/if}
			</aside>

			<!-- The log — a press column grouped by year, hairline-separated rows.
			     A <div>, not a <main>: the app shell already opens one around every
			     route, and a second (nested) main is invalid and leaves the document
			     with two main landmarks for a screen reader to choose between. -->
			<div class="activities-log" id="activities-log">
				{#if filtered.length === 0}
					<EntityEmptyState {filters} totalEntries={totalCount} {minYear} {maxYear} corpus="log" />
				{:else}
					{#each pageGroups as group, groupIndex (group.year)}
						<section class="year-group" aria-label="Activities from {group.year}">
							<div class="year-group-head">
								<!-- Real h2 so the h1 → h2 (year) → h3 (item) outline holds for AT -->
								<h2 class="year-group-year">{group.year}</h2>
								<span class="year-group-count">
									{group.total}
									{group.total === 1 ? 'entry' : 'entries'}
								</span>
							</div>
							<!-- An <ol>, like `.bib-list` on the two sibling indexes: the
							     hairline between entries and the key/plate track widths are
							     the list's to set, so year-group spacing stays under its
							     control and every row hangs on the same two columns. -->
							<ol class="log-list">
								{#each group.items as activity, itemIndex (activity.id)}
									<li class="log-item">
										<ActivityItem {activity} eager={groupIndex === 0 && itemIndex === 0} />
									</li>
								{/each}
							</ol>
						</section>
					{/each}

					<Pagination
						page={pagination.page}
						perPage={PER_PAGE}
						total={filtered.length}
						onchange={(p) => (pagination.page = p)}
						scrollTargetId="activities-log"
					/>
				{/if}
			</div>

			<!-- The machine-readable exit and the log's own timestamp: a footer to
			     the whole page, so it closes the column on a phone rather than
			     riding above the record inside the disclosure. -->
			<section class="aside-block aside-footer activities-footer">
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- static asset -->
				<a href={resolve('/rss.xml')} class="aside-rss">RSS feed</a>
				{#if updatedLabel}
					<span class="aside-updated">Log updated {updatedLabel}</span>
				{/if}
			</section>
		</div>
	</div>
</div>

<style>
	/* The search heads the log's column, as on the sibling indexes. Under it the
	 * tally and the disclosure share one line below one hairline; a narrowing
	 * long enough to need that line takes it, and the disclosure drops under. */
	.log-tally {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: var(--space-4);
		margin-top: var(--space-sm);
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	.log-tally :global(.facet-summary) {
		flex: 1 1 auto;
		border-top: 0;
	}

	/* Its touch padding hangs outside the column at this end too. */
	@media (--touch) {
		.log-tally .facet-toggle {
			margin-right: calc(-1 * var(--space-2));
		}
	}

	/* Controls do not print (the Paper Rule): the search field, the disclosure
	 * and the browse aside are all things to act on. The tally stays. */
	@media print {
		.log-search .pub-search,
		.activities-aside,
		.facet-toggle {
			display: none;
		}
	}
</style>
