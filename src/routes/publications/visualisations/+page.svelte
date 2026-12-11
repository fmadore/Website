<script lang="ts">
	import SEO from '#lib/SEO.svelte';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import PageHeader from '#lib/components/common/PageHeader.svelte';
	import PageIntro from '#lib/components/common/PageIntro.svelte';
	import Breadcrumb from '#lib/components/molecules/Breadcrumb.svelte';
	import { resolve } from '$app/paths';
	import { basePrefix } from '#lib/utils/paths.ts';
	import { allPublications, publicationsByType } from '#lib/data/publications/index.ts';
	import JsonLd from '#lib/components/common/JsonLd.svelte';
	import {
		buildBreadcrumbJsonLd,
		createSubsectionBreadcrumbs
	} from '#lib/utils/breadcrumbJsonLd.ts';
	import YearColumns from '#lib/components/visualisations/YearColumns.svelte';
	import RankedBars from '#lib/components/visualisations/RankedBars.svelte';
	import StackedYearBars from '#lib/components/visualisations/StackedYearBars.svelte';
	import NetworkMatrix from '#lib/components/visualisations/NetworkMatrix.svelte';
	import NetworkArcDiagram from '#lib/components/visualisations/NetworkArcDiagram.svelte';
	import VenueLedger from '#lib/components/visualisations/VenueLedger.svelte';
	import CrossTabTable from '#lib/components/visualisations/CrossTabTable.svelte';
	import ProjectYearMatrix from '#lib/components/visualisations/ProjectYearMatrix.svelte';
	import VizSection from '#lib/components/visualisations/VizSection.svelte';
	import VizDataTable from '#lib/components/visualisations/VizDataTable.svelte';
	import CollaboratorExplorer from '#lib/components/visualisations/CollaboratorExplorer.svelte';
	import { buildPublicationCollaborators } from '#lib/utils/collaboratorAggregation.ts';
	import ContentsLedger from '#lib/components/common/ContentsLedger.svelte';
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
		fillYearSeries,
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
		buildPublicationCollaborationNetwork,
		buildCooccurrenceNetwork
	} from '#lib/utils/networkAggregation.ts';
	import type { NetworkEdgeKind } from '#lib/utils/networkAggregation.ts';
	import { PUBLICATION_TYPE_CHART_LABELS } from '#lib/utils/publicationTypeLabels.ts';
	import NetworkControls from '#lib/components/visualisations/NetworkControls.svelte';
	import { buildVenueLedger } from '#lib/utils/venueLedger.ts';
	import { author } from '#lib/data/siteConfig.ts';
	import type { LocationDatum } from '#lib/data/geo.ts';
	import { scaleKeyTerms } from '#lib/utils/keyTerms.ts';
	import { corpusSummary } from '#lib/data/analysis/corpusSummary.generated.ts';
	import type { NgramFrequency } from '#lib/types/index.ts';

	type CitationYearData = { year: number; count: number };
	type CitedAuthorData = { author: string; count: number };
	type LanguageData = { language: string; count: number };

	/**
	 * The year that has happened: the build's, so the prerendered page and the
	 * hydrated one agree. It alone takes the pine "current" accent on a year
	 * axis; later years hold forthcoming work and are drawn in outline.
	 */
	const buildYear = BUILT_AT.getUTCFullYear();

	// Citations per year, every year from the first to the last (empty ones as
	// zero), so the axis never sets two distant years side by side.
	const citationsPerYearData = $derived<CitationYearData[]>(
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

	const citedAuthorsData = $derived<CitedAuthorData[]>(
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
				href: `${publicationsIndex}?${new URLSearchParams({ country: key })}`
			}))
	);

	// Split comma-separated languages and count each one
	const languageData = $derived<LanguageData[]>(
		tallyBy(allPublications, (pub) => pub.language?.split(',')).map(({ key, count }) => ({
			language: key,
			count
		}))
	);

	/**
	 * Language shares as `.hbar` proportion rows. A two-value split is a
	 * proportion, not a distribution: the sanctioned meter states it in one line
	 * per language where a doughnut spent a whole plate on two arcs. The
	 * denominator is the language tally rather than the work count, because a
	 * bilingual work is counted once in each language.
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

	// Keyword frequencies, scaled for the key-terms cloud. Each term links to the
	// bibliography filtered to it — the cloud is an index, not an ornament.
	const keywordCounts = $derived(
		tallyBy(allPublications, (pub) => pub.tags).map(({ key, count }) => ({ word: key, count }))
	);
	const keywordTerms = $derived(scaleKeyTerms(keywordCounts));
	const uniqueKeywordCount = $derived(keywordCounts.length);

	// Helper function to format type labels for display
	const formatTypeLabel = (type: string): string =>
		PUBLICATION_TYPE_CHART_LABELS[type] || type.charAt(0).toUpperCase() + type.slice(1);

	const publicationTypesForStack = $derived(Object.keys(publicationsByType).sort());

	// Formatted labels for display in the chart
	const formattedPublicationTypes = $derived(
		publicationTypesForStack.map((type) => formatTypeLabel(type))
	);

	/**
	 * Categorical colours for the publication stack, keyed by the same label the
	 * rows carry. The order is corpus size descending (journal article, book
	 * chapter, bulletin article, book, blog post, special issue, working paper at
	 * the time of writing), ties broken on the raw type key so a rebuild never
	 * reshuffles the plate. Seven is the palette's length; every remaining type
	 * folds into "Other" inside the chart. Deriving the order from the data keeps
	 * the largest series on `--sys-viz-1` (pine) as the corpus grows.
	 */
	const publicationTypeColors = $derived(
		Object.fromEntries(
			Object.entries(publicationsByType)
				.sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
				.slice(0, 7)
				.map(([type], i) => [formatTypeLabel(type), `var(--sys-viz-${i + 1})`])
		)
	);

	// Stacked bar rows (Publications per Year by Type) via the shared aggregator.
	const publicationsPerYearStackedData = $derived(
		buildStackedByYear(allPublications, {
			getYear: (pub) => pub.year,
			getType: (pub) => pub.type,
			typeKeys: publicationTypesForStack,
			labelFor: formatTypeLabel
		})
	);

	// Pages per year: every year from the first to the last, gaps as zeros.
	const pagesPerYearData = $derived(
		(() => {
			const yearlyPageCounts: Record<number, number> = {};

			allPublications.forEach((pub) => {
				// Only include publications that have a pageCount value
				if (pub.pageCount && pub.pageCount > 0) {
					yearlyPageCounts[pub.year] = (yearlyPageCounts[pub.year] || 0) + pub.pageCount;
				}
			});

			return fillYearSeries(
				new Map(Object.entries(yearlyPageCounts).map(([year, pages]) => [parseInt(year), pages]))
			);
		})()
	);

	const totalPages = $derived(pagesPerYearData.reduce((sum, d) => sum + d.value, 0));

	// Calculate total citations reactively
	const totalCitations = $derived(
		citationsPerYearData.reduce((sum: number, item: CitationYearData) => sum + item.count, 0)
	);

	// The current year's bar takes pine — the Year-Bar Strip idiom — when it has
	// one; a later, forthcoming year never does. Every other bar is ink.
	const currentPagesYear = $derived(
		pagesPerYearData.some((d) => d.year === buildYear) ? buildYear : undefined
	);

	// Author collaboration network (nodes + weighted edges), built by the shared
	// tested aggregator. `collaborators` counts the non-centre nodes for the heading.
	const collaborationNetwork = $derived(
		buildPublicationCollaborationNetwork(allPublications, author.name)
	);
	const collaboratorCount = $derived(
		collaborationNetwork.nodes.filter((n) => n.kind !== 'center').length
	);
	// Toggleable edge layers (peer + contributor) with live counts for the chips.
	const collaborationEdgeOptions = $derived(
		(
			[
				{ kind: 'peer', label: 'Co-author' },
				{ kind: 'contributor', label: 'Contributor' }
			] as const
		)
			.map((o) => ({
				...o,
				count: collaborationNetwork.edges.filter((e) => e.kind === o.kind).length
			}))
			.filter((o) => o.count > 0)
	);
	const collaborationSuggestions = $derived(
		collaborationNetwork.nodes.filter((n) => n.kind !== 'center').map((n) => n.id)
	);

	// Network control state (Author Collaboration Network).
	let collabTopN = $state(20);
	let collabVisibleKinds = $state<NetworkEdgeKind[]>(['peer', 'contributor']);
	let collabSearch = $state('');
	// A cap, not a size (VizChartCard): the ledger is as tall as its rows, plus
	// room for the toolbar and a legend that wraps on a phone; past ~30 rows the
	// plate scrolls instead.
	const collabArcHeight = $derived(
		Math.round(Math.min(Math.min(collabTopN, collaboratorCount) * 24 + 260, 1050))
	);

	// Keyword co-occurrence network: tags linked when they appear on the same
	// publication. Entity nodes, single edge kind (co-occurrence, always on).
	const keywordNetwork = $derived(
		buildCooccurrenceNetwork(allPublications, {
			getKeys: (pub) => pub.tags,
			getTitle: (pub) => pub.title
		})
	);
	const keywordSuggestions = $derived(keywordNetwork.nodes.map((n) => n.id));
	// Tags against three periods of the record: the subjects that fade and the
	// ones that arrive. Each row and figure opens the index filtered to it.
	const tagPeriods = $derived(
		buildTagPeriods(allPublications, { getYear: (item) => item.year, getTags: (item) => item.tags })
	);
	const tagPeriodByKey = $derived(new Map(tagPeriods.periods.map((p) => [p.key, p])));
	const tagHref = (tag: string) => `${publicationsIndex}?${new URLSearchParams({ tag })}`;
	const tagPeriodHref = (tag: string, key: string) => {
		const period = tagPeriodByKey.get(key);
		const query: Record<string, string> = period
			? { tag, year_min: String(period.start), year_max: String(period.end) }
			: { tag };
		return `${publicationsIndex}?${new URLSearchParams(query)}`;
	};

	let keywordTopN = $state(25);
	let keywordSearch = $state('');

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
	// A matrix row or figure opens the index filtered to it.
	const publicationsIndex = resolve('/publications');
	const projectHref = (project: string) =>
		`${publicationsIndex}?${new URLSearchParams({ project })}`;
	const projectYearHref = (project: string, year: number) =>
		`${publicationsIndex}?${new URLSearchParams({ project, year_min: String(year), year_max: String(year) })}`;

	// Calculate publisher location data for map visualization
	const publisherLocationData: LocationDatum[] = $derived(
		buildLocationData(
			allPublications,
			(pub) => pub.publisherLocation,
			(pub) => ({ id: pub.id, title: pub.title, subtitle: pub.publisher, type: pub.type })
		)
	);

	// Calculate total publications with publisher location
	const totalWithLocation = $derived(
		publisherLocationData.reduce((sum, loc) => sum + loc.count, 0)
	);

	const collaborationYears = $derived(
		[...new Set(allPublications.map((publication) => publication.year))].sort((a, b) => b - a)
	);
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
	/** A year key for a table, marked when it holds forthcoming work. */
	const yearKey = (year: number) => (year > buildYear ? `${year} (forthcoming)` : String(year));
	const perYearTableRows = $derived(
		stackedTableRows(publicationsPerYearStackedData, formattedPublicationTypes).map((row) => ({
			...row,
			label: yearKey(Number(row.label))
		}))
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

	const publicationYears = $derived(allPublications.map((pub) => pub.year));
	const firstYear = $derived(Math.min(...publicationYears));
	const lastYear = $derived(Math.max(...publicationYears));
	const yearSpan = $derived(lastYear - firstYear + 1);

	type CorpusStat = { label: string; value: string; accent?: boolean };

	const corpusStats = $derived<CorpusStat[]>([
		{ label: 'Works', value: String(allPublications.length), accent: true },
		{ label: 'Years covered', value: `${firstYear}–${lastYear}` },
		{ label: 'Languages', value: String(languageData.length) },
		{ label: 'Keywords', value: String(uniqueKeywordCount) },
		{ label: 'Co-authors and contributors', value: String(collaboratorCount) },
		{ label: 'Citations recorded', value: String(totalCitations) },
		{ label: 'Citing authors', value: String(citedAuthorsData.length) }
	]);

	// ---------- Section register ----------

	/** `12 works`, or an empty string when there is nothing to count. */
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
			title: 'Publications per year, by type',
			count: countOf(allPublications.length, 'publication')
		},
		pages: {
			id: 'pages-per-year',
			no: '§ 2',
			title: 'Pages published per year',
			count: countOf(totalPages, 'page')
		},
		languages: {
			id: 'languages',
			no: '§ 3',
			title: 'Publications by language',
			count: countOf(languageData.length, 'language')
		},
		keywords: {
			id: 'keywords',
			no: '§ 4',
			title: 'Keywords, by frequency',
			count: countOf(uniqueKeywordCount, 'keyword')
		},
		keywordMatrix: {
			id: 'keyword-matrix',
			no: '§ 5',
			title: 'Keyword co-occurrence matrix',
			count: countOf(keywordNetwork.nodes.length, 'keyword')
		},
		tagPeriods: {
			id: 'tags-by-period',
			no: '§ 6',
			title: 'Tags by period',
			count: countOf(tagPeriods.rows.length, 'tag')
		},
		fullText: {
			id: 'full-text-terms',
			no: '§ 7',
			title: 'Full-text terms, by frequency',
			count: countOf(analysedCount, 'publication analysed', 'publications analysed')
		},
		bigrams: {
			id: 'bigrams',
			no: '§ 8',
			title: 'Two-word phrases, by frequency',
			count: countOf(bigramsData.length, 'phrase')
		},
		collaborators: {
			id: 'collaborators',
			no: '§ 9',
			title: 'Author collaboration network',
			count: countOf(collaboratorCount, 'collaborator')
		},
		venues: {
			id: 'venues',
			no: '§ 10',
			title: 'Publication venues',
			count: countOf(venueLedger.venueCount, 'venue')
		},
		projects: {
			id: 'project-timeline',
			no: '§ 11',
			title: 'Research projects, over time',
			count: countOf(projectTimelineData.length, 'project')
		},
		countriesStudied: {
			id: 'countries-studied',
			no: '§ 12',
			title: 'Countries studied',
			count: countOf(countriesStudied.length, 'country', 'countries')
		},
		locations: {
			id: 'publisher-locations',
			no: '§ 13',
			title: 'Publisher and collaborator locations',
			count:
				locations.dataset === 'collaborators'
					? locations.affiliationStatus === 'ready'
						? countOf(locations.collaborators.mappedPeople, 'collaborator')
						: ''
					: publisherLocationData.length > 0
						? `${publisherLocationData.length} countries, ${totalWithLocation} publications`
						: ''
		},
		citationsPerYear: {
			id: 'citations-per-year',
			no: '§ 14',
			title: 'Citations per year',
			count: countOf(totalCitations, 'citation')
		},
		citationsByWork: {
			id: 'citations-by-work',
			no: '§ 15',
			title: 'Citations by work and year',
			count: countOf(citationsByWorkYear.rows.length, 'cited work', 'cited works')
		},
		citingAuthors: {
			id: 'citing-authors',
			no: '§ 16',
			title: 'Authors citing the work most often',
			count: countOf(citedAuthorsData.length, 'author')
		}
	});

	const contentsItems = $derived(Object.values(sections));

	// Define breadcrumb items
	const breadcrumbItems = createSubsectionBreadcrumbs(
		basePrefix(),
		'Publications',
		'/publications',
		'Visualisations',
		'/publications/visualisations'
	);

	// JSON-LD for Breadcrumbs - uses reusable utility
	const breadcrumbJsonLd = $derived(buildBreadcrumbJsonLd(breadcrumbItems));
