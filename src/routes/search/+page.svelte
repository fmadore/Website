<script lang="ts">
	// The site-wide search. The index (`/search.json`, every record as plain
	// text) is downloaded here and nowhere else, on arrival; matching is in
	// `utils/siteSearch.ts`. The query and the section ride in the URL through
	// the action the index pages use, so a search can be shared and Back returns
	// to it.
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import SEO from '#lib/SEO.svelte';
	import PageHeader from '#lib/components/common/PageHeader.svelte';
	import SearchRuns from '#lib/components/search/SearchRuns.svelte';
	import { urlFilterSync, type UrlSyncableSystem } from '#lib/attachments/urlFilterSync.svelte.ts';
	import { createSectionBreadcrumbs } from '#lib/utils/jsonLdSchemas.ts';
	import { pageHref } from '#lib/utils/paths.ts';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import {
		createSearchIndex,
		type SearchDocument,
		type SearchIndex
	} from '#lib/utils/siteSearch.ts';
	import '#styles/components/entity-index.css';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const breadcrumbs = createSectionBreadcrumbs('Search', '/search');

	/** Rows printed per section while every section is shown. */
	const PER_SECTION = 5;

	let query = $state('');
	let inputEl: HTMLInputElement | undefined = $state();

	// ── The index ────────────────────────────────────────────────────────────
	let index = $state.raw<SearchIndex | null>(null);
	let failed = $state(false);

	async function loadIndex() {
		failed = false;
		try {
			const response = await fetch(resolve('/search.json'));
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const { entries } = (await response.json()) as SearchDocument;
			index = createSearchIndex(entries);
		} catch (error) {
			failed = true;
			if (import.meta.env.DEV) console.error('search index unavailable:', error);
		}
	}

	onMount(() => {
		void loadIndex();
		// The field is what the page is for: a reader who followed the search
		// link can type at once.
		inputEl?.focus({ preventScroll: true });
	});

	// ── The URL: `?q=` and `?section=` ───────────────────────────────────────
	const activeFilters = $state<{ section: string[] }>({ section: [] });
	const system: UrlSyncableSystem = {
		activeFilters,
		urlDimensions: [{ key: 'section', param: 'section' }],
		setFromUrl: (_key, values) => {
			activeFilters.section = values
				.filter((value) => data.sections.some((section) => section.key === value))
				.slice(0, 1);
		},
		setYearRange: () => {}
	};
	const search = {
		get value() {
			return query;
		},
		set value(next: string) {
			query = next;
		}
	};

	// ── Results ──────────────────────────────────────────────────────────────
	const term = $derived(query.trim());
	const hits = $derived(index && term ? index.search(term) : []);
	const groups = $derived(
		data.sections
			.map((section) => ({
				...section,
				hits: hits.filter((entry) => entry.section === section.key)
			}))
			.filter((group) => group.hits.length > 0)
	);
	/** The chosen section, while it has results: a new query may leave it empty. */
	const only = $derived(
		groups.find((group) => group.key === activeFilters.section[0])?.key ?? null
	);
	const shown = $derived(only ? groups.filter((group) => group.key === only) : groups);

	const status = $derived.by(() => {
		if (!term) return `${data.total} entries`;
		if (failed) return 'Search is unavailable';
		if (!index) return 'Loading…';
		return `${hits.length} ${hits.length === 1 ? 'result' : 'results'} in ${data.total} entries`;
	});

	function show(section: string | null) {
		activeFilters.section = section ? [section] : [];
		document.getElementById('search-results')?.scrollIntoView({ block: 'start' });
	}
</script>

<SEO
	title={pageTitle('Search')}
	description="Search every publication, talk, activity, research project, digital project, course, grant and award on the site."
	{breadcrumbs}
	pageType="WebPage"
	noindex
/>

<div
	class="search-page"
	{@attach urlFilterSync({ system, search, years: false })}
	data-search-ready={index ? 'true' : undefined}
