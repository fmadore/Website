<script lang="ts">
	/**
	 * Reusable pagination — the data voice as a page ledger. Mono caps,
	 * square, hairline borders; current page a solid ink fill. Mirrors the
	 * "SHOWING m–n OF total · PREV 1 2 3 NEXT" idiom from the Ink + Signal
	 * mockups. Controlled component: the parent owns `page` and slices its
	 * own list; this only renders the control and emits `onchange`.
	 */
	let {
		page = 1,
		perPage = 10,
		total = 0,
		onchange,
		scrollTargetId
	}: {
		page?: number;
		perPage?: number;
		total?: number;
		onchange: (page: number) => void;
		/** Optional element id to scroll to the top of on page change. */
		scrollTargetId?: string;
	} = $props();

	const totalPages = $derived(Math.max(1, Math.ceil(total / perPage)));
	const from = $derived(total === 0 ? 0 : (page - 1) * perPage + 1);
	const to = $derived(Math.min(page * perPage, total));

	// Windowed page numbers: first, last, and a ±1 band around the current
	// page, with `null` marking an elision gap.
	const pages = $derived.by<(number | null)[]>(() => {
		const tp = totalPages;
		if (tp <= 7) return Array.from({ length: tp }, (_, i) => i + 1);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local dedup set, not reactive state
		const set = new Set<number>([1, tp, page, page - 1, page + 1]);
		if (page <= 3) [2, 3, 4].forEach((n) => set.add(n));
		if (page >= tp - 2) [tp - 1, tp - 2, tp - 3].forEach((n) => set.add(n));
		const sorted = [...set].filter((n) => n >= 1 && n <= tp).sort((a, b) => a - b);
		const out: (number | null)[] = [];
		let prev = 0;
		for (const n of sorted) {
			if (prev && n - prev > 1) out.push(null);
			out.push(n);
			prev = n;
		}
		return out;
	});

	function go(next: number) {
		const clamped = Math.min(Math.max(1, next), totalPages);
		if (clamped === page) return;
		onchange(clamped);
		if (scrollTargetId && typeof document !== 'undefined') {
			// No `behavior: 'smooth'`: a page of the list replaces another at once,
			// and a script's own scroll would ignore `prefers-reduced-motion`.
			document.getElementById(scrollTargetId)?.scrollIntoView({ block: 'start' });
		}
	}
</script>

{#if totalPages > 1}
	<nav class="pagination" aria-label="Pagination">
		<p class="pagination-status" role="status">
			Showing {from}–{to} of {total}
			{total === 1 ? 'entry' : 'entries'}
		</p>
		<div class="pagination-controls">
			<button
				type="button"
				class="page-btn page-btn--step"
				disabled={page <= 1}
				onclick={() => go(page - 1)}
			>
				<span aria-hidden="true">←</span> Previous
			</button>
			<div class="page-numbers">
				{#each pages as p, i (p === null ? `gap-${i}` : p)}
					{#if p === null}
						<span class="page-gap" aria-hidden="true">…</span>
					{:else}
						<button
							type="button"
							class={['page-btn', { 'page-btn--current': p === page }]}
							aria-current={p === page ? 'page' : undefined}
							aria-label="Page {p}"
							onclick={() => go(p)}
						>
							{p}
						</button>
					{/if}
				{/each}
			</div>
			<button
				type="button"
				class="page-btn page-btn--step page-btn--next"
				disabled={page >= totalPages}
				onclick={() => go(page + 1)}
			>
				Next <span aria-hidden="true">→</span>
			</button>
		</div>
	</nav>
{/if}

<style>
	.pagination {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-md);
		justify-content: space-between;
		align-items: center;
		margin-top: var(--space-xl);
		padding-top: var(--space-md);
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	/* Count readout — the data voice. */
	.pagination-status {
		margin: 0;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	.pagination-controls,
	.page-numbers {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.page-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		/* A flex container drops the space typed between the word and its arrow. */
		gap: var(--space-1-5);
		min-width: 2.25rem;
		padding: var(--space-2) var(--space-2-5);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-soft);
		background: transparent;
		border: var(--border-width-thin) solid var(--color-border-dark);
		border-radius: 0;
		cursor: pointer;
		transition:
			color var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);
	}

	.page-btn:hover:not(:disabled) {
		color: var(--color-accent);
		border-color: var(--color-accent);
	}

	/* Current page — solid ink fill, the way a selected chip reads, down to the
	 * token: `.chip--selected` inverts with --color-text-inverted, and the two
	 * quote the same idiom. */
	.page-btn--current {
		color: var(--color-text-inverted);
		background: var(--color-primary);
		border-color: var(--color-primary);
		cursor: default;
	}

	/* Written at the same specificity as `.page-btn:hover:not(:disabled)` and
	 * after it, so the current page keeps its inverted label under the pointer
	 * (the pine text of the generic hover read 2.8:1 on the ink fill). */
	.page-btn--current:hover:not(:disabled) {
		color: var(--color-text-inverted);
		background: var(--color-primary-dark);
		border-color: var(--color-primary-dark);
	}

	/* Next carries a full ink border to read as the forward affordance. */
	.page-btn--next:not(:disabled) {
		color: var(--color-text-emphasis);
		border-color: var(--color-primary);
	}

	/* Disabled step — the colour carries the dimming. --color-text-faint was
	 * never a real token, so this rule was invalid at computed-value time and
	 * fell back to inherit: disabled Prev/Next drew in full body ink. A plain
	 * token swap would not fix it either, since --color-text-light and
	 * --color-text-muted resolve to the same faint ink in daylight; the
	 * color-mix is what steps below the enabled --color-text-soft in both
	 * themes.
	 *
	 * The blanket `opacity: 0.6` that used to sit here is gone: multiplied
	 * against the mix it drove the label to ~1.6:1, past quiet and into
	 * illegible. The border is dimmed on its own instead, so the box still
	 * reads disabled while the label stays readable. */
	.page-btn:disabled {
		color: color-mix(in srgb, var(--color-text-light) 55%, transparent);
		border-color: color-mix(in srgb, var(--color-border-dark) 55%, transparent);
		cursor: not-allowed;
	}

	/* Elision mark — quieter than the buttons it sits between. */
	.page-gap {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		color: color-mix(in srgb, var(--color-text-light) 55%, transparent);
		padding: 0 var(--space-1);
	}

	/* On a phone the run does not fit one line, and left to wrap it dropped
	 * "Next" alone under "Previous". The numbers take a line of their own and
	 * the two steps stand at either end of the line below. */
	@media (--sm-down) {
		.pagination {
			flex-direction: column;
			align-items: stretch;
			gap: var(--space-sm);
		}

		.pagination-controls {
			flex-wrap: wrap;
			justify-content: space-between;
		}

		.page-numbers {
			order: -1;
			flex: 1 0 100%;
			flex-wrap: wrap;
		}
	}

	/* Touch targets — 34px with a pointer is precise enough; a coarse pointer
	 * gets the 44px guideline. Keyed to input method, not viewport width. */
	@media (--touch) {
		.page-btn {
			min-width: 44px;
			min-height: 44px;
			padding: var(--space-2) var(--space-3);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.page-btn {
			transition: none;
		}
	}

	/* Controls do not print (the Paper Rule): a page of results on paper is
	 * the page it is, and its buttons cannot be pressed. */
	@media print {
		.pagination {
			display: none;
		}
	}
</style>
