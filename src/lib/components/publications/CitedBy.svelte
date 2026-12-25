<script lang="ts">
	import ExternalLink from '#lib/components/atoms/ExternalLink.svelte';
	import type { CitingWork } from '#lib/types/publication.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	// Prop to receive the array of citing works.
	let { citedBy = [] }: { citedBy?: CitingWork[] } = $props();

	// Sort the array by year descending (copy first — never mutate the prop) and
	// typeset the display fields. These titles come from other people's work, so
	// they arrive spelled every way a citation database spells them.
	const sortedCitedBy = $derived(
		[...(citedBy ?? [])]
			.sort((a, b) => b.year - a.year)
			.map((work) => ({
				...work,
				title: typesetQuotes(work.title),
				authorLine: typesetQuotes(work.authors.join(', ')),
				source: typesetQuotes(work.source)
			}))
	);
</script>

{#if sortedCitedBy && sortedCitedBy.length > 0}
	<section class="cited-by-section section">
		<div class="section-head">
			<h2 class="section-title">Cited by</h2>
			<span class="dateline cited-by-count">
				{sortedCitedBy.length}
				{sortedCitedBy.length === 1 ? 'work' : 'works'}
			</span>
		</div>

		<!-- Each citing work is a ledger record: mono year key left, serif
		     content right, hairline between. A bibliography, not a card grid. -->
		<div class="ledger ledger--ruled">
			{#each sortedCitedBy as citingWork (citingWork.title + citingWork.year)}
				<div class="ledger-row" style="--ledger-key-w: 5.5rem;">
					<div class="ledger-key">{citingWork.year}</div>
					<div class="ledger-content">
						<p class="ledger-title citation-title">
							{#if citingWork.url}
								<ExternalLink href={citingWork.url} class="citation-link" glyph>
									{citingWork.title}
								</ExternalLink>
							{:else}
								{citingWork.title}
							{/if}
						</p>
						<p class="citation-authors">
							{citingWork.authorLine}
						</p>
						{#if citingWork.source}
							<p class="citation-source">
								{citingWork.source}
							</p>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</section>
{/if}

<style>
	/* Section (3px top rule) supplied by the .section idiom;
	 * only the top-margin rhythm is local. */
	.cited-by-section {
		margin-top: var(--space-2xl);
	}

	/* Count stamp sits after the title as a faint mono dateline. */
	.cited-by-count {
		margin-left: auto;
	}

	/* Serif title inherits from .ledger-title, one step under its xl, as the
	 * sibling work below it is set: these are other people's titles. */
	.citation-title {
		margin: 0;
		font-size: var(--font-size-lg);
	}

	:global(.citation-link) {
		color: inherit;
		text-decoration: none;
		transition: color var(--duration-fast) var(--ease-out);
	}

	:global(.citation-link):hover {
		color: var(--color-accent);
		text-decoration: underline;
	}

	/* The arrow sits a step under the title it follows. */
	:global(.citation-link [aria-hidden]) {
		font-size: var(--font-size-sm);
		color: var(--color-text-muted);
	}

	@media (--reduced-motion) {
		:global(.citation-link) {
			transition: none;
		}
	}

	/* Author line — mono data voice, quiet ink. */
	.citation-authors {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		color: var(--color-text-light);
		margin: 0;
	}

	.citation-source {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		font-style: italic;
		color: var(--color-text-muted);
		margin: 0;
	}

	/* Enhanced focus states for accessibility */
	:global(.citation-link):focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}
</style>
