<!--
VizEmpty — what a visualisation section sets when it has nothing to draw: the
`.viz-empty` block (ink-signal.css), one line saying what is missing.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div class="viz-empty">
	<span class="dateline">No data</span>
	<p>{@render children()}</p>
</div>
