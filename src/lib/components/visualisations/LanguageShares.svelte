<!--
LanguageShares — how much of a record is in each language, as `.hbar`
proportion rows (viz-page.css). A two-value split is a proportion, not a
distribution: the ledger states it in one line per language where a doughnut
spent a whole plate on two arcs.
-->
<script lang="ts">
	import type { LanguageShare } from '#lib/utils/vizPage.ts';

	let { shares }: { shares: readonly LanguageShare[] } = $props();
</script>

<ul class="proportion-ledger">
	{#each shares as { language, count, pct } (language)}
		<li>
			<div class="proportion-row">
				<span class="proportion-key">{language}</span>
				<span class="hbar" style="--pct: {pct.toFixed(1)}%" aria-hidden="true"></span>
				<span class="proportion-meta">{count} · {Math.round(pct)}%</span>
			</div>
		</li>
	{/each}
</ul>
