<script lang="ts">
	import ExternalLink from '#lib/components/atoms/ExternalLink.svelte';
	import SEO from '#lib/SEO.svelte';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import PageHeader from '#lib/components/common/PageHeader.svelte';
	import PageIntro from '#lib/components/common/PageIntro.svelte';
	import Breadcrumb from '#lib/components/molecules/Breadcrumb.svelte';
	import { resolve } from '$app/paths';
	import { basePrefix } from '#lib/utils/paths.ts';
	import JsonLd from '#lib/components/common/JsonLd.svelte';
	import { plateFallback } from '#lib/attachments/plateFallback.ts';
	import { buildSrcset, resolveImagePath } from '#lib/utils/imageVariants.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';
	import {
		buildBreadcrumbJsonLd,
		createSubsectionBreadcrumbs
	} from '#lib/utils/breadcrumbJsonLd.ts';

	let { data } = $props();

	/**
	 * The gallery was six equal tiles with ragged bottoms, a `01 02 03` stamp
	 * that encoded nothing but list position, and no rule heavier than a
	 * hairline anywhere on the page — the one route on the site the rule
	 * hierarchy never drew. It is a keyed, dated record list, so it is a ledger,
	 * and the cover posters the deck repo already mirrors are the plates it
	 * hangs: the same catalogue entry /digital-humanities sets.
	 *
	 * The rows come from the server load; only what depends on the address the
	 * page is rendered at is resolved here.
	 */
	const PLATE_SIZES = '(max-width: 768px) 96px, 176px';
	const decks = $derived(
		data.decks.map((deck) => {
			const posterSrc = resolveImagePath(deck.poster, basePrefix());
			return {
				...deck,
				href: resolve('/communications/[id]', { id: deck.id }),
				title: typesetQuotes(deck.title),
				venue: typesetQuotes(deck.venue),
				posterSrc,
				posterSrcset: posterSrc ? buildSrcset(posterSrc) : ''
			};
		})
	);

	// The corpus figure the page never stated. Both ends come off the records,
	// so the masthead cannot advertise a span the ledger does not hold.
	const deckYears = $derived(decks.map((deck) => deck.year).filter(Boolean));
	const deckSpan = $derived(
		deckYears.length > 0
			? `${deckYears[deckYears.length - 1]}–${deckYears[0]}`.replace(/^(\d{4})–\1$/, '$1')
			: ''
	);

	const breadcrumbItems = createSubsectionBreadcrumbs(
		basePrefix(),
		'Talks & Events',
		'/conference-activity',
		'Slides',
		'/conference-activity/slides'
	);
	const breadcrumbJsonLd = $derived(buildBreadcrumbJsonLd(breadcrumbItems));
</script>

<SEO
	title={pageTitle('Slides')}
	description="Slide decks from conference papers, lectures and workshops by Frédérick Madore."
	keywords="slides, presentations, slide decks, conference papers, lectures, reveal.js, Frédérick Madore"
/>

