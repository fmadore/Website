<script lang="ts">
	import SEO from '#lib/SEO.svelte';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import PageHeader from '#lib/components/common/PageHeader.svelte';
	import PageIntro from '#lib/components/common/PageIntro.svelte';
	import Breadcrumb from '#lib/components/molecules/Breadcrumb.svelte';
	import { resolve } from '$app/paths';
	import { basePrefix } from '#lib/utils/paths.ts';
	// The charts and networks tally fields, never prose: the committed
	// projection (no abstracts) carries everything they read, `papers`
	// included — the co-presenter and institution networks are built from it.
	import {
		allCommunicationSummaries as allCommunications,
		communicationSummariesByType as communicationsByType,
		communicationSummariesByProject as communicationsByProject
	} from '#lib/data/communications/summaries.ts';
	import JsonLd from '#lib/components/common/JsonLd.svelte';
	import {
		buildBreadcrumbJsonLd,
		createSubsectionBreadcrumbs
	} from '#lib/utils/breadcrumbJsonLd.ts';
	import RankedBars, { type RankedBarRow } from '#lib/components/visualisations/RankedBars.svelte';
	import StackedYearBars from '#lib/components/visualisations/StackedYearBars.svelte';
	import InstitutionNetworkSection from '#lib/components/visualisations/InstitutionNetworkSection.svelte';
	import NetworkMatrix from '#lib/components/visualisations/NetworkMatrix.svelte';
	import NetworkArcDiagram from '#lib/components/visualisations/NetworkArcDiagram.svelte';
	import CrossTabTable from '#lib/components/visualisations/CrossTabTable.svelte';
	import ProjectYearMatrix from '#lib/components/visualisations/ProjectYearMatrix.svelte';
	import VizSection from '#lib/components/visualisations/VizSection.svelte';
	import VizDataTable from '#lib/components/visualisations/VizDataTable.svelte';
	import CollaboratorExplorer from '#lib/components/visualisations/CollaboratorExplorer.svelte';
	import { buildCommunicationCollaborators } from '#lib/utils/collaboratorAggregation.ts';
	import ContentsLedger from '#lib/components/common/ContentsLedger.svelte';
	import {
		buildLocationData,
		tallyBy,
		buildCrossTab,
		buildTagPeriods,
		buildProjectTimeline,
		buildStackedByYear,
		stackedTableRows
	} from '#lib/utils/vizAggregation.ts';
	import { allResearchProjects } from '#lib/data/research/index.ts';
	import { parseProjectPeriod } from '#lib/utils/projectPeriod.ts';
	import { CollaboratorLocations } from '#lib/utils/collaboratorLocations.svelte.ts';
	import LocationMapPlate from '#lib/components/visualisations/LocationMapPlate.svelte';
	import { BUILT_AT } from '#lib/utils/buildDate.ts';
	// Shared page layout for the two visualisation routes.
	import '#styles/components/viz-page.css';
	import {
		buildCommunicationCoPresenterNetwork,
		buildCooccurrenceNetwork,
		buildInstitutionNetwork
	} from '#lib/utils/networkAggregation.ts';
	import type { NetworkEdgeKind } from '#lib/utils/networkAggregation.ts';
	import NetworkControls from '#lib/components/visualisations/NetworkControls.svelte';
	import type { LocationDatum } from '#lib/data/geo.ts';
	import type { Communication } from '#lib/types/communication.ts';
	import { author } from '#lib/data/siteConfig.ts';
	import { scaleKeyTerms } from '#lib/utils/keyTerms.ts';
	import { COMMUNICATION_TYPE_CHART_LABELS } from '#lib/utils/typeUtils.ts';

	// ---------- Shared types for derived data ----------

	type LanguageCount = { language: string; count: number };

	// ---------- Helpers ----------

	const formatTypeLabel = (type: string): string =>
		COMMUNICATION_TYPE_CHART_LABELS[type] ?? type.charAt(0).toUpperCase() + type.slice(1);

	function normaliseLanguages(value: Communication['language']): string[] {
		if (!value) return [];
		if (Array.isArray(value)) return value.map((v) => v.trim()).filter(Boolean);
		return value
			.split(',')
			.map((v) => v.trim())
			.filter(Boolean);
	}

	// ---------- Derived data for each visualisation ----------

	const communicationTypes = $derived(Object.keys(communicationsByType).sort());
	const formattedTypes = $derived(communicationTypes.map(formatTypeLabel));

	/**
	 * Categorical colours for the activity stack, keyed by the same label the
	 * rows carry. The order is corpus size descending (conference paper, guest
	 * lecture, workshop, event organised, panel organised, poster, podcast at the
	 * time of writing), ties broken on the raw type key so a rebuild never
	 * reshuffles the plate. Seven is the palette's length; anything beyond it
	 * folds into "Other" inside the chart. This map is the communications' own —
	 * the publication types are a different entity with a different ranking, and
	 * sharing one map between them coloured neither honestly.
	 */
	const communicationTypeColors = $derived(
		Object.fromEntries(
			Object.entries(communicationsByType)
				.sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
				.slice(0, 7)
				.map(([type], i) => [formatTypeLabel(type), `var(--sys-viz-${i + 1})`])
		)
	);

	// 1. Communications per year by type (stacked bar) via the shared aggregator.
	const perYearStackedData = $derived(
		buildStackedByYear(allCommunications, {
			getYear: (comm) => comm.year,
			getType: (comm) => comm.type ?? 'other',
			typeKeys: communicationTypes,
			labelFor: formatTypeLabel
		})
	);

	// The talks index, which every ranked row, matrix row and figure links into.
	const talksIndex = resolve('/conference-activity');

	// 2. Communications by type, ranked. A ranked bar reads the near-ties a
	// doughnut hid: two slices at 31.65% and 31.64% are the same arc to the eye.
	const typeDistribution = $derived<RankedBarRow[]>(
		communicationTypes
			.map((type) => ({
				id: type,
				label: formatTypeLabel(type),
				value: communicationsByType[type]?.length ?? 0,
				href: `${talksIndex}?${new URLSearchParams({ type })}`
			}))
			.sort((a, b) => b.value - a.value)
	);

	// 3. Language shares. Communications may declare a single language, a
	// comma-separated string, or an array — normaliseLanguages flattens all three
	// before the shared tally.
	const languageData = $derived<LanguageCount[]>(
		tallyBy(allCommunications, (comm) => normaliseLanguages(comm.language)).map(
			({ key, count }) => ({ language: key, count })
		)
	);

	/**
	 * Language shares as `.hbar` proportion rows — the sanctioned proportion
	 * meter, replacing a two-slice doughnut. A bilingual activity is counted once
	 * in each language, so the denominator is the language tally rather than the
	 * activity count.
	 */
	const languageShares = $derived.by(() => {
		const total = languageData.reduce((sum, d) => sum + d.count, 0);
		if (total === 0) return [];
		return [...languageData]
			.sort((a, b) => b.count - a.count || a.language.localeCompare(b.language))
			.map((d) => ({
				language: d.language,
				count: d.count,
				pct: (d.count / total) * 100
			}));
	});

	// 4. Communications by country (horizontal bar).
	const countryData = $derived<RankedBarRow[]>(
		tallyBy(allCommunications, (comm) => comm.country).map(({ key, count }) => ({
			id: key,
			label: key,
			value: count,
			href: `${talksIndex}?${new URLSearchParams({ country: key })}`
		}))
	);

	// 5. Tag frequencies, scaled for the key-terms cloud. This replaces both the
	// bubble pack and the word-cloud canvas, which drew the same tally twice.
	const tagCounts = $derived(
		tallyBy(allCommunications, (comm) => comm.tags).map(({ key, count }) => ({
			word: key,
			count
		}))
	);
	const tagTerms = $derived(scaleKeyTerms(tagCounts));
	// Tags against three periods of the record: the subjects that fade and the
	// ones that arrive. Each row and figure opens the index filtered to it.
	const tagPeriods = $derived(
		buildTagPeriods(allCommunications, {
			getYear: (item) => item.year,
			getTags: (item) => item.tags
		})
	);
	const tagPeriodByKey = $derived(new Map(tagPeriods.periods.map((p) => [p.key, p])));
	const tagHref = (tag: string) => `${talksIndex}?${new URLSearchParams({ tag })}`;
	const tagPeriodHref = (tag: string, key: string) => {
		const period = tagPeriodByKey.get(key);
		const query: Record<string, string> = period
			? { tag, year_min: String(period.start), year_max: String(period.end) }
			: { tag };
		return `${talksIndex}?${new URLSearchParams(query)}`;
	};

	// 7. Co-presenter network — anchored on Frédérick Madore, radiating out to
	// every co-author, panel participant, and paper author.
	const copresenterNetwork = $derived(
		buildCommunicationCoPresenterNetwork(allCommunications, author.name)
	);
	const copresenterCount = $derived(
		copresenterNetwork.nodes.filter((n) => n.kind !== 'center').length
	);
	const copresenterEdgeOptions = $derived(
		[{ kind: 'peer', label: 'Co-presenter' } as const]
			.map((o) => ({
				...o,
				count: copresenterNetwork.edges.filter((e) => e.kind === o.kind).length
			}))
			.filter((o) => o.count > 0)
	);
	const copresenterSuggestions = $derived(
		copresenterNetwork.nodes.filter((n) => n.kind !== 'center').map((n) => n.id)
	);

	let copresenterTopN = $state(20);
	let copresenterVisibleKinds = $state<NetworkEdgeKind[]>(['peer']);
	let copresenterSearch = $state('');
	// A cap, not a size (VizChartCard): the ledger is as tall as its rows, plus
	// room for the toolbar and a legend that wraps on a phone; past ~30 rows the
	// plate scrolls instead.
	const copresenterArcHeight = $derived(
		Math.round(Math.min(Math.min(copresenterTopN, copresenterCount) * 24 + 260, 1050))
	);

	// Institution network: institutions linked when their members appeared in the
	// same panel, workshop, or event. Small affiliation corpus, so thresholds stay
	// at 1/1 (see buildInstitutionNetwork). Olive entity nodes.
	const institutionNetwork = $derived(buildInstitutionNetwork(allCommunications));

	// Tag co-occurrence network: tags linked when they appear on the same
	// communication. Keeps the page symmetric with the publications one.
	const tagNetwork = $derived(
		buildCooccurrenceNetwork(allCommunications, {
			getKeys: (comm) => comm.tags,
			getTitle: (comm) => comm.title
		})
	);
	const tagSuggestions = $derived(tagNetwork.nodes.map((n) => n.id));
	let tagTopN = $state(25);
	let tagSearch = $state('');

	// 8. Talks by project and kind — a cross-tabulation, one row per research
	// project and one column per kind of talk, each ordered by its total.
	const projectTypeTable = $derived(
		buildCrossTab(
			allCommunications,
			(comm) => comm.project,
			(comm) => comm.type ?? 'other'
		)
	);
	const projectHref = (project: string) => `${talksIndex}?${new URLSearchParams({ project })}`;
	const projectTypeHref = (project: string, type: string) =>
		`${talksIndex}?${new URLSearchParams({ project, type })}`;
	const projectYearHref = (project: string, year: number) =>
		`${talksIndex}?${new URLSearchParams({ project, year_min: String(year), year_max: String(year) })}`;
	const totalProjects = $derived(projectTypeTable.rows.length);

	// 9. Locations map — aggregate communications by country and list the
	// individual titles (with their city as the subtitle) in the popup.
	const locationMapData: LocationDatum[] = $derived(
		buildLocationData(
			allCommunications,
			(comm) => comm.country,
			(comm) => ({ id: comm.id, title: comm.title, subtitle: comm.location, type: comm.type })
		)
	);
	const totalMapped = $derived(locationMapData.reduce((sum, loc) => sum + loc.count, 0));

	const collaborationYears = $derived(
		[...new Set(allCommunications.map((talk) => talk.year))].sort((a, b) => b - a)
	);
	// The locations section: the dataset toggle, the registries the collaborator
	// view resolves, and the lazily loaded map (CollaboratorLocations).
	const locations = new CollaboratorLocations({
		locations: () => locationMapData,
		collaborators: (people, institutions, year, includeUncertain) =>
			buildCommunicationCollaborators(
				allCommunications,
				people,
				institutions,
				year,
				includeUncertain
			)
	});

	/**
	 * The year that has happened: the build's, so the prerendered page and the
	 * hydrated one agree. Later columns hold forthcoming talks, drawn in outline.
	 */
	const buildYear = BUILT_AT.getUTCFullYear();

	// 10. Research projects by year — each project against the period its
	// research record gives, with the talks at the years they were given.
	const projectYears = new Map(allResearchProjects.map((p) => [p.projectName, p.years]));
	const projectTimelineData = $derived(
		buildProjectTimeline(
			communicationsByProject,
			(comm) => ({
				title: comm.title,
				year: comm.year,
				type: comm.type ?? 'other'
			}),
			(name) => parseProjectPeriod(projectYears.get(name), buildYear)
		)
	);

	/*
	 * The figures behind each plate.
	 *
	 * A canvas chart gives a screen reader one sentence and a sighted reader a
	 * tooltip per mark; neither is the data. Each plate carries its own table
	 * under it, closed, built from the same array the chart is drawn from — so
	 * a reader who wants the number for 2019 reads it rather than hovering for
	 * it, and the two can never disagree.
	 */
	const perYearTableRows = $derived(
		stackedTableRows(perYearStackedData, formattedTypes).map((row) => ({
			...row,
			label: Number(row.label) > buildYear ? `${row.label} (forthcoming)` : row.label
		}))
	);

	/*
	 * The map plate, loaded when it is about to be read — the same gate the
	 * publications page and the talk record use. MapLibre is 966 KiB of
	 * JavaScript before a single vector tile, for a plate far below the fold.
	 */
	const locationDescription = $derived(
		locations.dataset === 'collaborators'
			? 'Institutional affiliations of co-presenters and event participants, with the shared talks recorded for each person.'
			: locations.mapUnavailable
				? 'The countries of the venues, taken from the location recorded on each talk.'
				: 'The countries of the venues, taken from the location recorded on each talk. Switch between proportional markers and country shading; select a country to list its titles and cities.'
	);

	// ---------- The record, in numbers ----------

	const activityYears = $derived(allCommunications.map((comm) => comm.year));
	const firstYear = $derived(Math.min(...activityYears));
	const lastYear = $derived(Math.max(...activityYears));
	const yearSpan = $derived(lastYear - firstYear + 1);

	type CorpusStat = { label: string; value: string; accent?: boolean };

	const corpusStats = $derived<CorpusStat[]>([
		{ label: 'Talks', value: String(allCommunications.length), accent: true },
		{ label: 'Years covered', value: `${firstYear}–${lastYear}` },
		{ label: 'Countries', value: String(countryData.length) },
		{ label: 'Co-presenters', value: String(copresenterCount) },
		{ label: 'Institutions', value: String(institutionNetwork.nodes.length) },
		{ label: 'Research projects', value: String(totalProjects) }
	]);

	// ---------- Section register ----------

	/** `12 talks`, or an empty string when there is nothing to count. */
	const countOf = (n: number, singular: string, plural = `${singular}s`) =>
		n > 0 ? `${n} ${n === 1 ? singular : plural}` : '';

	/**
	 * One entry per section, in page order. `ContentsLedger` renders it as the
	 * contents ledger and each entry is spread into its own `VizSection`, so the
	 * ledger and the section heads can never drift apart.
	 */
	const sections = $derived({
		perYear: {
			id: 'per-year',
			no: '§ 1',
			title: 'Talks per year, by type',
			count: countOf(allCommunications.length, 'talk')
		},
		byType: {
			id: 'by-type',
			no: '§ 2',
			title: 'Talks by type',
			count: countOf(typeDistribution.length, 'type')
		},
		languages: {
			id: 'languages',
			no: '§ 3',
			title: 'Talks by language',
			count: countOf(languageData.length, 'language')
		},
		countries: {
			id: 'countries',
			no: '§ 4',
			title: 'Talks by country',
			count: countOf(countryData.length, 'country', 'countries')
		},
		tags: {
			id: 'tags',
			no: '§ 5',
			title: 'Tags, by frequency',
			count: countOf(tagCounts.length, 'tag')
		},
		tagMatrix: {
			id: 'tag-matrix',
			no: '§ 6',
			title: 'Tag co-occurrence matrix',
			count: countOf(tagNetwork.nodes.length, 'tag')
		},
		tagPeriods: {
			id: 'tags-by-period',
			no: '§ 7',
			title: 'Tags by period',
			count: countOf(tagPeriods.rows.length, 'tag')
		},
		copresenters: {
			id: 'co-presenters',
			no: '§ 8',
			title: 'Co-presenter network',
			count: countOf(copresenterCount, 'co-presenter')
		},
		institutions: {
			id: 'institutions',
			no: '§ 9',
			title: 'Institution network',
			count: countOf(institutionNetwork.nodes.length, 'institution')
		},
		projects: {
			id: 'projects',
			no: '§ 10',
			title: 'Talks by research project',
			count: countOf(totalProjects, 'project')
		},
		locations: {
			id: 'venue-locations',
			no: '§ 11',
			title: 'Venue and collaborator locations',
			count:
				locations.dataset === 'collaborators'
					? locations.affiliationStatus === 'ready'
						? countOf(locations.collaborators.mappedPeople, 'collaborator')
						: ''
					: locationMapData.length > 0
						? `${countOf(locationMapData.length, 'country', 'countries')}, ${countOf(totalMapped, 'talk')}`
						: ''
		},
		timeline: {
			id: 'project-timeline',
			no: '§ 12',
			title: 'Research projects, over time',
			count: countOf(projectTimelineData.length, 'project')
		}
	});

	const contentsItems = $derived(Object.values(sections));

	// ---------- Breadcrumbs + SEO ----------

	const breadcrumbItems = createSubsectionBreadcrumbs(
		basePrefix(),
		'Talks & Events',
		'/conference-activity',
		'Visualisations',
		'/conference-activity/visualisations'
	);
	const breadcrumbJsonLd = $derived(buildBreadcrumbJsonLd(breadcrumbItems));
