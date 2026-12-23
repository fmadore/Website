<!--
CountCell — one non-zero figure of a count table, on a tile shaded by its size
(`.count-fill`, count-table.css). With an `href` the tile is a link to the
records it counts, and `label` says which they are.
-->
<script lang="ts">
	import { cellInk } from '#lib/utils/vizPage.ts';

	interface Props {
		count: number;
		/** The table's largest count, which takes the darkest ink. */
		max: number;
		href?: string;
		label?: string;
		/** Forthcoming work: drawn in outline, not in ink. */
		forthcoming?: boolean;
	}

	let { count, max, href, label, forthcoming = false }: Props = $props();
</script>

{#if href}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves the index path and appends its filter query -->
	<a
		class={['count-fill', { 'count-fill--forthcoming': forthcoming }]}
		style="--ink: {cellInk(count, max)}%"
		rel="nofollow"
		{href}
		aria-label={label}
	>
		{count}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<span
		class={['count-fill', { 'count-fill--forthcoming': forthcoming }]}
		style="--ink: {cellInk(count, max)}%"
	>
		{count}
	</span>
{/if}
