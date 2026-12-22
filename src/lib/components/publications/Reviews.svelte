<script lang="ts">
	import ExternalLink from '#lib/components/atoms/ExternalLink.svelte';
	import Icon from '@iconify/svelte';
	import type { ReviewWork } from '#lib/types/publication.ts';
	import { hasOwnReviewTitle } from '#lib/utils/reviewTitle.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	let { reviewedBy = [], bookTitle }: { reviewedBy?: ReviewWork[]; bookTitle: string } = $props();

	// Sort the array by year descending (copy first — never mutate the prop), then
	// typeset the four prose fields. The excerpt is a quotation lifted from a
	// review, so its inner marks are exactly what the typesetter exists for.
	const sortedReviews = $derived(
		[...(reviewedBy ?? [])]
			.sort((a, b) => b.year - a.year)
			.map((review) => ({
				...review,
				excerpt: typesetQuotes(review.excerpt),
				author: typesetQuotes(review.author),
				journal: typesetQuotes(review.journal),
				title: typesetQuotes(review.title),
				ownTitle: hasOwnReviewTitle(review.title, bookTitle)
			}))
	);
</script>

{#if sortedReviews.length > 0}
	<section class="reviews-section section">
		<div class="section-head">
			<h2 class="section-title">Reviews</h2>
			<span class="dateline reviews-count">{sortedReviews.length}</span>
		</div>

		<!-- Each review: a serif-italic pull-quote (the document voice) closed by
		     a mono attribution line — AUTHOR · VENUE · YEAR · DOI ↗ (the data
		     voice). No cards, no stripes. -->
		<div class="review-list">
			{#each sortedReviews as review (review.title + review.year + review.author)}
				<article class="review">
					{#if review.excerpt}
						<blockquote class="review-quote">{review.excerpt}</blockquote>
					{/if}

					<p class="review-attribution">
						{#if review.url}
							<ExternalLink href={review.url} class="review-link">
								{review.author}<span class="review-cite-arrow" aria-hidden="true"> &nbsp;↗ </span>
							</ExternalLink>
						{:else}
							<span>{review.author}</span>
						{/if}
						<span class="review-sep" aria-hidden="true">·</span>
						<span class="review-venue">{review.journal}</span>
						<span class="review-sep" aria-hidden="true">·</span>
						<span class="review-year">{review.year}</span>
						{#if review.doi}
							<span class="review-sep" aria-hidden="true">·</span>
							<ExternalLink href="https://doi.org/{review.doi}" class="review-doi" glyph>
								<Icon icon="academicons:doi" class="review-doi-icon" aria-hidden="true" />DOI
							</ExternalLink>
						{/if}
					</p>

					<!-- Only a heading of the review's own. Most are headed by the
					     citation of the book reviewed, which this page is about: five
					     reviews printed it five times. -->
					{#if review.ownTitle}
						<p class="review-ref">
							{#if review.url}
								<ExternalLink href={review.url} class="review-ref-link">
									{review.title}
								</ExternalLink>
							{:else}
								{review.title}
							{/if}
						</p>
					{/if}
				</article>
			{/each}
		</div>
	</section>
{/if}

<style>
	/* Section (3px top rule) supplied by the .section idiom. */
	.reviews-section {
		margin-top: var(--space-2xl);
	}

	/* Count stamp sits after the title as a faint mono dateline. */
	.reviews-count {
		margin-left: auto;
	}

	.review-list {
		display: flex;
		flex-direction: column;
	}

	/* Each review is separated from the previous by a hairline — a bibliography
	 * of quoted opinion, ruled like the ledger but quote-led. */
	.review {
		padding: var(--space-lg) 0;
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	.review:first-child {
		border-top: none;
		padding-top: var(--space-xs);
	}

	/*
	 * Review quote — editorial pull-quote in the document voice: italic serif,
	 * opened by a hanging pine quotation mark. No box, no stripe.
	 */
	.review-quote {
		position: relative;
		margin: 0 0 var(--space-md);
		padding-left: var(--space-lg);
		font-family: var(--font-family-serif);
		font-style: italic;
		font-size: var(--font-size-lg);
		line-height: var(--line-height-relaxed);
		color: var(--color-text-soft);
		max-width: var(--measure-prose);
	}

	/* The hanging quotation mark is a printer's mark, not a signal: it says
	 * "quoted matter", which is neither current nor active. Drawn in light ink
	 * so a page of three reviews does not spend three accents on punctuation. */
	.review-quote::before {
		content: '\201C';
		position: absolute;
		left: 0;
		top: -0.1em;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-3xl);
		line-height: 1;
		color: color-mix(in srgb, var(--color-primary) 35%, transparent);
	}

	/* Attribution — the data voice: mono caps, dot-separated, DOI stamped. */
	.review-attribution {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-1) var(--space-2);
		margin: 0;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-medium);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	.review-venue {
		color: var(--color-text-soft);
	}

	.review-year {
		color: var(--color-text-muted);
	}

	.review-sep {
		color: var(--color-text-muted);
	}

	.reviews-section :global(.review-link) {
		color: var(--color-text-emphasis);
		font-weight: var(--font-weight-semibold);
		text-decoration: none;
		transition: color var(--duration-fast) var(--ease-out);
	}

	.reviews-section :global(.review-link):hover {
		color: var(--color-accent);
	}

	.review-cite-arrow {
		color: var(--color-text-muted);
	}

	/* A review's DOI is somebody else's identifier — a supporting address, not
	 * this record's. Pine is reserved for the record's own DOI in the rail, so
	 * the ramp stays readable: one accented DOI per page means "this work".
	 * Here the mark and the emphasis ink carry it, as on the author link beside. */
	.reviews-section :global(.review-doi) {
		color: var(--color-text-emphasis);
		font-weight: var(--font-weight-semibold);
		text-decoration: none;
		transition: color var(--duration-fast) var(--ease-out);
	}

	.reviews-section :global(.review-doi):hover {
		color: var(--color-accent);
		text-decoration: underline;
	}

	.reviews-section :global(.review-doi) :global(.review-doi-icon) {
		width: 1.2em;
		height: 1.2em;
		vertical-align: -0.25em;
		margin-inline-end: var(--space-1);
	}

	/* The full review reference — quiet serif, the bibliographic record. */
	.review-ref {
		margin: var(--space-sm) 0 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-snug);
		color: var(--color-text-light);
		max-width: var(--measure-note);
	}

	.reviews-section :global(.review-ref-link) {
		color: inherit;
		text-decoration: none;
		transition: color var(--duration-fast) var(--ease-out);
	}

	.reviews-section :global(.review-ref-link):hover {
		color: var(--color-accent);
		text-decoration: underline;
	}

	/* Enhanced focus states for accessibility */
	.reviews-section :global(.review-link):focus-visible,
	.reviews-section :global(.review-doi):focus-visible,
	.reviews-section :global(.review-ref-link):focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	/* The author and DOI links are controls set beside the stamp's text, not
	 * links inside a line of prose, so a coarse pointer gets the 44px floor
	 * (the Touch Floor Rule): at rest they are 16px of mono caps. The title
	 * link below is the whole reference line, and takes it too. */
	@media (--touch) {
		.review-attribution {
			align-items: center;
		}

		.reviews-section :global(.review-link),
		.reviews-section :global(.review-doi) {
			display: inline-flex;
			align-items: center;
			min-height: 44px;
		}

		.reviews-section :global(.review-ref-link) {
			display: inline-block;
			min-height: 44px;
			padding-block: var(--space-2-5);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.reviews-section :global(.review-link),
		.reviews-section :global(.review-doi),
		.reviews-section :global(.review-ref-link) {
			transition: none;
		}
	}
</style>