</script>

<SEO
	title={pageTitle('Publication Visualisations')}
	description="The publication record counted: works per year and type, languages, keywords, venues, collaborators and recorded citations."
	keywords="publications, visualisations, citations, research analytics, Frédérick Madore"
/>

<JsonLd id="breadcrumb-json-ld-pub-viz" json={breadcrumbJsonLd} />
<div class="viz-page-container">
	<Breadcrumb items={breadcrumbItems} />
	<PageHeader title="Publication Visualisations" />

	<div class="viz-masthead">
		<PageIntro>
			The publication record, counted: {allPublications.length} works over {yearSpan} years, read by year,
			language, keyword, venue and citation. Every figure below is computed from the same data files that
			set the bibliography.
		</PageIntro>

		<aside class="corpus-aside" aria-labelledby="corpus-in-numbers">
			<h2 class="rail-label" id="corpus-in-numbers">The corpus, in numbers</h2>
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
		description="Every publication counted in the year it appeared and stacked by type, from the year and type recorded on each work. Years after {buildYear} hold forthcoming work, drawn in outline."
		variant="stacked"
		height="450px"
		hasData={publicationsPerYearStackedData.length > 0 && publicationTypesForStack.length > 0}
		empty="No publication years recorded."
	>
		<StackedYearBars
			data={publicationsPerYearStackedData}
			keys={formattedPublicationTypes}
			colorMap={publicationTypeColors}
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
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No page counts recorded.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.languages}
		description="The share of the record written in each language. A work declaring two languages is counted once in each, so the bars are shares of the language tally rather than of the work count."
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
		{...sections.keywords}
		description="The keywords assigned to the publications, the sixty most frequent set at a size proportional to the number of works carrying each. Select a term to open the bibliography filtered to it."
	>
		{#if keywordTerms.length > 0}
			<div class="key-terms">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- tag filter URLs -->
				{#each keywordTerms as term (term.word)}
					<a
						href={resolve(`/publications?tag=${encodeURIComponent(term.word)}`)}
						rel="nofollow"
						style="font-size: {term.size}px;"
						title={countOf(term.count, 'publication')}
					>
						{term.word}
					</a>
				{/each}
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No keywords recorded.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.keywordMatrix}
		description="Each cell is a pair of keywords that appear together on the same publication; the darker the cell, the more publications carry both. Rows are ordered so related keywords sit next to each other, which gathers the thematic blocks along the diagonal. Singletons and one-off pairings are omitted."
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
				/>
			{/if}
		{/snippet}
		<NetworkMatrix
			nodes={keywordNetwork.nodes}
			edges={keywordNetwork.edges}
			maxNodes={keywordTopN}
			highlightQuery={keywordSearch}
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
				caption="Publications by tag and period of the record, with each tag's total and all publications in each period."
				rowHeading="Tag"
				totalLabel="All publications"
				rowHref={tagHref}
				cellHref={tagPeriodHref}
				itemSingular="publication"
				itemPlural="publications"
			/>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No tag is carried by five or more publications.</p>
			</div>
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
			<div class="key-terms">
				{#each fullTextTerms as term (term.word)}
					<span style="font-size: {term.size}px;" title={countOf(term.count, 'occurrence')}>
						{term.word}
					</span>
				{/each}
			</div>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>
					{#if corpusSummary.publicationCount === 0}
						No full-text analysis is available for this visualisation.
					{:else}
						No full-text analysis is available for {languageLabel(corpusLanguage)} publications.
					{/if}
				</p>
			</div>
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
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>
					{#if corpusSummary.publicationCount === 0}
						No full-text analysis is available for this visualisation.
					{:else}
						No phrase data is available for {languageLabel(bigramLanguage)} publications.
					{/if}
				</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.collaborators}
		description="Collaborators ranked by how many publications we share. The arcs on the left join people who have worked with each other. My own link to each of them is a given, so it is not drawn."
		variant="arc"
		height="{collabArcHeight}px"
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
					edgeKindOptions={collaborationEdgeOptions}
					searchLabel="Search collaborators"
					searchPlaceholder="Type a name…"
					entityLabel="collaborators"
					suggestions={collaborationSuggestions}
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
		description="Where the work appears: journals and report series in one ledger, book publishers in the other. Each venue carrying more than one work has a row, with a square per work; the venues carrying one are listed together beneath. Select a year or a venue to open the work."
	>
		{#if venueLedger.groups.length > 0}
			<VenueLedger ledger={venueLedger} />
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No venues recorded.</p>
			</div>
		{/if}
	</VizSection>

	<VizSection
		{...sections.projects}
		description="A row per research project, a column per year. The ink rule runs under the years of the period its project record gives, open-ended projects running to {buildYear}; each figure is the project's publications that year, inside the period or not. Select a project or a figure to open the publications it counts."
	>
		{#if projectTimelineData.length > 0}
			<ProjectYearMatrix
				data={projectTimelineData}
				caption="Publications by research project and year, with each project's recorded period, total, and the publications that appeared outside it."
				{buildYear}
				rowHref={projectHref}
				cellHref={projectYearHref}
				itemSingular="publication"
				itemPlural="publications"
			/>
		{:else}
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No project data recorded.</p>
			</div>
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
			<div class="viz-empty">
				<span class="dateline">No data</span>
				<p>No countries studied recorded.</p>
			</div>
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
			years={collaborationYears}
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
</div>

<style>
	/*
	 * Page container comes from viz-page.css; section chrome from VizSection;
	 * the chart plate from VizChartCard. What is local here is the masthead
	 * apparatus (standfirst beside the stat ledger) and the two typeset views
	 * that replaced chart libraries: the key-terms clouds and the language
	 * proportion ledger.
	 */

	/* Standfirst left, "the corpus, in numbers" right — the masthead asserts,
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

	/* Key-terms clouds. `.key-terms` (ink-signal.css) sets the flow and the
	   serif; the terms that link to a filtered index need the resting colour of
	   the rest of the cloud rather than the link ink. */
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
