<script lang="ts">
	import SEO from '#lib/SEO.svelte';
	import { resolve } from '$app/paths';
	import { assetHref, basePrefix, pageHref } from '#lib/utils/paths.ts';
	import type { Communication } from '#lib/types/communication.ts';
	import RecordLayout, { type EyebrowToken } from '#lib/components/common/RecordLayout.svelte';
	import CommunicationRecordRail from '#lib/components/communications/CommunicationRecordRail.svelte';
	import SlideDeckEmbed from '#lib/components/communications/SlideDeckEmbed.svelte';
	import RelatedItemsList from '#lib/components/organisms/RelatedItemsList.svelte';
	import {
		createCommunicationSEODescription,
		createCommunicationSEOKeywords,
		recordPageTitle
	} from '#lib/utils/seoUtils.ts';
	import { recordEntityId } from '#lib/utils/jsonLdSchemas.ts';
	import { getCommunicationTypeBadge } from '#lib/utils/typeUtils.ts';
	import { formatByline } from '#lib/utils/byline.ts';
	import { typesetQuotes, typesetQuotesInHtml } from '#lib/utils/typesetQuotes.ts';
	import { titleLangAttr } from '#lib/utils/languageUtils.ts';
	import MetaTags from '#lib/components/communications/MetaTags.svelte';
	import { inView } from '#lib/attachments/inView.ts';
	import { plateFallback } from '#lib/attachments/plateFallback.ts';
	import { buildSrcset, imageDimensions, resolveImagePath } from '#lib/utils/imageVariants.ts';

	// Get communication from the page data
	let { data } = $props();
	const communication = $derived(data.communication as Communication);
	const jsonLdString = $derived(data.jsonLdString as string | undefined);

	// Generate optimized SEO content
	const seoDescription = $derived(createCommunicationSEODescription(communication));
	const seoKeywords = $derived(createCommunicationSEOKeywords(communication));

	const displayTitle = $derived(typesetQuotes(communication.title));
	// The talk's language, set on its title and abstract when it is a single
	// language other than the page's English (WCAG 3.1.2).
	const contentLang = $derived(titleLangAttr(communication.language));
	// The abstract can be in another language than the talk (`abstractLanguage`).
	const abstractLang = $derived(
		titleLangAttr(communication.abstractLanguage ?? communication.language)
	);

	// Define breadcrumb items (used for JSON-LD structured data)
	// The trail feeds the BreadcrumbList structured data, where the name is a
	// machine-read label rather than a line of chrome with a width to keep, so
	// it takes the record's whole title. Only the <title> element below stays
	// truncated: that one is rendered in a tab.
	const breadcrumbItems = $derived([
		{ label: 'Talks & Events', path: '/conference-activity' },
		{ label: displayTitle, path: `/communications/${communication.id}` }
	]);

	// The type badge prints in the breadcrumb, the masthead eyebrow and the rail
	// ledger — one label, computed once.
	const typeLabel = $derived(typesetQuotes(getCommunicationTypeBadge(communication.type ?? '')));

	// Eyebrow: type and dateline only. A "Slides" token was considered and
	// declined — a deck is an action, not a fact about the record, and it already
	// has two affordances (the rail's jump button and the Slides section itself).
	const eyebrow = $derived.by((): EyebrowToken[] => {
		const tokens: EyebrowToken[] = [];
		if (typeLabel) tokens.push({ label: typeLabel });
		if (communication.date) tokens.push({ label: communication.date });
		return tokens;
	});

	const byline = $derived(formatByline(communication.authors));

	// Internal research page for this talk's project, when the name matches one.
	const projectPath = $derived(data.projectPath);
	const projectUrl = $derived(projectPath ? pageHref(projectPath) : undefined);

	// Abstract → paragraphs. Rendered via {@html} because abstracts carry inline
	// markup, so they take the HTML-aware typesetter — `typesetQuotes` would curl
	// quotes inside any attribute.
	const abstractParagraphs = $derived(
		(communication.abstract ?? '')
			.split(/\n\s*\n|\n/)
			.map((p) => p.trim())
			.filter((p) => p.length > 0)
			.map(typesetQuotesInHtml)
	);

	const papers = $derived(communication.papers ?? []);
	const participants = $derived(communication.participants ?? []);
	const tags = $derived(communication.tags?.filter(Boolean) ?? []);

	// The poster, set as a plate at the reading column's width: the whole
	// column below --lg, about 580px beside the rail above it. The preview is
	// the sheet rendered 1600px wide; the PDF behind the link is the copy a
	// reader zooms into.
	const POSTER_SIZES = '(min-width: 1280px) 804px, (min-width: 1024px) 548px, 100vw';
	const poster = $derived(communication.poster);
	const posterSrc = $derived(resolveImagePath(poster?.image, basePrefix()));
	const posterSrcset = $derived(buildSrcset(posterSrc));
	const posterSize = $derived(imageDimensions(posterSrc));
	// The rail's venue plate is Fig. 1 whenever the record has one, and below
	// --lg it also comes first in reading order, so the poster numbers after it.
	const posterFigure = $derived(
		communication.heroImage?.src || communication.image ? 'Fig. 2.' : 'Fig. 1.'
	);
	const posterCaption = $derived.by(() => {
		const caption = typesetQuotes((poster?.caption ?? 'Poster as presented').trim());
		return `${posterFigure} ${caption}${/[.!?…]$/.test(caption) ? '' : '.'}`;
	});

	// Does this record have a document at all? A talk with no abstract, no
	// poster, no deck and no programme prints only its masthead and rail; the
	// reading column is withheld rather than opening an empty grid interval.
	// The clauses mirror the column's five sections — the venue map is not
	// among them any more, which is what makes those 11 talks a masthead and a
	// rail rather than a screen of map.
	const hasDocument = $derived(
		abstractParagraphs.length > 0 ||
			Boolean(poster) ||
			Boolean(communication.slidesUrl) ||
			papers.length > 0 ||
			participants.length > 0
	);

	// Related talks in the same project (excluding the current one).
	const relatedInProject = $derived(data.relatedInProject);

	// Lazy load MapVisualization only when the map scrolls near the viewport.
	// maplibre-gl (~267 KiB JS) plus ~2 MB of Carto tiles dominate LCP/TBT, and
	// the map sits at the very bottom of the page — well below the fold — so
	// eagerly importing it on mount tanked PageSpeed for no visible benefit.
	// The gate itself is `inView` (src/lib/attachments/inView.ts), the one
	// 400px observer every heavy plate on the site now hangs on.
	let MapVisualization:
		typeof import('#lib/components/visualisations/MapVisualization.svelte').default | null =
		$state(null);
	let mapRequested = false;
	let mapLoadError = $state(false);

	function loadMap() {
		if (mapRequested) return;
		mapRequested = true;
		import('#lib/components/visualisations/MapVisualization.svelte')
			.then((module) => {
				MapVisualization = module.default;
			})
			.catch((error) => {
				// The chunk can fail on a cold offline load or a stale service-worker
				// manifest. The venue is already printed in the rail, so the section
				// says so rather than holding "Loading map…" for ever.
				mapLoadError = true;
				if (import.meta.env.DEV) console.error('map chunk failed to load:', error);
			});
	}

	// Prepare marker data for the map (array with one item). Its picture is on
	// the page already.
	const singleMarkerData = $derived(
		communication.coordinates
			? [
					{
						id: communication.id,
						title: communication.title,
						coordinates: communication.coordinates,
						year: communication.year,
						activityType: communication.type
					}
				]
			: []
	);

	/** Programme order, printed as the hanging key of a paper's ledger row. */
	function runningOrder(index: number): string {
		return String(index + 1).padStart(2, '0');
	}

	/** "Name (Affiliation), Name (Affiliation)" — one serif line under a title. */
	function paperByline(authors: Array<{ name: string; affiliation?: string }>): string {
		return authors
			.map((a) => (a.affiliation ? `${a.name} (${a.affiliation})` : a.name))
			.map(typesetQuotes)
			.join(', ');
	}
