<script lang="ts">
	import YearColumns from './YearColumns.svelte';
	import RankedBars from './RankedBars.svelte';
	import CrossTabTable from './CrossTabTable.svelte';
	import VizSection from './VizSection.svelte';
	import Pagination from '#lib/components/molecules/Pagination.svelte';
	import { usePagination } from '#lib/utils/pagination.svelte.ts';
	import { BUILT_AT } from '#lib/utils/buildDate.ts';
	import type { CrossTab } from '#lib/utils/vizAggregation.ts';
	type YearCount = { year: number; count: number };
	type AuthorCount = { author: string; count: number };
	type Section = { id: string; no: string; title: string; count: string };
	let {
		years,
		authors,
		yearSection,
		authorSection,
		workYears = undefined,
		workSection = undefined,
		workLabel = undefined,
		workHref = undefined
	}: {
		years: YearCount[];
		authors: AuthorCount[];
		yearSection: Section;
		authorSection: Section;
		workYears?: CrossTab;
		workSection?: Section;
		workLabel?: (id: string) => string;
		workHref?: (id: string) => string;
	} = $props();
	const perPage = 15;
	const pagination = usePagination(() => authors, perPage);
	const pagedAuthors = $derived(pagination.items);
	const maxCitationCount = $derived(Math.max(0, ...authors.map((row) => row.count)));
	// Pine marks the current year — the build's, never simply the last row,
	// which can be a forthcoming year. Later years are drawn in outline.
	const buildYear = BUILT_AT.getUTCFullYear();
	const currentCitationYear = $derived(
		years.some((row) => row.year === buildYear) ? buildYear : undefined
	);
</script>

<VizSection
	{...yearSection}
	description="Citations counted in the year the citing work appeared. They are swept from OpenAlex and from full-text searches of Google Books, HAL and Wikipedia, then recorded against the work cited, so this counts what the record holds rather than what an index estimates. The current year is marked; a later year, cited by forthcoming work, is drawn in outline."
>
	{#if years.length > 0}
		<YearColumns
			data={years.map((row) => ({ year: row.year, value: row.count }))}
			label="Citations per year"
			accentYear={currentCitationYear}
			forthcomingAfter={buildYear}
			itemSingular="citation"
			itemPlural="citations"
		/>
	{:else}
		<div class="viz-empty">
			<span class="dateline">No data</span>
			<p>No citations recorded.</p>
		</div>
	{/if}
</VizSection>

{#if workSection && workYears}
	<VizSection
		{...workSection}
		description="Every cited publication against the years its citations appeared, ordered by total citations. Select a title to open the publication record and its list of citing works."
	>
		{#if workYears.rows.length > 0}
			<CrossTabTable
				table={workYears}
				compact
				caption="Recorded citations by publication and citation year, with each work's total and the yearly total across all works."
				rowHeading="Work"
				totalLabel="All cited works"
				rowLabel={workLabel}
				rowHref={workHref}
				itemSingular="citation"
				itemPlural="citations"
			/>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No citations recorded.</p>
			</div>
		{/if}
	</VizSection>
{/if}

<!-- Paginated, on one scale: every page draws its bars against the most-citing
     author of all pages, so a bar keeps its length from one page to the next. -->
<VizSection
	{...authorSection}
	description="The authors who cite the work most often, from the same recorded citations. The scale is fixed across pages so bars stay comparable."
>
	{#if authors.length > 0}
		<RankedBars
			rows={pagedAuthors.map((row) => ({ id: row.author, label: row.author, value: row.count }))}
			label="Citations per author"
			max={maxCitationCount}
			itemSingular="citation"
			itemPlural="citations"
		/>

		<Pagination
			page={pagination.page}
			{perPage}
			total={authors.length}
			onchange={(p) => (pagination.page = p)}
		/>
	{:else}
		<div class="viz-empty">
			<span class="dateline">No data</span>
			<p>No citing authors recorded.</p>
		</div>
	{/if}
</VizSection>
