<!--
RelevantGrants — the Funding section of a research project page: its grants,
itemised, from the page's server load. A grant is a dated record, so it is a
ledger row: period and status in the key column, the award in the content
column, its amount in the meta column.
-->
<script lang="ts">
	import type { ProjectGrantRow } from '#lib/utils/projectDossier.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	let { grants }: { grants: readonly ProjectGrantRow[] } = $props();

	// The records hold the range with a hyphen ('2025-2026'); DESIGN.md's
	// Punctuation Rule prints a year range with a closed-up en dash.
	function formatDateRange(range: string): string {
		return range.replace(/(\d{4})\s*-\s*/, '$1–');
	}
</script>

{#if grants.length > 0}
	<section class="section" aria-labelledby="project-funding">
		<div class="section-head">
			<h2 id="project-funding" class="section-title">Funding</h2>
		</div>
		<ul class="ledger ledger--ruled ledger--works grants">
			{#each grants as grant (grant.id)}
				<li class="ledger-row ledger-row--meta">
					<span class="ledger-key">
						<span>{formatDateRange(grant.dateRange)}</span>
						{#if grant.status}
							<span class="ledger-status">{grant.status}</span>
						{/if}
					</span>
					<span class="ledger-content">
						<span class="ledger-title">{typesetQuotes(grant.title)}</span>
						<span class="grant-line">
							{typesetQuotes(grant.funder)}{grant.coApplicants
								? `, with ${typesetQuotes(grant.coApplicants)}`
								: ''}
						</span>
						{#if grant.projectTitle}
							<span class="grant-line grant-project">{typesetQuotes(grant.projectTitle)}</span>
						{/if}
					</span>
					{#if grant.amount}
						<span class="ledger-meta">{grant.amount}</span>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	/* The key column of the publications and talks below it. */
	.grants {
		--ledger-key-w: 11.5rem;
		--ledger-meta-w: 6rem;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	/* One step under the ledger's reading size, like the related work below it. */
	.grant-line {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		line-height: var(--line-height-snug);
		color: var(--color-text-soft);
	}

	.grant-project {
		font-style: italic;
	}
</style>
