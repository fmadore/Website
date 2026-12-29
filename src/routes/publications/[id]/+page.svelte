<script lang="ts">
	import SEO from '#lib/SEO.svelte';
	import { resolve } from '$app/paths';
	import { assetHref, pageHref } from '#lib/utils/paths.ts';
	import type { Publication } from '#lib/types/index.ts';
	import type { PageData } from './$types';
	import MetaTags from '#lib/components/publications/MetaTags.svelte';
	import RecordLayout, { type EyebrowToken } from '#lib/components/common/RecordLayout.svelte';

	import CitedBy from '#lib/components/publications/CitedBy.svelte';
	import Reviews from '#lib/components/publications/Reviews.svelte';
	import PublicationActions from '#lib/components/publications/PublicationActions.svelte';
	import PublicationRecordRail from '#lib/components/publications/PublicationRecordRail.svelte';
	import PublicationIndexRail, {
		hasIndexApparatus
	} from '#lib/components/publications/PublicationIndexRail.svelte';
	import PublicationToc, { hasToc } from '#lib/components/publications/PublicationToc.svelte';
	import RelatedItemsList from '#lib/components/organisms/RelatedItemsList.svelte';
	import {
		createPublicationSEODescription,
		createPublicationSEOKeywords,
		recordPageTitle
	} from '#lib/utils/seoUtils.ts';
	import { recordEntityId } from '#lib/utils/jsonLdSchemas.ts';
	import { getPublicationTypeBadge } from '#lib/utils/publicationTypeLabels.ts';
	import { formatByline } from '#lib/utils/byline.ts';
	import { isEditedPublication } from '#lib/utils/citationFormatter.ts';
	import { typesetQuotes, typesetQuotesInHtml } from '#lib/utils/typesetQuotes.ts';
	import { titleLangAttr } from '#lib/utils/languageUtils.ts';
	import { citationDateline } from '#lib/utils/citationDateline.ts';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
	let publication = $derived(data.publication as Publication);
	let jsonLdString = $derived(data.jsonLdString);

	// Generate optimized SEO content
	const seoDescription = $derived(createPublicationSEODescription(publication));
	const seoKeywords = $derived(createPublicationSEOKeywords(publication));

	const displayTitle = $derived(typesetQuotes(publication.title));
	// The record's language, set on its title and abstract when it is a single
	// language other than the page's English (WCAG 3.1.2).
	const contentLang = $derived(titleLangAttr(publication.language));

	// Define breadcrumb items (used for JSON-LD structured data)
	// The trail feeds the BreadcrumbList structured data, where the name is a
	// machine-read label rather than a line of chrome with a width to keep, so
	// it takes the record's whole title. Only the <title> element below stays
	// truncated: that one is rendered in a tab.
	let breadcrumbItems = $derived([
		{ label: 'Publications', path: '/publications' },
		{ label: displayTitle, path: `/publications/${publication.id}` }
	]);

	// "Master's Thesis" carries an apostrophe, and this label prints in the
	// breadcrumb and the masthead eyebrow as well as in the rail ledger.
	const typeLabel = $derived(typesetQuotes(getPublicationTypeBadge(publication.type)));

	// Open-access marker, shown as the third eyebrow token. An authored fact on
	// the record (`openAccess`), never inferred from having a DOI or a URL —
	// most bare URLs point at a publisher's catalogue page, which is a paywall.
	const isOpenAccess = $derived(publication.openAccess === true);

	// The date is not an eyebrow token here: it prints in the citation
	// dateline under the title, in its place among the citable facts, and
	// printing it in both would set it twice within three lines.
	const eyebrow = $derived.by((): EyebrowToken[] => {
		const tokens: EyebrowToken[] = [{ label: typeLabel }];
		if (isOpenAccess) {
			tokens.push({ label: 'Open Access', icon: 'academicons:open-access' });
		}
		return tokens;
	});

	// Container, volume(issue), date, pages and DOI, under the title: the
	// citable facts above the fold even where the rail's Cite block is not.
	const dateline = $derived(citationDateline(publication));

	// Internal research page for this publication's project, resolved from the
	// research dataset so a new project links itself.
	const projectPath = $derived(data.projectPath);
	const projectUrl = $derived(projectPath ? pageHref(projectPath) : undefined);

	// Byline — "by A, B and C", with the preface credit as its trailing clause.
	const byline = $derived(formatByline(publication.authors));
	const displayPrefacedBy = $derived(typesetQuotes(publication.prefacedBy));
	const bylineSuffix = $derived(displayPrefacedBy ? `Preface by ${displayPrefacedBy}` : undefined);

	// Abstract → paragraphs. Rendered via {@html} because abstracts carry inline
	// markup, so they take the HTML-aware typesetter — `typesetQuotes` would curl
	// quotes inside any attribute.
	const abstractParagraphs = $derived(
		(publication.abstract ?? '')
			.split(/\n\s*\n|\n/)
			.map((p) => p.trim())
			.filter((p) => p.length > 0)
			.map(typesetQuotesInHtml)
	);

	const reviews = $derived(publication.reviewedBy ?? []);
	const citedBy = $derived(publication.citedBy ?? []);

	// Does this record have a document at all? Three of the publications carry
	// no abstract, no contents, no reviews and no citations, and the reading
	// column printed as an empty grid interval under the masthead. The four
	// clauses mirror what the column's four children each render on — the
	// contents test is `PublicationToc`'s own gate, imported rather than
	// restated, so the column and the section cannot disagree.
	const hasDocument = $derived(
		abstractParagraphs.length > 0 || hasToc(publication) || reviews.length > 0 || citedBy.length > 0
	);

	// Related publications in the same project (excluding the current one).
	const relatedInProject = $derived(data.relatedInProject);
