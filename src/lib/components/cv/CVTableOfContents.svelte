<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { prefersReducedMotion } from '#lib/utils/motion.ts';

	const PANEL_ID = 'cv-toc-panel';

	/**
	 * Static source of truth for all CV sections.
	 * Order matches the rendering order in +page.svelte. Each label repeats its
	 * section heading verbatim: a contents list that renames its targets makes
	 * the reader translate, and a shortened label ("Events") no longer matches
	 * the heading they land on ("Organisation of Academic Events").
	 */
	const TOC_SECTIONS = [
		{ id: 'cv-appointments', label: 'Professional Appointments' },
		{ id: 'cv-education', label: 'Education' },
		{ id: 'cv-publications', label: 'Publications' },
		{ id: 'cv-grants', label: 'Grants & Fellowships' },
		{ id: 'cv-awards', label: 'Awards & Honours' },
		{ id: 'cv-digital-humanities', label: 'Digital Humanities Projects' },
		{ id: 'cv-software', label: 'Software & Applications' },
		{ id: 'cv-invited-talks', label: 'Invited Talks' },
		{ id: 'cv-conferences', label: 'Conference Participation' },
		{ id: 'cv-events', label: 'Organisation of Academic Events' },
		{ id: 'cv-teaching', label: 'Teaching Experience' },
		{ id: 'cv-research-experience', label: 'Research Experience' },
		{ id: 'cv-service', label: 'Service to Profession' },
		{ id: 'cv-consulting', label: 'Consulting and Legal Expertise' },
		{ id: 'cv-media', label: 'Media Appearances' },
		{ id: 'cv-languages', label: 'Languages' },
		{ id: 'cv-affiliations', label: 'Professional Affiliations' },
		{ id: 'cv-computer-skills', label: 'Computer Skills' }
	] as const;

	/** Sections currently present in the DOM */
	const visibleIds = new SvelteSet<string>();
	/**
	 * Ledger rows counted per section. Data is the only ornament this system
	 * allows, and a contents list that says how many records each section holds
	 * is apparatus rather than chrome — a peer scanning for "how much teaching?"
	 * gets the answer before jumping. Counted off the rendered DOM rather than
	 * imported from the datasets: the ToC then reports what the page actually
	 * shipped, and the eighteen data modules stay out of this chunk.
	 */
	const entryCounts = new SvelteMap<string, number>();
	/** Currently active (in-viewport) section id */
	let activeId = $state<string>('');
	/** Panel open state */
	let isOpen = $state(false);
	/** Container used to detect focus leaving the disclosure */
	let tocEl = $state<HTMLDivElement | null>(null);
	/** The control the panel hangs off — Escape hands focus back to it. */
	let triggerEl = $state<HTMLButtonElement | null>(null);

	const visibleSections = $derived(TOC_SECTIONS.filter((s) => visibleIds.has(s.id)));

	onMount(() => {
		const cvContent = document.getElementById('cv-content');
		if (!cvContent) return;

		// --- Scan DOM for section elements and update visibleIds ---
		function scanSections() {
			for (const s of TOC_SECTIONS) {
				const el = document.getElementById(s.id);
				if (!el) continue;
				visibleIds.add(s.id);
				const count = el.querySelectorAll('.cv-entry').length;
				if (entryCounts.get(s.id) !== count) entryCounts.set(s.id, count);
			}
		}
		scanSections();

		// --- IntersectionObserver: scroll-spy ---
		let debounceTimer: ReturnType<typeof setTimeout>;
		const sectionObserver = new IntersectionObserver(
			(entries) => {
				clearTimeout(debounceTimer);
				debounceTimer = setTimeout(() => {
					for (const entry of entries) {
						if (entry.isIntersecting) {
							activeId = entry.target.id;
						}
					}
				}, 50);
			},
			{
				rootMargin: '-80px 0px -60% 0px'
			}
		);

		for (const s of TOC_SECTIONS) {
			const el = document.getElementById(s.id);
			if (el) sectionObserver.observe(el);
		}

		return () => {
			clearTimeout(debounceTimer);
			sectionObserver.disconnect();
		};
	});

	function scrollTo(id: string) {
		const el = document.getElementById(id);
		if (!el) return;
		el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
		// Closing the panel removes the button that was pressed, and focus with
		// it. The section's heading takes it, so Tab carries on from there.
		const heading = el.querySelector<HTMLElement>('h2, h3') ?? el;
		if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
		heading.focus({ preventScroll: true });
		isOpen = false;
	}

	function handleKeydown(event: KeyboardEvent) {
		// Escape closes the panel and hands focus back to the Contents control
		// (WCAG 2.4.3). Guarded on `isOpen` so Escape elsewhere on the sheet
		// does not pull focus to a closed control.
		if (event.key === 'Escape' && isOpen) {
			event.preventDefault();
			isOpen = false;
			triggerEl?.focus();
		}
	}

	function handleClickOutside(event: MouseEvent) {
		const target = event.target as HTMLElement | null;
		if (isOpen && target && !target.closest('.cv-toc')) {
			isOpen = false;
		}
	}

	function handleFocusOut(event: FocusEvent) {
		const next = event.relatedTarget as Node | null;
		if (isOpen && next && tocEl && !tocEl.contains(next)) {
			isOpen = false;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} onclick={handleClickOutside} />

<div class="cv-toc" bind:this={tocEl} onfocusout={handleFocusOut}>
	<button
		bind:this={triggerEl}
		class={['btn btn-secondary cv-toc-trigger', { open: isOpen }]}
		onclick={(e: MouseEvent) => {
			e.stopPropagation();
			isOpen = !isOpen;
		}}
		aria-expanded={isOpen}
		aria-controls={isOpen ? PANEL_ID : undefined}
		type="button"
	>
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="18"
			height="18"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<line x1="3" y1="6" x2="21" y2="6" />
			<line x1="3" y1="12" x2="15" y2="12" />
			<line x1="3" y1="18" x2="9" y2="18" />
		</svg>
		<span>Contents</span>
		<span class="cv-toc-caret" aria-hidden="true">▾</span>
	</button>

	{#if isOpen}
		<nav id={PANEL_ID} class="cv-toc-panel" aria-label="CV table of contents">
			<p class="cv-toc-title">Contents</p>
			<ul class="cv-toc-list">
				{#each visibleSections as section (section.id)}
					<li>
						<button
							type="button"
							class={['cv-toc-link', { active: activeId === section.id }]}
							onclick={() => scrollTo(section.id)}
							aria-current={activeId === section.id ? 'true' : undefined}
						>
							<span class="cv-toc-label">{section.label}</span>
							{#if entryCounts.get(section.id)}
								{const count = $derived(entryCounts.get(section.id) ?? 0)}
								<!-- The figure is the visible mark; speech gets the noun it counts,
								     so the button announces "Publications 42 entries" rather than
								     "Publications 42". The space lives inside the expression: as a
								     literal before `{count === 1 …}` Svelte trimmed it at compile
								     time and the accessible name read "Publications 42entries". -->
								<span class="cv-toc-count">
									{count}<span class="sr-only">{count === 1 ? ' entry' : ' entries'}</span>
								</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		</nav>
	{/if}
</div>

<style>
	/* ===================== CONTAINER =====================
	 * In-flow disclosure control sitting in the CV letterhead utility row
	 * alongside Timeline and Download PDF, so nothing ever floats over dates,
	 * running text or the footer at any viewport width. */
	.cv-toc {
		position: relative;
		display: inline-flex;
	}

	/* ===================== TRIGGER =====================
	 * Inherits the site's flat `.btn.btn-secondary` register (including the
	 * 44px touch floor). Inverts to solid ink while open to mark active state. */
	.cv-toc-trigger.open {
		background: var(--color-primary);
		color: var(--color-text-inverted);
		border-color: var(--color-primary);
	}

	.cv-toc-trigger.open:hover {
		background: var(--color-primary-dark);
		color: var(--color-text-inverted);
		border-color: var(--color-primary-dark);
	}

	.cv-toc-caret {
		display: inline-block;
		margin-inline-start: var(--space-2);
		font-size: var(--font-size-xs);
		line-height: 1;
	}

	.cv-toc-trigger.open .cv-toc-caret {
		transform: rotate(var(--rotate-180));
	}

	/* ===================== PANEL =====================
	 * Flat paper popover — solid surface, square corners, hairline border, no
	 * glass or shadow. Opens downward from the Contents button and stays
	 * within the viewport on the narrowest phones. */
	.cv-toc-panel {
		position: absolute;
		top: calc(100% + var(--space-2));
		left: 0;
		z-index: var(--z-dropdown);
		width: min(22rem, calc(100vw - var(--space-8)));
		max-height: min(37rem, calc(100vh - var(--space-32) - var(--space-16)));
		max-height: min(37rem, calc(100dvh - var(--space-32) - var(--space-16)));
		overflow-y: auto;
		padding: var(--space-3);
		background: var(--color-surface-elevated);
		border: var(--border-width-thin) solid var(--color-border-dark);
	}

	:global(html.dark) .cv-toc-panel {
		background: var(--color-surface-alt);
		border-color: var(--color-border-dark);
	}

	/* Panel title — DATA voice: mono, uppercase, letterspaced, over a hairline. */
	.cv-toc-title {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-bold);
		text-transform: uppercase;
		letter-spacing: var(--tracking-eyebrow);
		color: var(--color-text-muted);
		margin: 0 0 var(--space-2);
		padding: 0 var(--space-1) var(--space-2);
		border-bottom: var(--rule-hairline) solid var(--color-hairline);
	}

	/* ===================== LIST & LINKS ===================== */
	.cv-toc-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-px);
	}

	/* TOC entry — DATA voice: readable 12–13px mono caps, with the section's
	 * own row count set as a tabular figure on the right. A square accent tick
	 * marks the active section; no rounded pill, no tinted fill. */
	.cv-toc-link {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-2);
		width: 100%;
		text-align: left;
		background: none;
		border: none;
		padding: var(--space-1) var(--space-2);
		min-height: var(--space-7);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		line-height: var(--line-height-snug);
		color: var(--color-text-light);
		cursor: pointer;
		transition: color var(--duration-fast) var(--ease-out);
		position: relative;
	}

	/* Active-section tick — a solid accent bar, drawn instantly (print register). */
	.cv-toc-link::before {
		content: '';
		position: absolute;
		left: 0;
		top: var(--space-1);
		bottom: var(--space-1);
		width: var(--border-width-medium);
		background: var(--color-accent);
		opacity: 0;
	}

	.cv-toc-link:hover {
		color: var(--color-text-emphasis);
	}

	.cv-toc-link.active {
		color: var(--color-accent);
		font-weight: var(--font-weight-semibold);
	}

	.cv-toc-link.active::before {
		opacity: 1;
	}

	.cv-toc-link:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	/* The section's own row count — tabular so the column aligns down the list. */
	.cv-toc-count {
		font-variant-numeric: tabular-nums;
		font-weight: var(--font-weight-normal);
		color: var(--color-text-muted);
	}

	.cv-toc-link.active .cv-toc-count {
		color: inherit;
	}

	/* Coarse pointers get the 44px standing minimum. */
	@media (--touch) {
		.cv-toc-link {
			min-height: var(--space-11);
			align-items: center;
		}
	}

	/* ===================== PRINT & A11Y ===================== */
	@media print {
		.cv-toc {
			display: none !important;
		}
	}

	@media (--reduced-motion) {
		.cv-toc-link {
			transition: none;
		}
	}
</style>
