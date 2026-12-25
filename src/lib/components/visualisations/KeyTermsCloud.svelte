<!--
KeyTermsCloud — terms set at a size proportional to their frequency
(`scaleKeyTerms`), on the `.key-terms` idiom (ink-signal.css). With an `href`
each term is a link into the index filtered to it, in the cloud's resting ink
rather than the link ink.
-->
<script lang="ts">
	import type { ScaledKeyTerm } from '#lib/utils/keyTerms.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';
	import { countOf } from '#lib/utils/vizPage.ts';

	interface Props {
		terms: readonly ScaledKeyTerm[];
		/** What a term's count counts, for its tooltip: "publication". */
		itemSingular: string;
		href?: (term: string) => string;
	}

	let { terms, itemSingular, href }: Props = $props();
</script>

<div class="key-terms">
	{#each terms as { word, size, count } (word)}
		{#if href}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves the index path and appends its filter query -->
			<a
				href={href(word)}
				rel="nofollow"
				style="font-size: {size}px;"
				title={countOf(count, itemSingular)}
			>
				{typesetQuotes(word)}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{:else}
			<span style="font-size: {size}px;" title={countOf(count, itemSingular)}>
				{typesetQuotes(word)}
			</span>
		{/if}
	{/each}
</div>

<style>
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
</style>
