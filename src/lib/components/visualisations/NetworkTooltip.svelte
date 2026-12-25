<!--
NetworkTooltip — the flat archival tooltip shared by the three network views
(force graph, arc diagram, adjacency matrix).

Content is passed as data rather than an HTML string: the old ECharts
formatters built markup by concatenation, which meant every corpus title went
through `innerHTML`. Here the title, the meta line and the item list are just
text nodes.

Callers provide the mark position; the shared action contains the measured box.
-->
<script lang="ts">
	import '#styles/components/network-viz.css';
	import { viewportTooltip } from '#lib/attachments/viewportTooltip.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	export interface TooltipContent {
		title: string;
		/** Secondary line under the title — counts, the pair, the weight. */
		meta?: string;
		/** Item titles behind the mark. */
		lines?: string[];
	}

	let {
		content,
		x,
		y
	}: {
		content: TooltipContent;
		/** Position within the plate area, in px. */
		x: number;
		y: number;
	} = $props();
</script>

<div class="viz-tooltip" role="tooltip" {@attach viewportTooltip(() => ({ x, y, maxWidth: 280 }))}>
	<strong>{typesetQuotes(content.title)}</strong>
	{#if content.meta}
		<em>{typesetQuotes(content.meta)}</em>
	{/if}
	{#if content.lines && content.lines.length > 0}
		<ul>
			<!-- By position: two records can share a title. -->
			{#each content.lines as line, index (index)}
				<li>{typesetQuotes(line)}</li>
			{/each}
		</ul>
	{/if}
</div>
