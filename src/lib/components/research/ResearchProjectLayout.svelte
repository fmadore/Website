<!--
ResearchProjectLayout — the shell for a research-project dossier.

A research project is a record like any other, so this is a *composition* over
`<RecordLayout>` rather than a second implementation of it. The shell supplies
the breadcrumb, the mono-eyebrow/Archivo masthead, the `minmax(0,1fr) 380px`
grid with its sticky rail and its single-column order choreography, and the
JSON-LD apparatus. What is left here is what only a research project has:

  - the masthead deck (a `.standfirst`, where a bibliographic record has a
    byline) passed through RecordLayout's `deck` snippet;
  - the narrative slot — prose authored as markup in each route page, cast here
    into ruled `<h2>` sections with a drop-capped opening paragraph;
  - the apparatus rail's values, which the server load derives from the
    project's real grant records, rendered by `<ResearchProjectAside>`;
  - the podcast player and the related-work panels that close the page.

Every rail row renders only when its value exists — projects with no
co-director, programme or grant simply drop those rows.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import SEO from '#lib/SEO.svelte';
	import ExternalLink from '#lib/components/atoms/ExternalLink.svelte';
	import RecordLayout, { type EyebrowToken } from '#lib/components/common/RecordLayout.svelte';
	import RelevantItemsList from '#lib/components/panels/RelevantItemsList.svelte';
	import RelevantPublications from '#lib/components/panels/RelevantPublications.svelte';
	import MediaPlayer from '#lib/components/media/MediaPlayer.svelte';
	import ResearchProjectAside from '#lib/components/research/ResearchProjectAside.svelte';
	import { recordEntityId } from '#lib/utils/jsonLdSchemas.ts';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import { resolve } from '$app/paths';
	import { assetHref } from '#lib/utils/paths.ts';
	import type { ResearchProjectPage } from '#lib/utils/projectDossier.ts';
	import { formatProjectPeriod } from '#lib/utils/projectPeriod.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	/**
	 * The route spreads its load's data straight in: the project record, and the
	 * rows of its grants, publications and talks, gathered on the server by
	 * `researchProjectPage`. The narrative snippet stays in the route page
	 * because it embeds components.
	 */
	interface Props extends ResearchProjectPage {
		/**
		 * Content snippet for the main body. Optional so that a dossier with no
		 * narrative and no podcast prints its masthead and rail rather than an
		 * empty reading column; every project on file supplies one.
		 */
		children?: Snippet;
	}

	let {
		project,
		directors,
		funder,
		grantAmount,
		grantStatus,
		grantCount,
		publications,
		talks,
		jsonLd,
		children
	}: Props = $props();

	const plateSrc = $derived(assetHref(`images/research/${project.imageSrc}`));

	// Breadcrumb trail — the shell prints an editorial back-link from `section`;
	// this array is what feeds the breadcrumb JSON-LD, unchanged.
	const breadcrumbItems = $derived([
		{ label: 'Research', path: '/research' },
		{ label: project.shortTitle, path: `/research/${project.id}` }
	]);

	/**
	 * Masthead eyebrow: the project period, formatted — so an open-ended record
	 * reads "Since 2026" here exactly as it does in the research index, instead
	 * of printing its raw `2026-` with the hyphen left dangling.
	 *
	 * The funder deliberately stays out of it and prints in the rail's Funder
	 * row. It is the one masthead fact whose value can run to a full sentence
	 * ("Social Sciences and Humanities Research Council of Canada (SSHRC)"), and
	 * an eyebrow token is `white-space: nowrap` so that a short one — a type
	 * label, a date — never breaks across two lines; a funder set there would
	 * simply overrun a 375px viewport.
	 */
	const eyebrow = $derived.by((): EyebrowToken[] => [
		{ label: formatProjectPeriod(project.years) }
	]);

	// Masthead prose. The narrative body arrives through the `children` snippet
	// as literal markup authored in each route, so it is typeset at its source
	// rather than here — there is no string to run through the typesetter.
	const displayTitle = $derived(typesetQuotes(project.title));
	const displaySubtitle = $derived(typesetQuotes(project.subtitle));

	// A panel prints only when it has something to list: a project whose outputs
	// are still in progress would otherwise read as a fault under a section rule
	// rather than as a project that hasn't published yet.
	const hasPublications = $derived(publications.length > 0);
	const hasTalks = $derived(talks.length > 0);

	/** Whether the reading column would print anything at all. */
	const hasDocument = $derived(Boolean(children) || Boolean(project.audioSrc));
