<script lang="ts">
	import { resolve } from '$app/paths';
	import { allPublications, publicationsByType } from '#lib/data/publications/index.ts';
	import YearColumns from '#lib/components/visualisations/YearColumns.svelte';
	import RankedBars from '#lib/components/visualisations/RankedBars.svelte';
	import StackedYearBars from '#lib/components/visualisations/StackedYearBars.svelte';
	import NetworkMatrix from '#lib/components/visualisations/NetworkMatrix.svelte';
	import NetworkArcDiagram from '#lib/components/visualisations/NetworkArcDiagram.svelte';
	import VenueLedger from '#lib/components/visualisations/VenueLedger.svelte';
	import CrossTabTable from '#lib/components/visualisations/CrossTabTable.svelte';
	import ProjectYearMatrix from '#lib/components/visualisations/ProjectYearMatrix.svelte';
	import KeyTermsCloud from '#lib/components/visualisations/KeyTermsCloud.svelte';
	import LanguageShares from '#lib/components/visualisations/LanguageShares.svelte';
	import VizEmpty from '#lib/components/visualisations/VizEmpty.svelte';
	import VizPage from '#lib/components/visualisations/VizPage.svelte';
	import VizSection from '#lib/components/visualisations/VizSection.svelte';
	import VizDataTable from '#lib/components/visualisations/VizDataTable.svelte';
	import CollaboratorExplorer from '#lib/components/visualisations/CollaboratorExplorer.svelte';
	import { buildPublicationCollaborators } from '#lib/utils/collaboratorAggregation.ts';
	import LanguageToggle, {
		languageToggleOptions
	} from '#lib/components/visualisations/LanguageToggle.svelte';
	import CitationSections from '#lib/components/visualisations/CitationSections.svelte';
	import {
		buildLocationData,
		tallyBy,
		groupByKey,
		buildProjectTimeline,
		buildTagPeriods,
		buildCitationsByWorkYear,
		buildStackedByYear,
		fillYearSeries
	} from '#lib/utils/vizAggregation.ts';
	import { allResearchProjects } from '#lib/data/research/index.ts';
	import { parseProjectPeriod } from '#lib/utils/projectPeriod.ts';
	import { CollaboratorLocations } from '#lib/utils/collaboratorLocations.svelte.ts';
	import LocationMapPlate from '#lib/components/visualisations/LocationMapPlate.svelte';
	import { BUILT_AT } from '#lib/utils/buildDate.ts';
	import {
		buildPublicationCollaborationNetwork,
		buildCooccurrenceNetwork
	} from '#lib/utils/networkAggregation.ts';
	import type { NetworkEdgeKind } from '#lib/utils/networkAggregation.ts';
	import { PUBLICATION_TYPE_CHART_LABELS } from '#lib/utils/publicationTypeLabels.ts';
	import NetworkControls from '#lib/components/visualisations/NetworkControls.svelte';
	import { buildVenueLedger } from '#lib/utils/venueLedger.ts';
	import { author } from '#lib/data/siteConfig.ts';
	import type { LocationDatum } from '#lib/data/geo.ts';
	import {
		arcHeight,
		countOf,
		indexLinks,
		languageShares,
		locationsCount,
		networkRoster,
		numberSections,
		totalsByYear,
		typeColors,
		typeLabeller,
		yearsCovered,
		yearTableRows
	} from '#lib/utils/vizPage.ts';
	import { scaleKeyTerms } from '#lib/utils/keyTerms.ts';
	import { corpusSummary } from '#lib/data/analysis/corpusSummary.generated.ts';
	import type { NgramFrequency } from '#lib/types/index.ts';

	let { data } = $props();

	// The bibliography, which every ranked row, matrix row and figure links into.
	const publicationsIndex = resolve('/publications');

	/**
	 * The year that has happened: the build's, so the prerendered page and the
	 * hydrated one agree. It alone takes the pine "current" accent on a year
	 * axis; later years hold forthcoming work and are drawn in outline.
	 */
	const buildYear = BUILT_AT.getUTCFullYear();

	// Citations per year, every year from the first to the last (empty ones as
	// zero), so the axis never sets two distant years side by side.
	const citationsPerYearData = $derived(
		fillYearSeries(
			new Map(
				tallyBy(allPublications, (pub) =>
					pub.citedBy
						?.filter((citation) => typeof citation.year === 'number')
						.map((citation) => String(citation.year))
				).map(({ key, count }) => [parseInt(key), count])
			)
		).map(({ year, value }) => ({ year, count: value }))
	);

	const citedAuthorsData = $derived(
		tallyBy(allPublications, (pub) =>
			pub.citedBy?.flatMap((citation) => (Array.isArray(citation.authors) ? citation.authors : []))
		).map(({ key, count }) => ({ author: key, count }))
	);

	// Citations by work and year: a compact cross-tab of every cited publication
	// against the years its citations appeared.
	const citationsByWorkYear = $derived(buildCitationsByWorkYear(allPublications));
	const publicationById = $derived(new Map(allPublications.map((pub) => [pub.id, pub])));
	const citedWorkLabel = (id: string) => {
		const pub = publicationById.get(id);
		return pub ? `${pub.title} (${pub.year})` : id;
	};
	const citedWorkHref = (id: string) => resolve('/publications/[id]', { id });

	// Countries studied: ranked by the number of publications covering each
	// country, each row linking to the bibliography filtered to it.
	const countriesStudied = $derived(
		tallyBy(allPublications, (pub) => pub.country)
			.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
			.map(({ key, count }) => ({
				id: key,
				label: key,
				value: count,
				href: links.where({ country: key })
			}))
	);

	const languages = languageShares(allPublications);

	// Keyword frequencies, scaled for the key-terms cloud. Each term links to the
	// bibliography filtered to it — the cloud is an index, not an ornament.
	const keywordCounts = $derived(
		tallyBy(allPublications, (pub) => pub.tags).map(({ key, count }) => ({ word: key, count }))
	);
	const keywordTerms = $derived(scaleKeyTerms(keywordCounts));

	const formatTypeLabel = typeLabeller(PUBLICATION_TYPE_CHART_LABELS);
	const publicationTypes = Object.keys(publicationsByType).sort();
	const formattedPublicationTypes = publicationTypes.map(formatTypeLabel);

	// Stacked bar rows (Publications per Year by Type) via the shared aggregator.
	const publicationsPerYearStackedData = $derived(
		buildStackedByYear(allPublications, {
			getYear: (pub) => pub.year,
			getType: (pub) => pub.type,
			typeKeys: publicationTypes,
			labelFor: formatTypeLabel
		})
	);

	// Pages per year: every year from the first to the last, gaps as zeros.
	const pagesPerYearData = $derived(
		fillYearSeries(totalsByYear(allPublications, (pub) => pub.pageCount))
	);

	const totalPages = $derived(pagesPerYearData.reduce((sum, d) => sum + d.value, 0));

	const totalCitations = $derived(citationsPerYearData.reduce((sum, d) => sum + d.count, 0));

	// The current year's bar takes pine — the Year-Bar Strip idiom — when it has
	// one; a later, forthcoming year never does. Every other bar is ink.
	const currentPagesYear = $derived(
		pagesPerYearData.some((d) => d.year === buildYear) ? buildYear : undefined
	);

	// Author collaboration network (nodes + weighted edges), built by the shared
	// tested aggregator.
	const collaborationNetwork = $derived(
		buildPublicationCollaborationNetwork(allPublications, author.name, data.peopleNames)
	);
	const collaborators = $derived(
		networkRoster(collaborationNetwork, [
			{ kind: 'peer', label: 'Co-author' },
			{ kind: 'contributor', label: 'Contributor' }
		])
	);
	const collaboratorCount = $derived(collaborators.people.length);

	// Network control state (Author Collaboration Network).
	let collabTopN = $state(20);
	let collabVisibleKinds = $state<NetworkEdgeKind[]>(['peer', 'contributor']);
	let collabSearch = $state('');

	// Keyword co-occurrence network: tags linked when they appear on the same
	// publication. Entity nodes, single edge kind (co-occurrence, always on).
	const keywordNetwork = $derived(
		buildCooccurrenceNetwork(allPublications, {
			getKeys: (pub) => pub.tags,
			getId: (pub) => pub.id,
			getTitle: (pub) => pub.title
		})
	);
	const keywordSuggestions = $derived(keywordNetwork.nodes.map((n) => n.id));
	// Tags against three periods of the record: the subjects that fade and the
	// ones that arrive. Each row and figure opens the index filtered to it.
	const tagPeriods = $derived(
		buildTagPeriods(allPublications, { getYear: (item) => item.year, getTags: (item) => item.tags })
	);
	const links = $derived(indexLinks(publicationsIndex, tagPeriods.periods));

	let keywordTopN = $state(25);
	let keywordSearch = $state('');
	let keywordDrawn = $state<number>();

	// Where the work appeared: journals and series, then book publishers, each
	// venue ranked by the works it carries (see utils/venueLedger.ts).
	const venueLedger = $derived(buildVenueLedger(allPublications));

	// Research projects: each against the period its research record gives,
	// with the publications at the years they appeared (inside it or not).
	const projectYears = new Map(allResearchProjects.map((p) => [p.projectName, p.years]));
	const projectTimelineData = $derived(
		buildProjectTimeline(
			groupByKey(allPublications, (pub) => pub.project),
			(pub) => ({ title: pub.title, year: pub.year, type: pub.type }),
			(name) => parseProjectPeriod(projectYears.get(name), buildYear)
		)
	);

	// Calculate publisher location data for map visualization
	const publisherLocationData: LocationDatum[] = $derived(
		buildLocationData(
			allPublications,
			(pub) => pub.publisherLocation,
			(pub) => ({ id: pub.id, title: pub.title, subtitle: pub.publisher, type: pub.type })
		)
	);

	const covered = yearsCovered(allPublications);

	// The locations section: the dataset toggle, the registries the collaborator
	// view resolves, and the lazily loaded map (CollaboratorLocations).
	const locations = new CollaboratorLocations({
		locations: () => publisherLocationData,
		collaborators: (people, institutions, year, includeUncertain) =>
			buildPublicationCollaborators(allPublications, people, institutions, year, includeUncertain)
	});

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
		yearTableRows(publicationsPerYearStackedData, formattedPublicationTypes, buildYear)
	);

	const locationDescription = $derived(
		locations.dataset === 'collaborators'
			? 'Institutional affiliations of co-authors and co-editors, with the shared works recorded for each person. Chapter contributors to the edited volumes appear in the collaboration network, not on this map.'
			: locations.mapUnavailable
				? 'The countries of the publishers and journals, taken from the place of publication recorded on each work.'
				: 'The countries of the publishers and journals, taken from the place of publication recorded on each work. Switch between proportional markers and country shading; select a country to list its publications.'
	);
	// Full-text language filter for the term cloud (the phrases plate has its own).
	type CorpusLanguage = 'all' | 'en' | 'fr';
	let corpusLanguage = $state<CorpusLanguage>('all');

	// A toggle is only worth drawing when the corpus has something to toggle
	// between; with one language analysed it is three buttons for one answer.
	const languageOptions = $derived(
		languageToggleOptions(corpusSummary.analysed.en, corpusSummary.analysed.fr)
	);
	const showLanguageToggle = $derived(languageOptions.length > 1);

	/** Reader-facing name of the current filter, for the empty-state messages. */
	const languageLabel = (lang: CorpusLanguage) =>
		lang === 'all' ? 'any' : lang === 'en' ? 'English' : 'French';

	// How many publications stand behind the current language filter.
	const analysedCount = $derived(corpusSummary.analysed[corpusLanguage]);

	// Lemmatised full-text terms, scaled for the key-terms cloud.
	const fullTextTerms = $derived(scaleKeyTerms(corpusSummary.wordCloud[corpusLanguage]));

	// The phrases plate keeps its own language and opens on one, never on the
	// merged list: a phrase is a sequence in one language, and "All" interleaved
	// "communauté musulman" with "muslim community" as if they were rivals. It
	// opens on the language with more analysed works.
	let bigramLanguage = $state<CorpusLanguage>(
		languageToggleOptions(corpusSummary.analysed.en, corpusSummary.analysed.fr).length > 1
			? corpusSummary.analysed.fr > corpusSummary.analysed.en
				? 'fr'
				: 'en'
			: 'all'
	);
	const bigramsData = $derived<NgramFrequency[]>(corpusSummary.bigrams[bigramLanguage]);

	// ---------- The corpus, in numbers ----------

	const figures = $derived([
		{ label: 'Works', value: allPublications.length },
		{ label: 'Years covered', value: `${covered.first}–${covered.last}` },
		{ label: 'Languages', value: languages.length },
		{ label: 'Keywords', value: keywordCounts.length },
		{ label: 'Co-authors and contributors', value: collaboratorCount },
		{ label: 'Citations recorded', value: totalCitations },
		{ label: 'Citing authors', value: citedAuthorsData.length }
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
				title: 'Publications per year, by type',
				count: countOf(allPublications.length, 'publication')
			},
			pages: {
				id: 'pages-per-year',
				title: 'Pages published per year',
				count: countOf(totalPages, 'page')
			},
			languages: {
				id: 'languages',
				title: 'Publications by language',
				count: countOf(languages.length, 'language')
			},
			keywords: {
				id: 'keywords',
				title: 'Keywords, by frequency',
				count: countOf(keywordCounts.length, 'keyword')
			},
			keywordMatrix: {
				id: 'keyword-matrix',
				title: 'Keyword co-occurrence matrix',
				count: countOf(keywordNetwork.nodes.length, 'keyword')
			},
			tagPeriods: {
				id: 'tags-by-period',
				title: 'Tags by period',
				count: countOf(tagPeriods.rows.length, 'tag')
			},
			fullText: {
				id: 'full-text-terms',
				title: 'Full-text terms, by frequency',
				count: countOf(analysedCount, 'publication analysed', 'publications analysed')
			},
			bigrams: {
				id: 'bigrams',
				title: 'Two-word phrases, by frequency',
				count: countOf(bigramsData.length, 'phrase')
			},
			collaborators: {
				id: 'collaborators',
				title: 'Author collaboration network',
				count: countOf(collaboratorCount, 'collaborator')
			},
			venues: {
				id: 'venues',
				title: 'Publication venues',
				count: countOf(venueLedger.venueCount, 'venue')
			},
			projects: {
				id: 'project-timeline',
				title: 'Research projects, over time',
				count: countOf(projectTimelineData.length, 'project')
			},
			countriesStudied: {
				id: 'countries-studied',
				title: 'Countries studied',
				count: countOf(countriesStudied.length, 'country', 'countries')
			},
			locations: {
				id: 'publisher-locations',
				title: 'Publisher and collaborator locations',
				count: locationsCount(locations, publisherLocationData, 'publication')
			},
			citationsPerYear: {
				id: 'citations-per-year',
				title: 'Citations per year',
				count: countOf(totalCitations, 'citation')
			},
			citationsByWork: {
				id: 'citations-by-work',
				title: 'Citations by work and year',
				count: countOf(citationsByWorkYear.rows.length, 'cited work', 'cited works')
			},
			citingAuthors: {
				id: 'citing-authors',
				title: 'Authors citing the work most often',
				count: countOf(citedAuthorsData.length, 'author')
			}
		})
	);
