<script lang="ts">
	import { resolve } from '$app/paths';
	// The charts and networks tally fields, never prose: the committed
	// projection (no abstracts) carries everything they read, `papers`
	// included — the co-presenter and institution networks are built from it.
	import {
		allCommunicationSummaries as allCommunications,
		communicationSummariesByType as communicationsByType,
		communicationSummariesByProject as communicationsByProject
	} from '#lib/data/communications/summaries.ts';
	import RankedBars, { type RankedBarRow } from '#lib/components/visualisations/RankedBars.svelte';
	import StackedYearBars from '#lib/components/visualisations/StackedYearBars.svelte';
	import InstitutionNetworkSection from '#lib/components/visualisations/InstitutionNetworkSection.svelte';
	import NetworkMatrix from '#lib/components/visualisations/NetworkMatrix.svelte';
	import NetworkArcDiagram from '#lib/components/visualisations/NetworkArcDiagram.svelte';
	import CrossTabTable from '#lib/components/visualisations/CrossTabTable.svelte';
	import ProjectYearMatrix from '#lib/components/visualisations/ProjectYearMatrix.svelte';
	import KeyTermsCloud from '#lib/components/visualisations/KeyTermsCloud.svelte';
	import LanguageShares from '#lib/components/visualisations/LanguageShares.svelte';
	import VizEmpty from '#lib/components/visualisations/VizEmpty.svelte';
	import VizPage from '#lib/components/visualisations/VizPage.svelte';
	import VizSection from '#lib/components/visualisations/VizSection.svelte';
	import VizDataTable from '#lib/components/visualisations/VizDataTable.svelte';
	import CollaboratorExplorer from '#lib/components/visualisations/CollaboratorExplorer.svelte';
	import { buildCommunicationCollaborators } from '#lib/utils/collaboratorAggregation.ts';
	import {
		buildLocationData,
		tallyBy,
		buildCrossTab,
		buildTagPeriods,
		buildProjectTimeline,
		buildStackedByYear
	} from '#lib/utils/vizAggregation.ts';
	import { allResearchProjects } from '#lib/data/research/index.ts';
	import { parseProjectPeriod } from '#lib/utils/projectPeriod.ts';
	import { CollaboratorLocations } from '#lib/utils/collaboratorLocations.svelte.ts';
	import LocationMapPlate from '#lib/components/visualisations/LocationMapPlate.svelte';
	import { BUILT_AT } from '#lib/utils/buildDate.ts';
	import {
		buildCommunicationCoPresenterNetwork,
		buildCooccurrenceNetwork,
		buildInstitutionNetwork
	} from '#lib/utils/networkAggregation.ts';
	import type { NetworkEdgeKind } from '#lib/utils/networkAggregation.ts';
	import NetworkControls from '#lib/components/visualisations/NetworkControls.svelte';
	import type { LocationDatum } from '#lib/data/geo.ts';
	import { author } from '#lib/data/siteConfig.ts';
	import {
		arcHeight,
		countOf,
		indexLinks,
		languageShares,
		locationsCount,
		networkRoster,
		numberSections,
		typeColors,
		typeLabeller,
		yearsCovered,
		yearTableRows
	} from '#lib/utils/vizPage.ts';
	import { scaleKeyTerms } from '#lib/utils/keyTerms.ts';
	import { COMMUNICATION_TYPE_CHART_LABELS } from '#lib/utils/typeUtils.ts';

	let { data } = $props();

	// The talks index, which every ranked row, matrix row and figure links into.
	const talksIndex = resolve('/conference-activity');

	const formatTypeLabel = typeLabeller(COMMUNICATION_TYPE_CHART_LABELS);
	const communicationTypes = Object.keys(communicationsByType).sort();
	const formattedTypes = communicationTypes.map(formatTypeLabel);

	// 1. Communications per year by type (stacked bar) via the shared aggregator.
	const perYearStackedData = $derived(
		buildStackedByYear(allCommunications, {
			getYear: (comm) => comm.year,
			getType: (comm) => comm.type ?? 'other',
			typeKeys: communicationTypes,
			labelFor: formatTypeLabel
		})
	);

	// 2. Communications by type, ranked. A ranked bar reads the near-ties a
	// doughnut hid: two slices at 31.65% and 31.64% are the same arc to the eye.
	const typeDistribution = $derived<RankedBarRow[]>(
		communicationTypes
			.map((type) => ({
				id: type,
				label: formatTypeLabel(type),
				value: communicationsByType[type]?.length ?? 0,
				href: links.where({ type })
			}))
			.sort((a, b) => b.value - a.value)
	);

	// 3. Language shares.
	const languages = languageShares(allCommunications);

	// 4. Communications by country (horizontal bar).
	const countryData = $derived<RankedBarRow[]>(
		tallyBy(allCommunications, (comm) => comm.country).map(({ key, count }) => ({
			id: key,
			label: key,
			value: count,
			href: links.where({ country: key })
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
	const links = $derived(indexLinks(talksIndex, tagPeriods.periods));

	// 7. Co-presenter network — anchored on Frédérick Madore, radiating out to
	// every co-author, panel participant, and paper author.
	const copresenterNetwork = $derived(
		buildCommunicationCoPresenterNetwork(allCommunications, author.name, data.peopleNames)
	);
	const copresenters = $derived(
		networkRoster(copresenterNetwork, [{ kind: 'peer', label: 'Co-presenter' }])
	);
	const copresenterCount = $derived(copresenters.people.length);

	let copresenterTopN = $state(20);
	let copresenterVisibleKinds = $state<NetworkEdgeKind[]>(['peer']);
	let copresenterSearch = $state('');

	// Institution network: institutions linked when their members appeared in the
	// same panel, workshop, or event. Small affiliation corpus, so thresholds stay
	// at 1/1 (see buildInstitutionNetwork). Olive entity nodes.
	const institutionNetwork = $derived(
		buildInstitutionNetwork(allCommunications, { names: data.institutionNames })
	);

	// Tag co-occurrence network: tags linked when they appear on the same
	// communication. Keeps the page symmetric with the publications one.
	const tagNetwork = $derived(
		buildCooccurrenceNetwork(allCommunications, {
			getKeys: (comm) => comm.tags,
			getId: (comm) => comm.id,
			getTitle: (comm) => comm.title
		})
	);
	const tagSuggestions = $derived(tagNetwork.nodes.map((n) => n.id));
	let tagTopN = $state(25);
	let tagSearch = $state('');
	let tagDrawn = $state<number>();

	// 8. Talks by project and kind — a cross-tabulation, one row per research
	// project and one column per kind of talk, each ordered by its total.
	const projectTypeTable = $derived(
		buildCrossTab(
			allCommunications,
			(comm) => comm.project,
			(comm) => comm.type ?? 'other'
		)
	);
	// 9. Locations map — aggregate communications by country and list the
	// individual titles (with their city as the subtitle) in the popup.
	const locationMapData: LocationDatum[] = $derived(
		buildLocationData(
			allCommunications,
			(comm) => comm.country,
			(comm) => ({ id: comm.id, title: comm.title, subtitle: comm.location, type: comm.type })
		)
	);
	const covered = yearsCovered(allCommunications);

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
	const perYearTableRows = $derived(yearTableRows(perYearStackedData, formattedTypes, buildYear));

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

	const figures = $derived([
		{ label: 'Talks', value: allCommunications.length },
		{ label: 'Years covered', value: `${covered.first}–${covered.last}` },
		{ label: 'Countries', value: countryData.length },
		{ label: 'Co-presenters', value: copresenterCount },
		{ label: 'Institutions', value: institutionNetwork.nodes.length },
		{ label: 'Research projects', value: projectTypeTable.rows.length }
	]);

	// ---------- Section register ----------

	/**
	 * One entry per section, in page order. `ContentsLedger` renders it as the
	 * contents ledger and each entry is spread into its own `VizSection`, so the
	 * ledger and the section heads can never drift apart.
	 */
	const sections = $derived(
		numberSections({
			perYear: {
				id: 'per-year',
				title: 'Talks per year, by type',
				count: countOf(allCommunications.length, 'talk')
			},
			byType: {
				id: 'by-type',
				title: 'Talks by type',
				count: countOf(typeDistribution.length, 'type')
			},
			languages: {
				id: 'languages',
				title: 'Talks by language',
				count: countOf(languages.length, 'language')
			},
			countries: {
				id: 'countries',
				title: 'Talks by country',
				count: countOf(countryData.length, 'country', 'countries')
			},
			tags: {
				id: 'tags',
				title: 'Tags, by frequency',
				count: countOf(tagCounts.length, 'tag')
			},
			tagMatrix: {
				id: 'tag-matrix',
				title: 'Tag co-occurrence matrix',
				count: countOf(tagNetwork.nodes.length, 'tag')
			},
			tagPeriods: {
				id: 'tags-by-period',
				title: 'Tags by period',
				count: countOf(tagPeriods.rows.length, 'tag')
			},
			copresenters: {
				id: 'co-presenters',
				title: 'Co-presenter network',
				count: countOf(copresenterCount, 'co-presenter')
			},
			institutions: {
				id: 'institutions',
				title: 'Institution network',
				count: countOf(institutionNetwork.nodes.length, 'institution')
			},
			projects: {
				id: 'projects',
				title: 'Talks by research project',
				count: countOf(projectTypeTable.rows.length, 'project')
			},
			locations: {
				id: 'venue-locations',
				title: 'Venue and collaborator locations',
				count: locationsCount(locations, locationMapData, 'talk')
			},
			timeline: {
				id: 'project-timeline',
				title: 'Research projects, over time',
				count: countOf(projectTimelineData.length, 'project')
			}
		})
	);
</script>

<VizPage
	title="Talks & Events Visualisations"
	description="The record of talks and events counted: talks per year and type, languages, countries, tags, co-presenters, institutions and venues."
	keywords="conferences, presentations, visualisations, co-presenters, research projects, map, Frédérick Madore"
	index={{ label: 'Talks & Events', path: '/conference-activity' }}
	breadcrumbJsonLdId="breadcrumb-json-ld-conf-activity-viz"
	figures={{ id: 'record-in-numbers', title: 'The record, in numbers', rows: figures }}
	{sections}
>
	{#snippet intro()}
		The record of talks and events, counted: {allCommunications.length} talks over {covered.span} years,
		read by year, type, language, country and collaborator. Every figure below is computed from the same
		data files that set the index.
	{/snippet}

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
			colorMap={typeColors(communicationsByType, formatTypeLabel)}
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
			<VizEmpty>No talk types recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.languages}
		description="The share of the record delivered in each language. A talk given in two languages is counted once in each, so the bars are shares of the language tally rather than of the talk count."
	>
		{#if languages.length > 0}
			<LanguageShares shares={languages} />
		{:else}
			<VizEmpty>No languages recorded.</VizEmpty>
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
			<VizEmpty>No countries recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.tags}
		description="The tags assigned to the talks, the sixty most frequent set at a size proportional to the number of talks carrying each. Select a term to open the index filtered to it."
	>
		{#if tagTerms.length > 0}
			<KeyTermsCloud
				terms={tagTerms}
				itemSingular="talk"
				href={(tag) => resolve(`/conference-activity?tag=${encodeURIComponent(tag)}`)}
			/>
		{:else}
			<VizEmpty>No tags recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.tagMatrix}
		description="Each cell is a pair of tags that appear together on the same talk; the stronger its tint, the more talks carry both. Rows are ordered so related tags sit next to each other, gathering the thematic blocks along the diagonal. Singletons and one-off pairings are omitted."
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
					drawn={tagDrawn}
				/>
			{/if}
		{/snippet}
		<NetworkMatrix
			nodes={tagNetwork.nodes}
			edges={tagNetwork.edges}
			maxNodes={tagTopN}
			highlightQuery={tagSearch}
			bind:drawn={tagDrawn}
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
				caption="Talks by tag and period of the record, with each tag’s total and all talks in each period."
				rowHeading="Tag"
				totalLabel="All talks"
				rowHref={links.tag}
				cellHref={links.tagPeriod}
				itemSingular="talk"
				itemPlural="talks"
			/>
		{:else}
			<VizEmpty>No tag is carried by five or more talks.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.copresenters}
		description="People who have co-presented, co-organised panels, or contributed papers alongside me, ranked by how many talks we share. The arcs join pairs who appeared together in the same talk. My own link to each of them is a given, so it is not drawn."
		variant="arc"
		height={arcHeight(copresenterTopN, copresenterCount)}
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
					edgeKindOptions={copresenters.layers}
					searchLabel="Search co-presenters"
					searchPlaceholder="Type a name…"
					entityLabel="co-presenters"
					suggestions={copresenters.people}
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
		description="Each row is a research project and each column a kind of talk; the stronger a cell’s tint, the more talks it holds. Select a project or a figure to open the talks it counts."
	>
		{#if projectTypeTable.rows.length > 0}
			<CrossTabTable
				table={projectTypeTable}
				caption="Talks by research project and kind of talk, with each project’s total."
				rowHeading="Project"
				totalLabel="All projects"
				columnLabel={formatTypeLabel}
				rowHref={links.project}
				cellHref={(project, type) => links.where({ project, type })}
				itemSingular="talk"
				itemPlural="talks"
			/>
		{:else}
			<VizEmpty>No project data recorded.</VizEmpty>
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
			years={covered.years}
			basePath="/communications"
			itemLabel="Talks"
		>
			<LocationMapPlate {locations} basePath="/communications" itemLabel="talk" />
		</CollaboratorExplorer>
	</VizSection>

	<VizSection
		{...sections.timeline}
		description="A row per research project, a column per year. The ink rule runs under the years of the period its project record gives, open-ended projects running to {buildYear}; each figure is the project’s talks that year, inside the period or not. Select a project or a figure to open the talks it counts."
	>
		{#if projectTimelineData.length > 0}
			<ProjectYearMatrix
				data={projectTimelineData}
				caption="Talks by research project and year, with each project’s recorded period, total, and the talks given outside it."
				{buildYear}
				rowHref={links.project}
				cellHref={links.projectYear}
				itemSingular="talk"
				itemPlural="talks"
			/>
		{:else}
			<VizEmpty>No project data recorded.</VizEmpty>
		{/if}
	</VizSection>
</VizPage>
