<script lang="ts">
	// A line of search result with the matching words marked. The mark is an ink
	// underline, not a highlighter fill: weight and rule, as everywhere else.
	import type { TextRun } from '#lib/utils/siteSearch.ts';

	let { runs }: { runs: TextRun[] } = $props();
</script>

{#each runs as run, i (i)}{#if run.hit}<mark>{run.text}</mark>{:else}{run.text}{/if}{/each}

<style>
	mark {
		background: none;
		color: var(--color-text-emphasis);
		text-decoration: underline;
		text-decoration-color: var(--color-accent);
		text-decoration-thickness: var(--border-width-medium);
		text-underline-offset: 0.15em;
	}
</style>
