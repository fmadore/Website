<script lang="ts">
	// "Download BibTeX" on the publications index: the records the list shows,
	// in its order. Unfiltered it is a plain link to the prerendered
	// `/publications.bib`, so it works without JavaScript; filtered, the same
	// document is fetched and cut down to the selection.
	import { resolve } from '$app/paths';
	import { selectBibtexEntries } from '#lib/utils/bibtexSelection.ts';

	interface Props {
		/** The ids of the works listed, across every page of the list. */
		ids: string[];
		/** Whether the list is narrowed at all. */
		filtered: boolean;
	}

	let { ids, filtered }: Props = $props();

	const href = $derived(resolve('/publications.bib'));
	/** The selection whose download failed: another one has yet to be tried. */
	let failedIds = $state.raw<string[] | null>(null);
	const failed = $derived(filtered && failedIds === ids);

	async function downloadSelection(event: MouseEvent) {
		if (!filtered) return;
		event.preventDefault();
		const requested = ids;
		failedIds = null;
		try {
			const response = await fetch(href);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const selection = selectBibtexEntries(await response.text(), requested);
			const url = URL.createObjectURL(
				new Blob([selection], { type: 'application/x-bibtex;charset=utf-8' })
			);
			const link = document.createElement('a');
			link.href = url;
			link.download = 'madore-publications-selection.bib';
			link.click();
			// Revoked on a later task: the download has read the URL by then.
			setTimeout(() => URL.revokeObjectURL(url), 10_000);
		} catch (error) {
			failedIds = requested;
			if (import.meta.env.DEV) console.error('BibTeX export failed:', error);
		}
	}
</script>

{#if ids.length > 0}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
	<a {href} download="madore-publications.bib" class="facet-toggle" onclick={downloadSelection}>
		{failed ? 'Download failed, try again' : 'Download BibTeX'}
		{#if filtered && !failed}<span class="bibtex-count">{ids.length}</span>{/if}
		<span aria-hidden="true">↓</span>
	</a>
{/if}
<span class="sr-only" role="status">{failed ? 'The BibTeX download failed.' : ''}</span>

<style>
	a {
		text-decoration: none;
	}

	.bibtex-count {
		color: var(--color-text-muted);
	}
</style>