<JsonLd id="breadcrumb-json-ld-conf-activity-slides" json={breadcrumbJsonLd} />
<div class="py-8">
	<Breadcrumb items={breadcrumbItems} />

	<PageHeader
		tier="index"
		title="Slides"
		typeBadgeText="Decks"
		date={deckSpan ? `${decks.length} entries · ${deckSpan}` : `${decks.length} entries`}
	/>

	<PageIntro>Decks from my talks and conference papers.</PageIntro>

	{#if decks.length > 0}
		<div class="ledger ledger--ruled ledger--works deck-ledger">
			{#each decks as deck (deck.id)}
				<article class="ledger-row deck-entry">
					<span class="ledger-key deck-entry-key">
						<span>{deck.dayMonth}</span>
						{#if deck.year}<span class="ledger-status">{deck.year}</span>{/if}
					</span>

					{#if deck.posterSrc}
						<figure class="deck-entry-figure">
							<!-- Decorative: the title beside it names the deck. -->
							<img
								class="plate deck-entry-plate"
								src={deck.posterSrc}
								srcset={deck.posterSrcset}
								sizes={deck.posterSrcset ? PLATE_SIZES : undefined}
								alt=""
								width="176"
								height="99"
								loading="lazy"
								decoding="async"
								{@attach plateFallback}
							/>
						</figure>
					{/if}

					<div class="ledger-content deck-entry-record">
						<h2 class="ledger-title deck-entry-title" lang={deck.titleLang}>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pre-resolved route -->
							<a class="link-animated" href={deck.href} data-sveltekit-preload-code="tap">
								{deck.title}
							</a>
						</h2>
						{#if deck.venue}
							<p class="ledger-desc deck-entry-venue">{deck.venue}</p>
						{/if}
					</div>

					<span class="ledger-meta deck-entry-meta">
						<!-- The record's kind, in quiet mono: it is a fact about the talk,
						     not the current thing, so it never takes the accent. -->
						<span class="deck-entry-type">{deck.typeLabel}</span>
						{#if deck.slidesUrl}
							<ExternalLink
								class="ledger-action"
								href={deck.slidesUrl}
								aria-label="Open deck: {deck.title} (opens in new tab)"
								glyph
							>
								Open deck
							</ExternalLink>
						{/if}
					</span>
				</article>
			{/each}
		</div>
	{:else}
		<!-- Editorial empty state — prose on paper, not a dashed placeholder box.
		     The link takes the prose-link idiom from the `.prose` container rather
		     than a local copy of the same underline. -->
		<div class="prose deck-empty">
			<p class="deck-empty-title">No decks published yet.</p>
			<p class="deck-empty-text">
				Slide decks appear here as talks are presented. In the meantime, browse the
				<a href={resolve('/conference-activity')}>full Talks &amp; Events listing</a>.
			</p>
		</div>
	{/if}
</div>

<style>
	/* ===== THE DECK LEDGER =====
	 * The row, its hairline, its padding and its voices all come from the
	 * `.ledger-row` idiom. What is local is the plate beside the record — the
	 * shape the research and digital-humanities catalogues use for the same kind
	 * of thing — and where the two stamps stand: at the foot of the record until
	 * --lg, then in the meta column. As a third column on a tablet they left the
	 * titles four words to a line; stacked under the row on a phone they fell
	 * out of the record's column altogether. */
	.deck-ledger {
		margin-block: var(--space-xl);
	}

	.deck-entry {
		--deck-plate-w: 96px;
		grid-template-columns: var(--deck-plate-w) minmax(0, 1fr);
		grid-template-areas:
			'key key'
			'plate record'
			'plate meta';
		/* The last row takes what a plate taller than its record leaves over. */
		grid-template-rows: auto auto 1fr;
		gap: var(--space-2) var(--space-md);
	}

	.deck-entry-key {
		grid-area: key;
	}

	/* Above the plate the date is one line; the year goes under the day once the
	 * key hangs beside it. */
	@media (--sm-down) {
		.deck-entry-key {
			flex-direction: row;
			align-items: baseline;
			gap: var(--space-2);
		}
	}

	.deck-entry-record {
		grid-area: record;
	}

	/* The date and the actions keep the title's baseline; a plate has none. */
	.deck-entry-figure {
		grid-area: plate;
		align-self: start;
		margin: 0;
	}

	.deck-entry-plate {
		/* The deck site renders every cover at 1280×720. */
		aspect-ratio: 16 / 9;
		height: auto;
		object-fit: cover;
		object-position: center top;
	}

	/* `.ledger-title` carries the serif cast; these two replace what the global
	 * h1–h3 rule adds on top of it (a display tracking and a width axis that
	 * belong to Archivo, not to a serif record title). */
	.deck-entry-title {
		letter-spacing: var(--tracking-title);
		font-variation-settings: normal;
	}

	/* The venue is apparatus rather than a description, so it takes the serif
	 * italic the record's own head uses for the same line, and the width of its
	 * column rather than a reading measure, as in the talks index. */
	.deck-entry-venue {
		max-width: none;
		font-style: italic;
		font-size: var(--font-size-sm);
		color: var(--color-text-light);
	}

	.deck-entry-meta {
		grid-area: meta;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 var(--space-md);
		text-align: left;
	}

	.deck-entry-type {
		font-weight: var(--font-weight-medium);
		color: var(--color-text-muted);
	}

	@media (--sm) {
		.deck-entry {
			grid-template-columns: var(--ledger-key-w, 7rem) var(--deck-plate-w) minmax(0, 1fr);
			grid-template-areas:
				'key plate record'
				'key plate meta';
			grid-template-rows: auto 1fr;
		}
	}

	@media (--md) {
		.deck-entry {
			--deck-plate-w: 176px;
		}
	}

	@media (--lg) {
		.deck-entry {
			grid-template-columns:
				var(--ledger-key-w, 7rem) var(--deck-plate-w) minmax(0, 1fr)
				var(--ledger-meta-w, 9rem);
			grid-template-areas: 'key plate record meta';
			grid-template-rows: auto;
		}

		.deck-entry-meta {
			flex-direction: column;
			align-items: flex-end;
			gap: var(--space-2);
		}
	}

	/* Empty state — the display voice for the statement, serif for what to do
	 * instead. */
	.deck-empty {
		max-width: var(--measure-prose);
		margin-top: var(--space-2xl);
	}

	.deck-empty-title {
		font-family: var(--font-family-display);
		font-variation-settings: var(--font-variation-headline);
		font-size: var(--font-size-xl);
		font-weight: 700;
		letter-spacing: var(--tracking-display-sm);
		color: var(--color-text-emphasis);
		margin: 0 0 var(--space-2xs);
	}

	.deck-empty-text {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		line-height: var(--line-height-relaxed);
		color: var(--color-text-soft);
		margin: 0;
	}
</style>