</script>

<SEO
	title={recordPageTitle('publication', publication.title)}
	schemaName={publication.title}
	description={seoDescription}
	keywords={seoKeywords}
	ogImage={publication.image ? assetHref(publication.image) : undefined}
	mainEntity={recordEntityId(`/publications/${publication.id}`)}
/>

<MetaTags {publication} schemaType={data.schemaType} />

<!-- The document column, both rail blocks and the sibling-work block are grid
     children with their own gap, so each is passed only when it prints
     something: an empty block would read as a stray interval in the column. -->
{#snippet indexRail()}
	<PublicationIndexRail {publication} keyTerms={data.keyTerms} />
{/snippet}

{#snippet documentColumn()}
	<!-- Abstract -->
	{#if abstractParagraphs.length > 0}
		<section class="section pub-section" aria-labelledby="pub-abstract-head">
			<div class="section-head">
				<h2 id="pub-abstract-head" class="section-title">Abstract</h2>
			</div>
			<div class="pub-abstract" lang={contentLang}>
				{#each abstractParagraphs as paragraph, index (index)}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- Safe: abstracts are trusted static data, and carry inline markup (<i> around transliterated terms). -->
					<p class={['pub-abstract-p', { 'drop-cap': index === 0 }]}>{@html paragraph}</p>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Table of contents -->
	<PublicationToc {publication} />

	<!-- Reviews -->
	<Reviews reviewedBy={reviews} bookTitle={publication.title} />

	<!-- Cited by -->
	<CitedBy {citedBy} />
{/snippet}

{#snippet relatedBlock()}
	<RelatedItemsList
		items={relatedInProject}
		title="More in this project"
		headingId="pub-related-head"
		baseItemUrl={pageHref('/publications/')}
		viewAllUrl={resolve('/publications')}
		project={publication.project}
	/>
{/snippet}

<RecordLayout
	section={{ label: 'Publications', href: resolve('/publications') }}
	{eyebrow}
	title={displayTitle}
	titleLang={contentLang}
	{dateline}
	{byline}
	bylineLead={isEditedPublication(publication) ? 'edited by' : 'by'}
	{bylineSuffix}
	{breadcrumbItems}
	jsonLdScriptId="publication-json-ld"
	{jsonLdString}
	main={hasDocument ? documentColumn : undefined}
	railSecondary={hasIndexApparatus(publication, data.keyTerms) ? indexRail : undefined}
	related={relatedInProject.length > 0 ? relatedBlock : undefined}
>
	{#snippet actions()}
		<PublicationActions {publication} />
	{/snippet}

	{#snippet railPrimary()}
		<PublicationRecordRail {publication} {typeLabel} {projectUrl} />
	{/snippet}
</RecordLayout>

<style>
	/* Consistent rhythm between the numbered sections. */
	.pub-section {
		margin-top: var(--space-2xl);
	}

	/* ── Abstract ──────────────────────────────────────────────────────────── */
	.pub-abstract {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-lg);
		line-height: var(--line-height-relaxed);
		color: var(--color-text);
		max-width: var(--measure-prose);
	}

	.pub-abstract-p {
		margin: 0;
	}

	.pub-abstract-p + .pub-abstract-p {
		margin-top: var(--space-md);
	}
</style>
