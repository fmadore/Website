<!--
RelevantPublications — a project's publications, with a chip per type.

The chips are a facet over the project's whole set: each states how many of
that type the project has, and choosing one narrows the set before the panel
cuts it to its length (`projectDossier.ts`).
-->
<script lang="ts">
	import RelevantItemsList from '#lib/components/panels/RelevantItemsList.svelte';
	import { outputTypes, panelRows, type ProjectOutputRow } from '#lib/utils/projectDossier.ts';

	interface Props {
		projectName: string;
		/** Every publication of the project, newest first. */
		publications: readonly ProjectOutputRow[];
	}

	let { projectName, publications }: Props = $props();

	let selectedType = $state<string | null>(null);

	const types = $derived(outputTypes(publications));
	const rows = $derived(panelRows(publications, selectedType));

	function selectType(type: string) {
		selectedType = selectedType === type ? null : type;
	}
</script>

{#snippet typeChips()}
	<div class="chip-row">
		{#each types as { type, label, count } (type)}
			<button
				type="button"
				class={['chip', { 'chip--selected': selectedType === type }]}
				aria-pressed={selectedType === type}
				data-count={count}
				onclick={() => selectType(type)}
			>
				{label} <span class="chip-count">{count}</span>
			</button>
		{/each}
	</div>
{/snippet}

<RelevantItemsList
	title="Related publications"
	headingId="related-publications"
	items={rows}
	collectionLabel="publications"
	basePath="/publications"
	viewAllPath="/publications"
	{projectName}
	filters={types.length > 1 ? typeChips : undefined}
/>