</script>

<SEO
	title={recordPageTitle('talk', communication.title, communication.dateISO)}
	schemaName={communication.title}
	description={seoDescription}
	keywords={seoKeywords}
	ogImage={communication.image ? assetHref(communication.image) : undefined}
	mainEntity={recordEntityId(`/communications/${communication.id}`)}
/>

<MetaTags {communication} />

<!-- The document column, the tag block and the sibling-work block are grid
     children with their own gap, so each is passed only when it prints
     something: an empty block would read as a stray interval in the column. -->
{#snippet indexRail()}
	<!-- The venue, drawn. It sits in the rail, under the Location and Country
	     rows it illustrates, rather than as a section of the reading column: on
	     11 of the 79 talks that map was the whole column, a 498px plate of one
	     marker beside a rail already naming the place twice. At the rail's width
	     it is a plate among the apparatus, which is what it always was. -->
	{#if communication.coordinates}
		<div class="comm-location">
			<h2 class="rail-label">Location</h2>
			<div class="comm-map">
				{#if MapVisualization}
					<MapVisualization markersData={singleMarkerData} compact />
				{:else if mapLoadError}
					<div class="state-note" role="status">
						<span class="dateline">Map unavailable</span>
						<p>The map could not be loaded. The venue is named in the record.</p>
					</div>
				{:else}
					<div class="state-note" role="status" {@attach inView(loadMap)}>
						<span class="dateline">Loading map…</span>
					</div>
				{/if}
			</div>
		</div>
	{/if}

	{#if tags.length > 0}
		<div class="comm-tags">
			<h2 class="rail-label">Tags</h2>
			<div class="chip-row">
				{#each tags as tag (tag)}
					<!-- Label typeset; the href keeps the raw tag the filter matches. -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -- tag search URL -->
					<a
						class="chip"
						rel="nofollow"
						href={resolve(`/conference-activity?tag=${encodeURIComponent(tag)}`)}
					>
						{typesetQuotes(tag)}
					</a>
				{/each}
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		</div>
	{/if}
{/snippet}

{#snippet documentColumn()}
	<!-- Abstract -->
	{#if abstractParagraphs.length > 0}
		<section class="section comm-section" aria-labelledby="comm-abstract-head">
			<div class="section-head">
				<h2 id="comm-abstract-head" class="section-title">Abstract</h2>
			</div>
			<div class="comm-abstract" lang={abstractLang}>
				{#each abstractParagraphs as paragraph, index (index)}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- Safe: abstracts are trusted static data, and carry inline markup (<i> around transliterated terms). -->
					<p class={['comm-abstract-p', { 'drop-cap': index === 0 }]}>{@html paragraph}</p>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Poster — the sheet itself, as a plate. The plate opens the PDF, which is
	     the copy a reader zooms into; the rail carries the download. -->
	{#if poster && posterSrc}
		<section class="section comm-section" id="poster" aria-labelledby="comm-poster-head">
			<div class="section-head">
				<h2 id="comm-poster-head" class="section-title">Poster</h2>
			</div>
			<figure class="comm-poster">
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- static file, not a route -->
				<a href={assetHref(poster.pdf)} target="_blank" rel="noopener" class="comm-poster-link">
					<img
						class="plate"
						src={posterSrc}
						srcset={posterSrcset}
						sizes={posterSrcset ? POSTER_SIZES : undefined}
						width={posterSize?.width}
						height={posterSize?.height}
						alt={typesetQuotes(poster.alt)}
						loading="lazy"
						decoding="async"
						{@attach plateFallback}
					/><span class="sr-only">&nbsp;(PDF, opens in new tab)</span>
				</a>
				<figcaption class="plate-caption">{posterCaption}</figcaption>
			</figure>
		</section>
	{/if}

	<!-- Slides — embedded inline when an embeddable deck URL is set. -->
	{#if communication.slidesUrl}
		<section class="section comm-section" id="slides" aria-labelledby="comm-slides-head">
			<div class="section-head">
				<h2 id="comm-slides-head" class="section-title">Slides</h2>
			</div>
			<SlideDeckEmbed src={communication.slidesUrl} title={communication.title} />
		</section>
	{/if}

	<!-- Papers — a ledger keyed by programme order, not a grid of cards. -->
	{#if papers.length > 0}
		<section class="section comm-section" aria-labelledby="comm-papers-head">
			<div class="section-head">
				<h2 id="comm-papers-head" class="section-title">
					{communication.type === 'panel' ? 'Papers in this panel' : 'Papers'}
				</h2>
			</div>
			<div class="ledger ledger--ruled ledger--works comm-papers">
				{#each papers as paper, index (paper.title + index)}
					<div class="ledger-row">
						<span class="ledger-key">{runningOrder(index)}</span>
						<span class="ledger-content">
							<span class="ledger-title">{typesetQuotes(paper.title)}</span>
							{#if paper.authors && paper.authors.length > 0}
								<span class="comm-paper-byline">{paperByline(paper.authors)}</span>
							{/if}
							{#if paper.abstract}
								<span class="ledger-desc">{typesetQuotes(paper.abstract)}</span>
							{/if}
						</span>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Participants — role as the hanging key; an unroled name keys to the
	     generic role, since the column is a label and a dash names nothing. -->
	{#if participants.length > 0}
		<section class="section comm-section" aria-labelledby="comm-participants-head">
			<div class="section-head">
				<h2 id="comm-participants-head" class="section-title">Participants</h2>
			</div>
			<div class="ledger ledger--ruled ledger--works comm-participants">
				{#each participants as participant, index (participant.name + index)}
					<div class="ledger-row">
						<span class="ledger-key">
							{participant.role ? typesetQuotes(participant.role) : 'Participant'}
						</span>
						<span class="ledger-content">
							<span class="ledger-title">{typesetQuotes(participant.name)}</span>
							{#if participant.affiliation}
								<span class="comm-affiliation">{typesetQuotes(participant.affiliation)}</span>
							{/if}
						</span>
					</div>
				{/each}
			</div>
		</section>
	{/if}
{/snippet}

{#snippet relatedBlock()}
	<RelatedItemsList
		items={relatedInProject}
		title="More in this project"
		headingId="comm-related-head"
		baseItemUrl={pageHref('/communications/')}
		viewAllUrl={resolve('/conference-activity')}
		project={communication.project}
	/>
{/snippet}

<RecordLayout
	section={{ label: 'Talks & Events', href: resolve('/conference-activity') }}
	{eyebrow}
	title={displayTitle}
	titleLang={contentLang}
	{byline}
	{breadcrumbItems}
	jsonLdScriptId="communication-json-ld"
	{jsonLdString}
	main={hasDocument ? documentColumn : undefined}
	railSecondary={tags.length > 0 || communication.coordinates ? indexRail : undefined}
	related={relatedInProject.length > 0 ? relatedBlock : undefined}
>
	{#snippet railPrimary()}
		<CommunicationRecordRail
			{communication}
			{typeLabel}
			{projectUrl}
			hasSlides={Boolean(communication.slidesUrl)}
		/>
	{/snippet}
</RecordLayout>

<style>
	/* Consistent rhythm between the sections. */
	.comm-section {
		margin-top: var(--space-2xl);
	}

	/* ── Abstract ──────────────────────────────────────────────────────────── */
	.comm-abstract {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-lg);
		line-height: var(--line-height-relaxed);
		color: var(--color-text);
		max-width: var(--measure-prose);
	}

	.comm-abstract-p {
		margin: 0;
	}

	.comm-abstract-p + .comm-abstract-p {
		margin-top: var(--space-md);
	}

	/* ── Poster ────────────────────────────────────────────────────────────── */
	/* The plate keeps the sheet's own proportions: `.plate` crops to its box
	   (object-fit: cover), and a poster cropped is a poster misquoted. */
	.comm-poster {
		margin: 0;
	}

	.comm-poster .plate {
		height: auto;
		object-fit: contain;
	}

	.comm-poster-link {
		display: block;
	}

	/* ── Papers & participants ─────────────────────────────────────────────── */
	/* The programme number is a two-character key, so the ledger's 7rem default
	   would hang the titles a third of the column away from it. */
	.comm-papers {
		--ledger-key-w: 3rem;
	}

	/* Roles are words, not numbers ("Chair", "Discussant", "Convenor"). */
	.comm-participants {
		--ledger-key-w: 8rem;
	}

	/* A paper's byline and a participant's affiliation are both names and
	   institutions — the document voice, set quieter than the title above. */
	.comm-paper-byline,
	.comm-affiliation {
		font-family: var(--font-family-serif);
		font-style: italic;
		font-size: var(--font-size-base);
		line-height: var(--line-height-normal);
		color: var(--color-text-soft);
	}

	.comm-affiliation {
		font-size: var(--font-size-sm);
		color: var(--color-text-light);
	}

	/* ── Map plate ─────────────────────────────────────────────────────────── */
	/* A grid of one cell, which `--map-height` gives MapVisualization whole. A
	   flex main axis would leave the map at content height, and in a plain block
	   WebKit draws a child's 100% taller than the inside of a bordered box sized
	   by its ratio, which cut 3px off the map's foot.
	   The height comes from the ratio rather than a figure, because the plate
	   now takes the rail's 380px above --lg and the whole column below it, and
	   a fixed height would be wrong at one of the two. */
	.comm-map {
		--map-height: 100%;
		display: grid;
		grid-template: minmax(0, 1fr) / minmax(0, 1fr);
		aspect-ratio: 4 / 3;
		overflow: hidden;
		background: var(--color-background-muted);
		border: var(--border-width-thin) solid var(--color-border);
	}

	/* Pending and failed are the shared `.state-note` idiom; all this does is
	   fill the plate the map will occupy, so the note replaces the map rather
	   than banding across the top of it — the same two lines the visualisation
	   pages and `.map-state-note` use. */
	.comm-map :global(.state-note) {
		width: 100%;
		height: 100%;
	}

	/* A WebGL canvas prints as an empty frame, and the venue is already named
	   in the Record ledger, so the map stays on screen (the Paper Rule). */
	@media print {
		.comm-location {
			display: none;
		}
	}
</style>