</script>

<VizPage
	title="Publication Visualisations"
	description="The publication record counted: works per year and type, languages, keywords, venues, collaborators and recorded citations."
	keywords="publications, visualisations, citations, research analytics, Frédérick Madore"
	index={{ label: 'Publications', path: '/publications' }}
	breadcrumbJsonLdId="breadcrumb-json-ld-pub-viz"
	figures={{ id: 'corpus-in-numbers', title: 'The corpus, in numbers', rows: figures }}
	{sections}
>
	{#snippet intro()}
		The publication record, counted: {allPublications.length} works over {covered.span} years, read by
		year, language, keyword, venue and citation. Every figure below is computed from the same data files
		that set the bibliography.
	{/snippet}

	<VizSection
		{...sections.perYear}
		description="Every publication counted in the year it appeared and stacked by type, from the year and type recorded on each work. Years after {buildYear} hold forthcoming work, drawn in outline."
		variant="stacked"
		height="450px"
		hasData={publicationsPerYearStackedData.length > 0 && publicationTypes.length > 0}
		empty="No publication years recorded."
	>
		<StackedYearBars
			data={publicationsPerYearStackedData}
			keys={formattedPublicationTypes}
			colorMap={typeColors(publicationsByType, formatTypeLabel)}
			measure="Publications per year by type"
			itemSingular="publication"
			itemPlural="publications"
			forthcomingAfter={buildYear}
			filename="publications-per-year"
		/>
		{#snippet table()}
			<VizDataTable
				rows={perYearTableRows}
				columns={formattedPublicationTypes}
				keyLabel="Year"
				valueLabel="Total"
				caption="Publications per year by type, with the total for each year."
			/>
		{/snippet}
	</VizSection>

	<VizSection
		{...sections.pages}
		description="Pages published each year, counting only the works whose record carries a page count; the current year is marked, and later years, which hold forthcoming work, are drawn in outline."
	>
		{#if pagesPerYearData.length > 0}
			<YearColumns
				data={pagesPerYearData}
				label="Pages published per year"
				accentYear={currentPagesYear}
				forthcomingAfter={buildYear}
				itemSingular="page"
				itemPlural="pages"
			/>
		{:else}
			<VizEmpty>No page counts recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.languages}
		description="The share of the record written in each language. A work declaring two languages is counted once in each, so the bars are shares of the language tally rather than of the work count."
	>
		{#if languages.length > 0}
			<LanguageShares shares={languages} />
		{:else}
			<VizEmpty>No languages recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.keywords}
		description="The keywords assigned to the publications, the sixty most frequent set at a size proportional to the number of works carrying each. Select a term to open the bibliography filtered to it."
	>
		{#if keywordTerms.length > 0}
			<KeyTermsCloud
				terms={keywordTerms}
				itemSingular="publication"
				href={(tag) => resolve(`/publications?tag=${encodeURIComponent(tag)}`)}
			/>
		{:else}
			<VizEmpty>No keywords recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.keywordMatrix}
		description="Each cell is a pair of keywords that appear together on the same publication; the stronger its tint, the more publications carry both. Rows are ordered so related keywords sit next to each other, which gathers the thematic blocks along the diagonal. Singletons and one-off pairings are omitted."
		variant="matrix"
		placeholderHeight="400px"
		hasData={keywordNetwork.nodes.length > 0}
		empty="Not enough keyword overlap to display a co-occurrence matrix."
	>
		{#snippet controls()}
			{#if keywordNetwork.nodes.length > 0}
				<NetworkControls
					bind:topN={keywordTopN}
					bind:searchQuery={keywordSearch}
					maxN={keywordNetwork.nodes.length}
					minN={10}
					searchLabel="Search keywords"
					searchPlaceholder="Type a keyword…"
					entityLabel="keywords"
					suggestions={keywordSuggestions}
					drawn={keywordDrawn}
				/>
			{/if}
		{/snippet}
		<NetworkMatrix
			nodes={keywordNetwork.nodes}
			edges={keywordNetwork.edges}
			maxNodes={keywordTopN}
			highlightQuery={keywordSearch}
			bind:drawn={keywordDrawn}
			filename="keyword-cooccurrence-matrix"
			labels={{
				itemSingular: 'publication',
				itemPlural: 'Publications',
				entityNode: 'Keywords',
				sharedLabel: 'Publications sharing both'
			}}
		/>
	</VizSection>

	<VizSection
		{...sections.tagPeriods}
		description="The tags carried by five or more publications, against three periods of the record. Each figure counts the publications with that tag in the period; the foot gives all publications in each period, so a rise can be read against how much there was. Tags are ordered by when their weight falls, earliest first. Select a tag or a figure to open the publications it counts."
	>
		{#if tagPeriods.rows.length > 0}
			<CrossTabTable
				table={tagPeriods}
				fit
				caption="Publications by tag and period of the record, with each tag’s total and all publications in each period."
				rowHeading="Tag"
				totalLabel="All publications"
				rowHref={links.tag}
				cellHref={links.tagPeriod}
				itemSingular="publication"
				itemPlural="publications"
			/>
		{:else}
			<VizEmpty>No tag is carried by five or more publications.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.fullText}
		description="The sixty most frequent terms in the full text of the publications that have been analysed, lemmatised so that inflected forms are counted together."
	>
		{#snippet controls()}
			{#if showLanguageToggle}
				<LanguageToggle
					bind:current={corpusLanguage}
					enCount={corpusSummary.analysed.en}
					frCount={corpusSummary.analysed.fr}
				/>
			{/if}
		{/snippet}
		{#if fullTextTerms.length > 0}
			<KeyTermsCloud terms={fullTextTerms} itemSingular="occurrence" />
		{:else}
			<VizEmpty>
				{#if corpusSummary.publicationCount === 0}
					No full-text analysis is available for this visualisation.
				{:else}
					No full-text analysis is available for {languageLabel(corpusLanguage)} publications.
				{/if}
			</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.bigrams}
		description="The most frequent two-word phrases in the same full-text corpus, one language at a time. Phrases are counted and printed as lemmas (dictionary forms), so “communauté musulmane” in the text reads “communauté musulman” here, and two names that often stand together count as a phrase."
	>
		{#snippet controls()}
			{#if showLanguageToggle}
				<LanguageToggle
					bind:current={bigramLanguage}
					enCount={corpusSummary.analysed.en}
					frCount={corpusSummary.analysed.fr}
				/>
			{/if}
		{/snippet}
		{#if corpusSummary.publicationCount > 0 && bigramsData.length > 0}
			<RankedBars
				rows={bigramsData.map((d) => ({ id: d.ngram, label: d.ngram, value: d.count }))}
				label="Two-word phrases by frequency"
				itemSingular="occurrence"
				itemPlural="occurrences"
			/>
		{:else}
			<VizEmpty>
				{#if corpusSummary.publicationCount === 0}
					No full-text analysis is available for this visualisation.
				{:else}
					No phrase data is available for {languageLabel(bigramLanguage)} publications.
				{/if}
			</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.collaborators}
		description="Collaborators ranked by how many publications we share. The arcs on the left join people who have worked with each other. My own link to each of them is a given, so it is not drawn."
		variant="arc"
		height={arcHeight(collabTopN, collaboratorCount)}
		placeholderHeight="400px"
		hasData={collaboratorCount > 0}
		empty="No collaborators recorded."
	>
		{#snippet controls()}
			{#if collaboratorCount > 0}
				<NetworkControls
					bind:topN={collabTopN}
					bind:visibleKinds={collabVisibleKinds}
					bind:searchQuery={collabSearch}
					maxN={collaboratorCount}
					edgeKindOptions={collaborators.layers}
					searchLabel="Search collaborators"
					searchPlaceholder="Type a name…"
					entityLabel="collaborators"
					suggestions={collaborators.people}
				/>
			{/if}
		{/snippet}
		<NetworkArcDiagram
			nodes={collaborationNetwork.nodes}
			edges={collaborationNetwork.edges}
			centerId={author.name}
			maxNodes={collabTopN}
			visibleEdgeKinds={collabVisibleKinds}
			highlightQuery={collabSearch}
			filename="collaboration-arcs"
		/>
	</VizSection>

	<VizSection
		{...sections.venues}
		description="Where the work appears: journals and report series in one ledger, book and proceedings publishers in the other. Each venue carrying more than one work has a row, with a square per work; the venues carrying one are listed together beneath. Select a year or a venue to open the work."
	>
		{#if venueLedger.groups.length > 0}
			<VenueLedger ledger={venueLedger} />
		{:else}
			<VizEmpty>No venues recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.projects}
		description="A row per research project, a column per year. The ink rule runs under the years of the period its project record gives, open-ended projects running to {buildYear}; each figure is the project’s publications that year, inside the period or not. Select a project or a figure to open the publications it counts."
	>
		{#if projectTimelineData.length > 0}
			<ProjectYearMatrix
				data={projectTimelineData}
				caption="Publications by research project and year, with each project’s recorded period, total, and the publications that appeared outside it."
				{buildYear}
				rowHref={links.project}
				cellHref={links.projectYear}
				itemSingular="publication"
				itemPlural="publications"
			/>
		{:else}
			<VizEmpty>No project data recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection
		{...sections.countriesStudied}
		description="The countries the publications study, rather than where they were published. A comparative work covering more than one country is counted once in each. Select a country to open the bibliography filtered to it."
	>
		{#if countriesStudied.length > 0}
			<RankedBars
				rows={countriesStudied}
				label="Publications by country studied"
				itemSingular="publication"
				itemPlural="publications"
			/>
		{:else}
			<VizEmpty>No countries studied recorded.</VizEmpty>
		{/if}
	</VizSection>

	<VizSection {...sections.locations} description={locationDescription}>
		<CollaboratorExplorer
			bind:dataset={locations.dataset}
			bind:year={locations.year}
			bind:includeUncertain={locations.includeUncertain}
			locationLabel="Publishers"
			locationData={publisherLocationData}
			collaborators={locations.collaborators}
			status={locations.affiliationStatus}
			retry={locations.loadAffiliations}
			years={covered.years}
			basePath="/publications"
			itemLabel="Publications"
		>
			<LocationMapPlate {locations} basePath="/publications" itemLabel="publication" />
		</CollaboratorExplorer>
	</VizSection>

	<CitationSections
		years={citationsPerYearData}
		authors={citedAuthorsData}
		yearSection={sections.citationsPerYear}
		workYears={citationsByWorkYear}
		workSection={sections.citationsByWork}
		workLabel={citedWorkLabel}
		workHref={citedWorkHref}
		authorSection={sections.citingAuthors}
	/>
</VizPage>
