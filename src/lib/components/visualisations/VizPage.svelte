<!--
VizPage — the page the two visualisation routes share: metadata and
breadcrumb, masthead (standfirst beside the record's figures) and the contents
ledger, then the page's own sections.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { basePrefix } from '#lib/utils/paths.ts';
	import SEO from '#lib/SEO.svelte';
	import Breadcrumb from '#lib/components/molecules/Breadcrumb.svelte';
	import ContentsLedger from '#lib/components/common/ContentsLedger.svelte';
	import JsonLd from '#lib/components/common/JsonLd.svelte';
	import PageHeader from '#lib/components/common/PageHeader.svelte';
	import PageIntro from '#lib/components/common/PageIntro.svelte';
	import {
		buildBreadcrumbJsonLd,
		createSubsectionBreadcrumbs
	} from '#lib/utils/breadcrumbJsonLd.ts';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import type { VizSectionEntry } from '#lib/utils/vizPage.ts';
	import '#styles/components/viz-page.css';

	interface Props {
		title: string;
		description: string;
		keywords: string;
		/** The index the page counts, which is its parent in the breadcrumb. */
		index: { label: string; path: string };
		breadcrumbJsonLdId: string;
		/** The figures beside the standfirst; the first is the one in pine. */
		figures: { id: string; title: string; rows: { label: string; value: string | number }[] };
		sections: Record<string, VizSectionEntry>;
		intro: Snippet;
		children: Snippet;
	}

	let {
		title,
		description,
		keywords,
		index,
		breadcrumbJsonLdId,
		figures,
		sections,
		intro,
		children
	}: Props = $props();

	const breadcrumbs = $derived(
		createSubsectionBreadcrumbs(
			basePrefix(),
			index.label,
			index.path,
			'Visualisations',
			`${index.path}/visualisations`
		)
	);
</script>

<SEO title={pageTitle(title)} {description} {keywords} />

<JsonLd id={breadcrumbJsonLdId} json={buildBreadcrumbJsonLd(breadcrumbs)} />
<div class="viz-page-container">
	<Breadcrumb items={breadcrumbs} />
	<PageHeader {title} />

	<div class="viz-masthead">
		<PageIntro>{@render intro()}</PageIntro>

		<aside class="corpus-aside" aria-labelledby={figures.id}>
			<h2 class="rail-label" id={figures.id}>{figures.title}</h2>
			<div class="stat-ledger">
				{#each figures.rows as { label, value }, i (label)}
					<div class="stat-row">
						<span>{label}</span>
						<span class={['stat-value', { 'stat-value--accent': i === 0 }]}>{value}</span>
					</div>
				{/each}
			</div>
		</aside>
	</div>

	<ContentsLedger items={Object.values(sections)} />

	{@render children()}
</div>

<style>
	/* Standfirst left, "the corpus, in numbers" right: the masthead asserts,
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
</style>
