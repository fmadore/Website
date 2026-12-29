<script lang="ts">
	import ExternalLink from '#lib/components/atoms/ExternalLink.svelte';
	import SEO from '#lib/SEO.svelte';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import '#styles/components/entity-index.css';
	import Breadcrumb from '#lib/components/molecules/Breadcrumb.svelte';
	import JsonLd from '#lib/components/common/JsonLd.svelte';
	import EntityFilterBar from '#lib/components/entity-index/EntityFilterBar.svelte';
	import EntityFacetGrid from '#lib/components/entity-index/EntityFacetGrid.svelte';
	import EntityEmptyState from '#lib/components/entity-index/EntityEmptyState.svelte';
	import YearStrip from '#lib/components/entity-index/YearStrip.svelte';
	import { snapshot } from '$app/navigation';
	import { urlFilterSync } from '#lib/attachments/urlFilterSync.svelte.ts';
	import { EntityFilterSystem } from '#lib/utils/entityFilterSystem.svelte.ts';
	import { summariseYears } from '#lib/utils/entityFilterCore.ts';
	import { byFrequencyThenAlpha, countOccurrences } from '#lib/utils/facetOrdering.ts';
	import { CITING_WORK_KIND_LABELS, type CitingWorkRow } from '#lib/utils/citationContexts.ts';
	import { resolve } from '$app/paths';
	import { basePrefix } from '#lib/utils/paths.ts';
	import { untrack } from 'svelte';
	import { usePagination } from '#lib/utils/pagination.svelte.ts';
	import Pagination from '#lib/components/molecules/Pagination.svelte';
	import {
		buildBreadcrumbJsonLd,
		createSubsectionBreadcrumbs
	} from '#lib/utils/breadcrumbJsonLd.ts';
	import type { CitationPassage } from '#lib/types/index.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	/**
	 * Citing works, browsed. Each row is one work that cites my publications,
	 * keyed by its year and language, holding the sentences in which it cites
	 * them, grouped by the publication cited, or by the publications where a
	 * sentence cites several. The quotation takes the document
	 * voice; where it sits (page, citation form, note) is apparatus and takes
	 * the data voice under it. The facets are the index pages' own: the kind of
	 * work in the type row, its language, the cited publication, the citing
	 * authors and the years. Works read without a
	 * quotable passage, and those not covered yet, are counted in the coverage
	 * table, so the page never implies that every citation was quoted.
	 *
	 * The page is prerendered and its data never changes after load, so the
	 * filter system is built once from the first value.
	 */
	const works: CitingWorkRow[] = untrack(() => data.works);
	const coverage = untrack(() => data.coverage);
	const models = untrack(() => data.models).join(' and ');

	/** A dimension that matches a work holding any of the active values. */
	const anyOf = (values: (work: CitingWorkRow) => string[]) => ({
		match: (work: CitingWorkRow, active: string[]) =>
			values(work).some((value) => active.includes(value)),
		countExtractor: values
	});
	const ranked = (lists: string[][]) => {
		const counts = countOccurrences(lists);
		return byFrequencyThenAlpha([...counts.keys()], counts);
	};

	const kindOf = (work: CitingWorkRow) => [work.kind];
	const languageOf = (work: CitingWorkRow) => [work.language];
	const citedOf = (work: CitingWorkRow) => [
		...new Set(work.groups.flatMap((group) => group.publications.map((pub) => pub.title)))
	];

	const filters = new EntityFilterSystem({
		items: works,
		searchFields: (work) => [
			work.title,
			work.source ?? '',
			String(work.year),
			typeLabels[work.kind] ?? '',
			...work.authors,
			...citedOf(work),
			...work.groups.flatMap((group) => group.passages.map((passage) => passage.text))
		],
		matchesYearRange: (work, range) => work.year >= range.min && work.year <= range.max,
		years: [...new Set(works.map((work) => work.year))].sort((a, b) => a - b),
		// The page's own keys. The cited publication was once filed under the
		// publications index's `projects` and shared as `?project=`, which
		// still selects it.
		dimensions: [
			{
				key: 'kinds',
				param: 'type',
				label: 'Type',
				placement: 'bar-primary',
				options: ranked(works.map(kindOf)),
				...anyOf(kindOf)
			},
			{
				key: 'languages',
				param: 'language',
				label: 'Language',
				placement: 'bar-secondary',
				options: ranked(works.map(languageOf)),
				...anyOf(languageOf)
			},
			{
				key: 'cited',
				param: 'cited',
				legacyParams: ['project'],
				label: 'Cited publication',
				placement: 'grid-list',
				// Coverage is ordered most quoted first; the facet keeps that order.
				options: coverage.filter((pub) => pub.quoted > 0).map((pub) => pub.title),
				...anyOf(citedOf)
			},
			{
				key: 'citingAuthors',
				param: 'author',
				label: 'Citing authors',
				placement: 'grid-list',
				limit: 8,
				options: ranked(works.map((work) => work.authors)),
				...anyOf((work) => work.authors)
			}
		]
	});
	const af = filters.activeFilters;

	let activeSort = $state<'date' | 'title'>('date');
	const sort = {
		get value(): string {
			return activeSort;
		},
		set value(next: string) {
			activeSort = next === 'title' ? 'title' : 'date';
		},
		options: ['date', 'title'],
		fallback: 'date'
	};
	let facetsOpen = $state(false);

	const searched = $derived(filters.filteredItems);
	const sorted = $derived(
		activeSort === 'title' ? [...searched].sort((a, b) => a.title.localeCompare(b.title)) : searched
	);
	/** A row shows the passages for the publications the facet selects, else all of them. */
	const visibleRows = $derived(
		sorted.map((work) => ({
			work,
			groups:
				af.cited.length > 0
					? work.groups.filter((group) =>
							group.publications.some((pub) => af.cited.includes(pub.title))
						)
					: work.groups
		}))
	);

	const matchCount = $derived(sorted.length);

	/* A row can carry seven passages, so a page holds fewer rows than the
	 * publications index's twelve. */
	const PER_PAGE = 8;
	const pagination = usePagination(() => visibleRows, PER_PAGE);
	snapshot({
		id: 'citations-index-page',
		capture: () => pagination.page,
		restore: (value: number) => (pagination.page = value)
	});

	const totalEntries = works.length;
	const totalPassages = works.reduce((sum, work) => sum + work.passageCount, 0);
	const { minYear, maxYear, bars: yearBars } = summariseYears(works.map((work) => work.year));
	const fromPrint = works.reduce(
		(sum, work) =>
			sum +
			work.groups.reduce(
				(n, group) => n + group.passages.filter((p) => p.checkedBy === 'reader').length,
				0
			),
		0
	);

	const typeLabels: Record<string, string> = CITING_WORK_KIND_LABELS;

	function passageNotes(passage: CitationPassage): string[] {
		return [
			passage.citedAs ?? '',
			passage.inNote ? 'in a note' : '',
			passage.checkedBy === 'reader' ? 'read from print' : ''
		].filter(Boolean);
	}

	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	const names = (list: { authors: string[]; year: number }[]) =>
		list.map((w) => `${w.authors.join(', ')} (${w.year})`).join('; ');

	const breadcrumbItems = createSubsectionBreadcrumbs(
		basePrefix(),
		'Publications',
		'/publications',
		'Citations in Context',
		'/publications/citations'
	);
	const breadcrumbJsonLd = $derived(buildBreadcrumbJsonLd(breadcrumbItems));