</script>

<SEO
	title={pageTitle('Talks & Events Visualisations')}
	description="The record of talks and events counted: talks per year and type, languages, countries, tags, co-presenters, institutions and venues."
	keywords="conferences, presentations, visualisations, co-presenters, research projects, map, Frédérick Madore"
/>

<JsonLd id="breadcrumb-json-ld-conf-activity-viz" json={breadcrumbJsonLd} />
<div class="viz-page-container">
	<Breadcrumb items={breadcrumbItems} />
	<PageHeader title="Talks & Events Visualisations" />

	<div class="viz-masthead">
		<PageIntro>
			The record of talks and events, counted: {allCommunications.length} talks over {yearSpan} years,
			read by year, type, language, country and collaborator. Every figure below is computed from the
			same data files that set the index.
		</PageIntro>

		<aside class="corpus-aside" aria-labelledby="record-in-numbers">
			<h2 class="rail-label" id="record-in-numbers">The record, in numbers</h2>
			<div class="stat-ledger">
				{#each corpusStats as stat (stat.label)}
					<div class="stat-row">
						<span>{stat.label}</span>
						<span class="stat-value" class:stat-value--accent={stat.accent}>{stat.value}</span>
					</div>
				{/each}
			</div>
		</aside>
	</div>

	<ContentsLedger items={contentsItems} />

	<VizSection
		{...sections.perYear}
		description="Every talk counted in the year it took place and stacked by type, from the date and type recorded on each entry. Years after {buildYear} hold forthcoming talks, drawn in outline."
		variant="stacked"
		height="450px"
		hasData={perYearStackedData.length > 0 && communicationTypes.length > 0}
		empty="No talks recorded."
	>
		<StackedYearBars
			data={perYearStackedData}
			keys={formattedTypes}
			colorMap={communicationTypeColors}
			measure="Talks per year by type"
			itemSingular="talk"
			itemPlural="talks"
			forthcomingAfter={buildYear}
			filename="talks-per-year"
		/>
		{#snippet table()}
			<VizDataTable
				rows={perYearTableRows}
				columns={formattedTypes}
				keyLabel="Year"
				valueLabel="Total"
				caption="Talks per year by type, with the total for each year."
			/>
		{/snippet}
	</VizSection>

	<VizSection
		{...sections.byType}
		description="The whole record ranked by kind of talk, counted from the type recorded on each entry. Select a type to open its talks."
	>
		{#if typeDistribution.length > 0}
			<RankedBars
				rows={typeDistribution}
				label="Talks by type"
				itemSingular="talk"
				itemPlural="talks"
			/>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No talk types recorded.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.languages}
		description="The share of the record delivered in each language. A talk given in two languages is counted once in each, so the bars are shares of the language tally rather than of the talk count."
	>
		{#if languageShares.length > 0}
			<ul class="proportion-ledger">
				{#each languageShares as row (row.language)}
					<li>
						<div class="proportion-row">
							<span class="proportion-key">{row.language}</span>
							<span class="hbar" style="--pct: {row.pct.toFixed(1)}%" aria-hidden="true"></span>
							<span class="proportion-meta">{row.count} · {Math.round(row.pct)}%</span>
						</div>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No languages recorded.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.countries}
		description="Where the talks took place, counted from the country recorded on each entry. Select a country to open its talks."
	>
		{#if countryData.length > 0}
			<RankedBars
				rows={countryData}
				label="Talks by country"
				itemSingular="talk"
				itemPlural="talks"
			/>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No countries recorded.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.tags}
		description="The tags assigned to the talks, the sixty most frequent set at a size proportional to the number of talks carrying each. Select a term to open the index filtered to it."
	>
		{#if tagTerms.length > 0}
			<div class="key-terms">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- tag filter URLs -->
				{#each tagTerms as term (term.word)}
					<a
						href={resolve(`/conference-activity?tag=${encodeURIComponent(term.word)}`)}
						rel="nofollow"
						style="font-size: {term.size}px;"
						title={countOf(term.count, 'talk')}
					>
						{term.word}
					</a>
				{/each}
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No tags recorded.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.tagMatrix}
		description="Each cell is a pair of tags that appear together on the same talk; the darker the cell, the more talks carry both. Rows are ordered so related tags sit next to each other, gathering the thematic blocks along the diagonal. Singletons and one-off pairings are omitted."
		variant="matrix"
		placeholderHeight="400px"
		hasData={tagNetwork.nodes.length > 0}
		empty="Not enough tag overlap to display a co-occurrence matrix."
	>
		{#snippet controls()}
			{#if tagNetwork.nodes.length > 0}
				<NetworkControls
					bind:topN={tagTopN}
					bind:searchQuery={tagSearch}
					maxN={tagNetwork.nodes.length}
					minN={10}
					searchLabel="Search tags"
					searchPlaceholder="Type a tag…"
					entityLabel="tags"
					suggestions={tagSuggestions}
				/>
			{/if}
		{/snippet}
		<NetworkMatrix
			nodes={tagNetwork.nodes}
			edges={tagNetwork.edges}
			maxNodes={tagTopN}
			highlightQuery={tagSearch}
			filename="tag-cooccurrence-matrix"
			labels={{
				itemSingular: 'talk',
				itemPlural: 'Talks',
				entityNode: 'Tags',
				sharedLabel: 'Talks sharing both'
			}}
		/>
	</VizSection>

	<VizSection
		{...sections.tagPeriods}
		description="The tags carried by five or more talks, against three periods of the record. Each figure counts the talks with that tag in the period; the foot gives all talks in each period, so a rise can be read against how much there was. Tags are ordered by when their weight falls, earliest first. Select a tag or a figure to open the talks it counts."
	>
		{#if tagPeriods.rows.length > 0}
			<CrossTabTable
				table={tagPeriods}
				fit
				caption="Talks by tag and period of the record, with each tag's total and all talks in each period."
				rowHeading="Tag"
				totalLabel="All talks"
				rowHref={tagHref}
				cellHref={tagPeriodHref}
				itemSingular="talk"
				itemPlural="talks"
			/>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No tag is carried by five or more talks.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.copresenters}
		description="People who have co-presented, co-organised panels, or contributed papers alongside me, ranked by how many talks we share. The arcs join pairs who appeared together in the same talk. My own link to each of them is a given, so it is not drawn."
		variant="arc"
		height="{copresenterArcHeight}px"
		placeholderHeight="400px"
		hasData={copresenterCount > 0}
		empty="No co-presenters recorded."
	>
		{#snippet controls()}
			{#if copresenterCount > 0}
				<NetworkControls
					bind:topN={copresenterTopN}
					bind:visibleKinds={copresenterVisibleKinds}
					bind:searchQuery={copresenterSearch}
					maxN={copresenterCount}
					edgeKindOptions={copresenterEdgeOptions}
					searchLabel="Search co-presenters"
					searchPlaceholder="Type a name…"
					entityLabel="co-presenters"
					suggestions={copresenterSuggestions}
				/>
			{/if}
		{/snippet}
		<NetworkArcDiagram
			nodes={copresenterNetwork.nodes}
			edges={copresenterNetwork.edges}
			centerId={author.name}
			maxNodes={copresenterTopN}
			visibleEdgeKinds={copresenterVisibleKinds}
			highlightQuery={copresenterSearch}
			filename="copresenter-arcs"
			labels={{
				itemSingular: 'talk',
				itemPlural: 'Talks',
				collaboratorNode: 'Co-presenters',
				peerEdge: 'Co-presenter connection',
				peerShared: 'Shared talks'
			}}
		/>
	</VizSection>

	<InstitutionNetworkSection network={institutionNetwork} section={sections.institutions} />

	<VizSection
		{...sections.projects}
		description="Each row is a research project and each column a kind of talk; the darker the cell, the more talks it holds. Select a project or a figure to open the talks it counts."
	>
		{#if projectTypeTable.rows.length > 0}
			<CrossTabTable
				table={projectTypeTable}
				caption="Talks by research project and kind of talk, with each project's total."
				rowHeading="Project"
				totalLabel="All projects"
				columnLabel={formatTypeLabel}
				rowHref={projectHref}
				cellHref={projectTypeHref}
				itemSingular="talk"
				itemPlural="talks"
			/>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No project data recorded.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection {...sections.locations} description={locationDescription}>
		<CollaboratorExplorer
			bind:dataset={locations.dataset}
			bind:year={locations.year}
			bind:includeUncertain={locations.includeUncertain}
			locationLabel="Venues"
			locationData={locationMapData}
			collaborators={locations.collaborators}
			status={locations.affiliationStatus}
			retry={locations.loadAffiliations}
			years={collaborationYears}
			basePath="/communications"
			itemLabel="Talks"
		>
			<LocationMapPlate {locations} basePath="/communications" itemLabel="talk" />
		</CollaboratorExplorer>
	</VizSection>

	<VizSection
		{...sections.timeline}
		description="A row per research project, a column per year. The ink rule runs under the years of the period its project record gives, open-ended projects running to {buildYear}; each figure is the project's talks that year, inside the period or not. Select a project or a figure to open the talks it counts."
	>
		{#if projectTimelineData.length > 0}
			<ProjectYearMatrix
				data={projectTimelineData}
				caption="Talks by research project and year, with each project's recorded period, total, and the talks given outside it."
				{buildYear}
				rowHref={projectHref}
				cellHref={projectYearHref}
				itemSingular="talk"
				itemPlural="talks"
			/>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No project data recorded.</p>
			</div>
		{/if}
	</VizSection>
</div>

<style>
	/*
	 * Page container comes from viz-page.css; section chrome from VizSection;
	 * the chart plate from VizChartCard. What is local here is the masthead
	 * apparatus (standfirst beside the stat ledger) and the two typeset views
	 * that replaced chart libraries: the key-terms cloud and the language
	 * proportion ledger. Both are kept in step with the publications page.
	 */

	/* Standfirst left, "the record, in numbers" right — the masthead asserts,
	   the apparatus reassures. Stacks below --lg. */
	.viz-masthead {
		display: grid;
		gap: var(--space-lg);
		margin-bottom: var(--space-2xl);
	}

	@media (--lg) {
		.viz-masthead {
			grid-template-columns: 1fr minmax(16rem, 22rem);
			gap: var(--space-2xl);
			align-items: start;
		}
	}

	.corpus-aside {
		border-top: var(--rule-hairline) solid var(--color-hairline);
		padding-top: var(--rule-gap);
	}

	/* Key-terms cloud. `.key-terms` (ink-signal.css) sets the flow and the
	   serif; the terms link to the filtered index and take the cloud's resting
	   ink rather than the link ink. */
	.key-terms a {
		color: var(--color-text-soft);
		text-decoration: none;
	}

	.key-terms a:hover,
	.key-terms a:focus-visible {
		color: var(--color-accent);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 3px;
	}

	/* Empty state for the sections that are typeset rather than plated. */
</style>
