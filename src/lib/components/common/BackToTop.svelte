<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { prefersReducedMotion } from '#lib/utils/motion.ts';

	const SCROLL_THRESHOLD = 480;
	// Clearance from `.container`'s outer right edge (16px) + worst-case stamp
	// width (88px) + right viewport breathing room (16px). Floating activates
	// only once the reading rail has reached its 1280px cap and a wide margin
	// stands clear beside it (~1520px+); narrower layouts keep an in-flow
	// return control at the end of `<main>` before the footer so nothing ever
	// floats over text.
	const MIN_OUTER_MARGIN = 120;
	const XL_RAIL_FLOOR = 1279;

	let scrolledPastThreshold = $state(false);
	let canFloat = $state(false);

	function syncVisibility() {
		scrolledPastThreshold = window.scrollY > SCROLL_THRESHOLD;
	}

	function syncLayout() {
		const container = document.querySelector<HTMLElement>('#main > .container');
		if (!container) {
			canFloat = false;
			return;
		}
		const rect = container.getBoundingClientRect();
		const rightMargin = document.documentElement.clientWidth - rect.right;
		canFloat = rect.width >= XL_RAIL_FLOOR && rightMargin >= MIN_OUTER_MARGIN;
	}

	$effect(() => {
		let scrollTicking = false;
		let scrollRafId: number | null = null;

		const onScroll = () => {
			if (scrollTicking) return;
			scrollTicking = true;
			scrollRafId = requestAnimationFrame(() => {
				syncVisibility();
				scrollTicking = false;
				scrollRafId = null;
			});
		};

		const onResize = () => {
			syncLayout();
			syncVisibility();
		};

		syncLayout();
		syncVisibility();
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onResize, { passive: true });
		return () => {
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onResize);
			if (scrollRafId !== null) cancelAnimationFrame(scrollRafId);
		};
	});

	afterNavigate(() => {
		syncLayout();
		syncVisibility();
	});

	function scrollToTop() {
		window.scrollTo({
			top: 0,
			behavior: prefersReducedMotion() ? 'auto' : 'smooth'
		});
		// Move focus to the top of the reading column without fighting the smooth
		// scroll, so keyboard users do not lose focus when the floating button
		// unmounts at the top of the page or remain at the end of `<main>`.
		document.getElementById('main')?.focus({ preventScroll: true });
	}
</script>

{#if canFloat}
	{#if scrolledPastThreshold}
		<button
			type="button"
			class="btn-bare back-to-top back-to-top--floating"
			aria-label="Back to top"
			onclick={scrollToTop}
		>
			<span class="back-to-top-glyph" aria-hidden="true">↑</span>
			<span class="back-to-top-label">Top</span>
		</button>
	{/if}
{:else}
	<div class="back-to-top-bar">
		<button type="button" class="btn-bare back-to-top back-to-top--inline" onclick={scrollToTop}>
			<span class="back-to-top-glyph" aria-hidden="true">↑</span>
			<span class="back-to-top-label">Back to top</span>
		</button>
	</div>
{/if}

<style>
	/* In-flow closing bar — rendered at the end of `<main>`, directly above the
	 * footer's masthead rule, on every viewport without a wide outer margin.
	 * Hairline separation keeps it in the print register without obscuring text. */
	.back-to-top-bar {
		display: flex;
		justify-content: flex-end;
		padding: var(--space-md) 0 var(--space-lg);
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	/* Back-to-top stamp — flat print register: square corners, opaque ground,
	 * mono data voice, colour-only hover. */
	.back-to-top {
		gap: var(--space-1-5);
		padding: var(--space-2) var(--space-3);
		min-height: var(--space-9);
		background-color: var(--color-surface-elevated);
		color: var(--color-text-emphasis);
		border: var(--border-width-thin) solid var(--color-border-dark);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-semibold);
		line-height: 1;
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		white-space: nowrap;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);
	}

	.back-to-top:hover {
		background-color: var(--color-primary);
		color: var(--color-text-inverted);
		border-color: var(--color-primary);
	}

	/* Floating margin stamp — active only when a wide margin exists outside the
	 * 1280px `.container` rail, so it never overlaps reading-column content or
	 * the footer's rail. */
	@media (--xl) {
		.back-to-top--floating {
			position: fixed;
			left: calc(50% + var(--container-xl) / 2 + var(--space-md));
			bottom: var(--space-lg);
			z-index: var(--z-fixed);
		}
	}

	.back-to-top-glyph {
		font-size: var(--font-size-xs);
		line-height: 1;
	}

	@media (--touch) {
		.back-to-top {
			min-width: var(--space-11);
			min-height: var(--space-11);
		}
	}

	@media (--high-contrast) {
		.back-to-top {
			border-width: var(--border-width-medium);
		}
	}

	@media (--reduced-motion) {
		.back-to-top {
			transition: none;
		}
	}

	@media print {
		.back-to-top-bar,
		.back-to-top {
			display: none;
		}
	}
</style>