>
	<PageHeader tier="index" title="Search" />

	<div class="search-bar" role="search">
		<div class="pub-search search-field">
			<span class="pub-search-icon" aria-hidden="true">⌕</span>
			<input
				type="search"
				class="pub-search-input search-input"
				placeholder="Title, name, country, topic…"
				aria-label="Search the site"
				autocomplete="off"
				spellcheck="false"
				bind:value={query}
				bind:this={inputEl}
			/>
		</div>
		<!-- Mounted from the start, so its changes are announced. -->
		<p class="dateline search-status" aria-live="polite">{status}</p>
	</div>

	{#if term && failed}
		<div class="search-empty">
			<p class="section-note">The search index could not be loaded.</p>
			<button type="button" class="mono-action" onclick={loadIndex}>Try again</button>
		</div>
	{:else if term && index && hits.length === 0}
		<div class="search-empty">
			<p class="section-note">
				No entries match &ldquo;{term}&rdquo;. Try fewer words or another spelling: accents and
				capitals do not matter, and quotation marks search for an exact phrase.
			</p>
		</div>
	{:else if groups.length > 0}
		<div class="chip-row search-sections" role="group" aria-label="Sections" id="search-results">
			<button
				type="button"
				class={['chip', { 'chip--selected': !only }]}
				aria-pressed={!only}
				onclick={() => show(null)}
			>
				All <span class="chip-count">{hits.length}</span>
			</button>
			{#each groups as group (group.key)}
				<button
					type="button"
					class={['chip', { 'chip--selected': only === group.key }]}
					aria-pressed={only === group.key}
					onclick={() => show(group.key)}
				>
					{group.label} <span class="chip-count">{group.hits.length}</span>
				</button>
			{/each}
		</div>

		{#each shown as group (group.key)}
			{const rows = $derived(only ? group.hits : group.hits.slice(0, PER_SECTION))}
			<section class="section" aria-labelledby="search-{group.key}">
				<div class="section-head">
					<h2 class="section-title" id="search-{group.key}">{group.label}</h2>
				</div>
				<ol class="ledger ledger--ruled ledger--works search-list">
					{#each rows as entry, i (`${entry.path}-${i}`)}
						{const hit = $derived(index!.show(entry, term))}
						<li class="ledger-row">
							<span class="ledger-key">{hit.entry.when}</span>
							<div class="ledger-content">
								<span class="dateline">{hit.entry.kind}</span>
								<h3 class="ledger-title" lang={hit.entry.lang}>
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pageHref() resolves the path -->
									<a href={pageHref(hit.entry.path)}><SearchRuns runs={hit.title} /></a>
								</h3>
								{#if hit.byline.length > 0}
									<p class="ledger-desc"><SearchRuns runs={hit.byline} /></p>
								{/if}
								{#if hit.snippet.length > 0}
									<p class="ledger-desc search-snippet"><SearchRuns runs={hit.snippet} /></p>
								{/if}
							</div>
						</li>
					{/each}
				</ol>
				{#if rows.length < group.hits.length}
					<button type="button" class="mono-action search-more" onclick={() => show(group.key)}>
						All {group.hits.length} in {group.label} <span aria-hidden="true">↓</span>
					</button>
				{/if}
			</section>
		{/each}
	{:else if !term}
		<section class="section" aria-labelledby="search-browse">
			<div class="section-head">
				<h2 class="section-title" id="search-browse">Browse by section</h2>
			</div>
			<ul class="ledger ledger--ruled search-list search-browse">
				{#each data.sections as section (section.key)}
					<li class="ledger-row">
						<span class="ledger-key">{section.count}</span>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pageHref() resolves the path -->
						<a class="ledger-title" href={pageHref(section.path)}>{section.label}</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<noscript>
		<p class="section-note">The search needs JavaScript. Each section above lists its records.</p>
	</noscript>
</div>

<style>
	.search-page {
		padding: var(--space-8) 0 var(--space-16);
	}

	.search-page > .section:last-of-type {
		padding-bottom: 0;
	}

	.search-bar {
		margin-top: var(--space-xl);
		display: grid;
		gap: var(--space-sm);
	}

	/* One field is the whole apparatus here, so it is set a step larger than the
	 * index pages' filter box, in sentence case: a reader checks what they typed. */
	.search-field {
		padding: var(--space-3) var(--space-4);
		border-color: var(--color-primary);
	}

	.search-field .pub-search-icon {
		font-size: var(--font-size-xl);
	}

	.search-field .search-input {
		font-size: var(--font-size-base);
		letter-spacing: normal;
		text-transform: none;
		min-height: var(--space-7);
	}

	.search-field .search-input::placeholder {
		text-transform: none;
	}

	.search-status {
		margin: 0;
	}

	.search-sections {
		margin-top: var(--space-lg);
		/* `show()` scrolls here: clear the sticky masthead. */
		scroll-margin-top: var(--space-24);
	}

	.search-page .section {
		margin-top: var(--space-xl);
	}

	.search-list {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.search-list a {
		color: inherit;
		text-decoration: none;
	}

	.search-list a:hover {
		color: var(--color-accent);
	}

	.search-list a:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	/* The line that matched, quoted from the record. */
	.search-snippet {
		font-style: italic;
		color: var(--color-text-light);
	}

	.search-more {
		margin-top: var(--space-md);
	}

	.search-empty {
		margin-top: var(--space-xl);
	}

	@media (--touch) {
		.search-browse a {
			display: inline-flex;
			align-items: center;
			min-height: var(--space-11);
		}
	}

	@media print {
		.search-bar,
		.search-sections,
		.search-more {
			display: none;
		}
	}
</style>