</script>

<SEO
	title={pageTitle('Citations in context')}
	description="How other scholars use Frédérick Madore's publications: the sentences in which citing works cite them, quoted with their pages. Experimental: the passages were located by a language model and checked word for word."
	keywords="citations, citation context, cited by, Islam, West Africa, Côte d'Ivoire, Burkina Faso, Frédérick Madore"
/>

<JsonLd id="breadcrumb-json-ld-publications-citations" json={breadcrumbJsonLd} />

<div
	class="entity-index"
	{@attach urlFilterSync({ system: filters, search: filters.search, sort })}
>
	<Breadcrumb items={breadcrumbItems} />

	<header class="index-hero index-masthead">
		<div class="index-hero-lede">
			<p class="eyebrow index-eyebrow">
				Experimental
				<span class="eyebrow-facts">
					· {totalEntries} entries · {plural(totalPassages, 'passage', 'passages')}
				</span>
			</p>
			<h1 class="index-title">Citations in context</h1>
			<p class="standfirst">
				How other scholars use my work, in their own words: the sentences in which citing works cite
				my publications, with the page they appear on.
			</p>
		</div>

		<YearStrip {filters} bars={yearBars} noun={['entry', 'entries']} />
	</header>

	<EntityFilterBar
		{filters}
		{typeLabels}
		typeChipLabels={typeLabels}
		ariaLabel="Filter citations"
		searchPlaceholder="Word, author, title, year…"
		searchAriaLabel="Filter citations"
		sortAriaLabel="Sort citations"
		{totalEntries}
		{minYear}
		{maxYear}
		empty={matchCount === 0}
		bind:facetsOpen
		bind:activeSort
	/>

	<EntityFacetGrid {filters} open={facetsOpen} {minYear} {maxYear} />

	<section class="rule-section citations-list" id="citations" aria-labelledby="citations-head">
		<h2 class="sr-only" id="citations-head">Citations</h2>

		{#if visibleRows.length > 0}
			<div class="ledger ledger--ruled citations-ledger">
				{#each pagination.items as { work, groups } (work.key)}
					<article class="ledger-row ledger-row--meta citation-entry">
						<span class="ledger-key">
							<span>{work.year}</span>
							<span class="ledger-status">
								<span aria-hidden="true">{work.lang}</span>
								<span class="sr-only">{work.language}</span>
							</span>
						</span>

						<div class="ledger-content">
							<h3 class="citation-work">
								<span class="citation-authors">{work.authors.join(', ')}</span>
								<cite class="citation-title">{work.title}</cite>
							</h3>
							{#if work.source}
								<p class="citation-source">{work.source}</p>
							{/if}

							<div class="citation-groups">
								{#each groups as group (group)}
									<div class="citation-group">
										<p class="citation-cites">
											{#each group.publications as pub, i (pub.id)}
												<span class="citation-cited">
													<span class={{ 'citation-cites-lead--first': i === 0 }}>
														{i === 0 ? 'Cites' : 'and'}
													</span>
													<a
														href={resolve('/publications/[id]', { id: pub.id })}
														data-sveltekit-preload-code="tap"
													>
														<cite>{pub.title}</cite>
													</a>
												</span>
											{/each}
										</p>
										<div class="citation-passages">
											{#each group.passages as passage, i (i)}
												{const notes = $derived(passageNotes(passage))}
												<figure class="citation-passage">
													<blockquote class="citation-quote" lang={work.lang}>
														<p>{passage.text}</p>
													</blockquote>
													{#if passage.page || notes.length > 0}
														<figcaption class="citation-apparatus">
															{#if passage.page}
																<span class="citation-page">p.&nbsp;{passage.page}</span>
															{/if}
															{#each notes as note, noteIndex (note + noteIndex)}
																{#if passage.page || noteIndex > 0}
																	<span class="citation-apparatus-sep" aria-hidden="true">·</span>
																{/if}
																<span>{note}</span>
															{/each}
														</figcaption>
													{/if}
												</figure>
											{/each}
										</div>
									</div>
								{/each}
							</div>
						</div>

						<span class="ledger-meta citation-meta">
							<span class="citation-kind">{typeLabels[work.kind]}</span>
							{#if work.url}
								<ExternalLink
									class="ledger-action"
									href={work.url}
									aria-label="Open work: {work.title} (opens in new tab)"
									glyph
								>
									Open work
								</ExternalLink>
							{/if}
						</span>
					</article>
				{/each}
			</div>

			<Pagination
				page={pagination.page}
				perPage={PER_PAGE}
				total={matchCount}
				onchange={(p) => (pagination.page = p)}
				scrollTargetId="citations"
			/>
		{:else}
			<EntityEmptyState {filters} {totalEntries} {minYear} {maxYear} />
		{/if}
	</section>

	<!-- The method note closes the page rather than opening it: the quotations
	     are what a reader came for, and the note sat 2.4 screens of prose and
	     apparatus ahead of the first one. The standfirst already says the page
	     is an experiment; this section says how it was made. -->
	<section class="section citations-about" aria-labelledby="citations-about-title">
		<div class="section-head">
			<h2 class="section-title" id="citations-about-title">About this experiment</h2>
		</div>
		<p>
			This page is an experiment, and a work in progress. It tests whether a language model can
			recover, from the full texts of the works that cite mine, the sentences in which they do so. A
			pilot covered one article; the page now covers every publication with a recorded citation, as
			far as I hold the full text of the works that cite it. The rest are not covered yet; the
			coverage table at the foot of the page says how many.
		</p>
		<p>
			{models}, {data.models.length === 1 ? 'a language model' : 'language models'} made by Anthropic,
			located the passages in the full text of the citing works, and a script then checked each one word
			for word against that text.
			{#if fromPrint > 0}
				{fromPrint === 1 ? 'One passage was' : `${fromPrint} passages were`} read from a printed copy
				instead, and {fromPrint === 1 ? 'is' : 'are'} marked as such.
			{/if}
			The check confirms that each quotation is exact, not that it is attached to the right publication,
			so errors remain possible. Note numbers are removed. The quotations remain the work of their authors,
			and each entry links to its source.
		</p>
	</section>

	<section class="section citations-coverage" aria-labelledby="coverage-title">
		<div class="section-head">
			<h2 class="section-title" id="coverage-title">Coverage</h2>
		</div>
		<p class="section-note">
			How far the works citing each publication have been read. A work is quoted when it cites the
			publication in its text; some list it in their bibliography only, and some are not covered
			yet.
		</p>
		<div class="ledger ledger--ruled ledger--tight coverage-ledger">
			{#each coverage as pub (pub.id)}
				<div class="ledger-row ledger-row--meta">
					<span class="ledger-key">{pub.year}</span>
					<div class="ledger-content">
						<p class="coverage-title">
							<a
								class="link-animated"
								href={resolve('/publications/[id]', { id: pub.id })}
								data-sveltekit-preload-code="tap"
							>
								<cite>{pub.title}</cite>
							</a>
						</p>
						{#if pub.bibliographyOnly.length > 0}
							<p class="coverage-note">Bibliography only: {names(pub.bibliographyOnly)}</p>
						{/if}
					</div>
					<span class="ledger-meta coverage-figures">
						<span>{pub.quoted} quoted</span>
						{#if pub.bibliographyOnly.length > 0}
							<span>{pub.bibliographyOnly.length} bibliography only</span>
						{/if}
						{#if pub.notCovered > 0}<span>{pub.notCovered} not covered yet</span>{/if}
					</span>
				</div>
			{/each}
		</div>
	</section>
</div>

<style>
	/* The method note: a closing ruled section of prose, at reading measure,
	 * between the list and the coverage table. */
	.citations-about {
		margin-top: var(--space-3xl);
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		line-height: var(--line-height-relaxed);
		color: var(--color-text-soft);
	}

	.citations-about p {
		max-width: var(--measure-prose);
		margin: 0 0 var(--space-sm);
	}

	.citations-ledger {
		--ledger-key-w: 5rem;
		--ledger-meta-w: 9rem;
	}

	/* The citing work: byline then title, in the document voice, one size under
	 * the quotations it introduces. */
	.citation-work {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-medium);
		line-height: var(--line-height-snug);
		letter-spacing: normal;
		font-variation-settings: normal;
		color: var(--color-text-emphasis);
	}

	.citation-authors::after {
		content: ', ';
	}

	.citation-title {
		font-style: italic;
	}

	.citation-source {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		font-style: italic;
		color: var(--color-text-light);
	}

	/* Cited title groups and their quotations: hairline-separated from the
	 * citing work above, stacked on narrow screens and paired side by side on
	 * large screens so the wide ledger body is put to work. */
	.citation-groups {
		margin-top: var(--space-md);
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	.citation-group {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-sm);
		padding: var(--space-md) 0;
	}

	.citation-group:last-child {
		padding-bottom: 0;
	}

	.citation-group + .citation-group {
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	/* Which of my publications the passages beside/below cite: italic serif
	 * titles, each a link to its record, opened by a mono kicker. */
	.citation-cites {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-normal);
		color: var(--color-text-light);
		min-width: 0;
	}

	/* A passage can cite several, whose titles run long and hold commas of
	 * their own: each starts a line. */
	.citation-cited {
		display: block;
	}

	.citation-cited + .citation-cited {
		margin-top: var(--space-1-5);
	}

	.citation-cites-lead--first {
		display: block;
		margin-bottom: var(--space-1);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	.citation-cites a {
		color: var(--color-text-emphasis);
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, var(--color-accent) 55%, transparent);
		text-decoration-thickness: var(--border-width-thin);
		text-underline-offset: 0.2em;
		transition:
			color var(--duration-fast) var(--ease-out),
			text-decoration-color var(--duration-fast) var(--ease-out),
			text-decoration-thickness var(--duration-fast) var(--ease-out);
	}

	.citation-cites a:hover,
	.citation-cites a:focus-visible {
		color: var(--color-accent);
		text-decoration-color: var(--color-accent);
		text-decoration-thickness: var(--border-width-medium);
	}

	.citation-cites a:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	.citation-cites cite {
		font-style: italic;
	}

	.citation-passages {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		min-width: 0;
	}

	.citation-passage {
		margin: 0;
		max-width: var(--measure-prose);
	}

	.citation-passage + .citation-passage {
		padding-top: var(--space-md);
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	/* Upright readable Newsreader: cancels the global italic blockquote so
	 * quoted sentences read cleanly against the italic work titles. */
	.citation-quote {
		margin: 0 0 var(--space-2);
		font-family: var(--font-family-serif);
		font-style: normal;
		font-size: var(--font-size-base);
		line-height: var(--line-height-relaxed);
		color: var(--color-text);
	}

	.citation-quote p {
		margin: 0;
	}

	.citation-apparatus {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-1) var(--space-2);
		margin: 0;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		letter-spacing: var(--tracking-figures);
		line-height: var(--line-height-snug);
		color: var(--color-text-light);
	}

	.citation-page {
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-emphasis);
	}

	.citation-apparatus-sep {
		color: var(--color-text-muted);
	}

	.citation-meta {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.citation-meta :global(.ledger-action) {
		font-size: var(--font-size-xs);
		letter-spacing: var(--tracking-caps);
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, var(--color-primary) 40%, transparent);
		text-decoration-thickness: var(--border-width-thin);
		text-underline-offset: 0.25em;
		transition:
			color var(--duration-fast) var(--ease-out),
			text-decoration-color var(--duration-fast) var(--ease-out),
			text-decoration-thickness var(--duration-fast) var(--ease-out);
	}

	.citation-meta :global(.ledger-action:hover),
	.citation-meta :global(.ledger-action:focus-visible) {
		color: var(--color-accent);
		text-decoration-color: var(--color-accent);
		text-decoration-thickness: var(--border-width-medium);
	}

	.citation-kind {
		font-weight: var(--font-weight-medium);
		color: var(--color-text-muted);
	}

	.citations-coverage {
		margin-top: var(--space-3xl);
		padding-bottom: 0;
	}

	.coverage-ledger {
		--ledger-key-w: 5rem;
		--ledger-meta-w: 11rem;
	}

	.coverage-title {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		line-height: var(--line-height-snug);
	}

	.coverage-title cite {
		font-style: italic;
	}

	.coverage-note {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		color: var(--color-text-light);
	}

	.coverage-figures {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	@media (--sm) {
		.citation-meta,
		.coverage-figures {
			align-items: flex-end;
			text-align: right;
		}
	}

	@media (--lg) {
		.citation-group {
			grid-template-columns: minmax(13rem, 0.42fr) minmax(0, 1fr);
			column-gap: var(--space-md);
			align-items: start;
		}

		.citation-passages {
			padding-inline-start: var(--space-md);
			border-inline-start: var(--rule-hairline) solid var(--color-hairline);
		}
	}

	@media (--xl) {
		.citation-group {
			column-gap: var(--space-lg);
		}

		.citation-passages {
			padding-inline-start: var(--space-lg);
		}
	}

	@media print {
		.citation-group,
		.citation-passage {
			break-inside: avoid;
		}

		.citation-meta :global(.ledger-action) {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.citation-cites a,
		.citation-meta :global(.ledger-action) {
			transition: none;
		}
	}
</style>