</script>

<!-- Research pages were the one detail type shipping no `ogImage`, so a shared
     link fell back to the profile picture instead of the project plate. No
     `canonical`: SEO.svelte defaults it to the page's own address, which for
     this route is the same value. -->
<SEO
	title={pageTitle(project.cardTitle ?? project.shortTitle)}
	description={project.seoDescription}
	keywords={project.seoKeywords}
	ogImage={plateSrc}
	type="article"
	mainEntity={recordEntityId(`/research/${project.id}`)}
/>

{#snippet deck()}
	{#if displaySubtitle}
		<p class="standfirst project-subtitle">{displaySubtitle}</p>
	{/if}
{/snippet}

{#snippet railPrimary()}
	<ResearchProjectAside
		{plateSrc}
		plateAlt={project.imageAlt}
		plateCaption={project.figCaption}
		years={project.years}
		{directors}
		funderLabel={funder}
		programme={project.programme}
		{grantAmount}
		{grantStatus}
		{grantCount}
		regions={project.regions}
		sourceLanguages={project.sourceLanguages}
		ctas={project.ctas}
		showFunding={project.showFunding}
	/>
{/snippet}

{#snippet related()}
	{#if hasPublications}
		<RelevantPublications projectName={project.projectName} {publications} />
	{/if}
	{#if hasTalks}
		<div class={['related-comms', { 'related-comms--only': !hasPublications }]}>
			<RelevantItemsList
				title="Related talks & events"
				headingId="related-talks"
				items={talks}
				collectionLabel="talks & events"
				basePath="/communications"
				viewAllPath="/conference-activity"
				projectName={project.projectName}
			/>
		</div>
	{/if}
{/snippet}

{#snippet documentColumn()}
	<!-- Project narrative. Prose arrives through the slot; scoped styles
	     below turn its <h2> headings into ruled section heads and
	     drop-cap the opening paragraph. -->
	{#if children}
		<div class="project-prose">
			{@render children()}
		</div>
	{/if}

	{#if project.audioSrc}
		<section class="section">
			<div class="section-head">
				<h2 class="section-title">Podcast discussion (AI-generated)</h2>
			</div>
			<p class="section-note">
				<ExternalLink href="https://notebooklm.google/">Google NotebookLM</ExternalLink>
				generates spoken discussions from uploaded documents. This conversation was generated from the
				publications of this project; it is synthetic, not a recorded interview.
			</p>
			<MediaPlayer src={assetHref(project.audioSrc)} title="Google NotebookLM discussion" />
		</section>
	{/if}
{/snippet}

<RecordLayout
	section={{ label: 'Research', href: resolve('/research') }}
	{eyebrow}
	title={displayTitle}
	{deck}
	{breadcrumbItems}
	jsonLdScriptId="research-project-json-ld"
	jsonLdString={jsonLd}
	main={hasDocument ? documentColumn : undefined}
	{railPrimary}
	related={hasPublications || hasTalks ? related : undefined}
/>

<style>
	/* ==========================================================================
	 * MASTHEAD DECK — the standfirst under the title
	 *
	 * `.standfirst` (ink-signal.css) already sets the serif italic, the soft ink
	 * and `--measure-standfirst`; these two declarations bring it to the same
	 * size and offset as the byline a bibliographic record prints in this slot.
	 * ======================================================================== */
	.project-subtitle {
		margin-top: var(--space-md);
		font-size: var(--font-size-xl);
	}

	/* ==========================================================================
	 * PROSE — the narrative slot, cast in ruled sections
	 *
	 * Each project page authors its body as paragraphs, lists and <h2> heads.
	 * Here the first paragraph gets a drop cap, and every <h2> is drawn as a
	 * ruled section head: a 3px rule and an Archivo title.
	 *
	 * Links are deliberately unstyled here: the site-wide prose-link idiom in
	 * typography.css already gives any <a> inside a <p> or <li> ink text with a
	 * pine underline, and the local rule this block used to carry only overrode
	 * the text colour — making every citation in the narrative a solid pine
	 * link, which is ~15 accent marks on the longest page.
	 * ======================================================================== */
	.project-prose {
		color: var(--color-text);
		font-family: var(--font-family-serif);
	}

	/* Direct children only: `<RelevantGrants>` is authored inside this slot on
	   five of the six projects, and its rows are apparatus, not prose. */
	.project-prose > :global(p),
	.project-prose > :global(ul) > :global(li),
	.project-prose > :global(ol) > :global(li) {
		font-size: var(--font-size-prose);
		line-height: var(--line-height-relaxed);
		color: var(--color-text);
		max-width: var(--measure-prose);
	}

	.project-prose > :global(p) {
		margin: 0 0 var(--space-md);
	}

	/* Opening paragraph — larger ink and a three-line Newsreader drop cap in
	   ink. This restates `.drop-cap` (ink-signal.css, where the sizing is
	   derived) rather than using it: the prose arrives as a snippet authored
	   in the route page, so the layout has no element here to put a class on. */
	.project-prose :global(> p:first-child) {
		font-size: var(--font-size-prose-lead);
		color: var(--color-text-emphasis);
	}

	.project-prose :global(> p:first-child::first-letter) {
		float: left;
		font-family: var(--font-family-serif);
		font-weight: 600;
		font-size: 5.75em;
		line-height: 1;
		margin: 0 0.06em -0.1em 0;
		color: var(--color-text-emphasis);
	}

	@supports (initial-letter: 3) or (-webkit-initial-letter: 3) {
		.project-prose :global(> p:first-child::first-letter) {
			float: none;
			font-size: inherit;
			line-height: inherit;
			margin: 0 var(--space-2) 0 0;
			-webkit-initial-letter: 3;
			initial-letter: 3;
		}
	}

	.project-prose :global(strong) {
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-emphasis);
	}

	.project-prose :global(em) {
		font-style: italic;
	}

	/* <h2> → section head opened by a 3px section rule, for the headings the
	   route pages author bare. Funding brings its own `.section`. */
	.project-prose > :global(h2) {
		border-top: var(--rule-section) solid var(--color-primary);
		padding-top: var(--rule-gap);
		margin: var(--space-2xl) 0 var(--space-md);
		font-family: var(--font-family-display);
		font-variation-settings: var(--font-variation-headline);
		font-size: var(--font-size-2xl);
		font-weight: 750;
		letter-spacing: var(--tracking-display-sm);
		line-height: 1.05;
		color: var(--color-text-emphasis);
	}

	/* <h3> — quiet serif subhead inside a section. */
	.project-prose > :global(h3) {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-emphasis);
		margin: var(--space-lg) 0 var(--space-sm);
	}

	/* Lists keep the markers the reset strips, and give them room: the
	   "innovations" enumeration reads as a ledger of numbered items. */
	.project-prose > :global(ul),
	.project-prose > :global(ol) {
		margin: 0 0 var(--space-lg);
		padding-left: var(--space-lg);
		list-style: square;
	}

	.project-prose > :global(ol) {
		list-style: decimal;
	}

	.project-prose > :global(ul) > :global(li),
	.project-prose > :global(ol) > :global(li) {
		margin-bottom: var(--space-sm);
	}

	.project-prose > :global(ul) > :global(li::marker),
	.project-prose > :global(ol) > :global(li::marker) {
		color: var(--color-text-light);
		font-family: var(--font-family-mono);
	}

	/* ==========================================================================
	 * RELATED WORK — the closing block; each panel opens with its own section rule
	 * ======================================================================== */
	.related-comms {
		margin-top: var(--space-2xl);
	}

	/* Sole panel in the block: the record grid already supplies the gap. */
	.related-comms--only {
		margin-top: 0;
	}
</style>
