<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { prefersReducedMotion } from '#lib/utils/motion.ts';

	const SCROLL_THRESHOLD = 480;

	let visible = $state(false);

	function syncVisibility() {
		visible = window.scrollY > SCROLL_THRESHOLD;
	}

	$effect(() => {
		let ticking = false;
		let rafId: number | null = null;

		const onScroll = () => {
			if (ticking) return;
			ticking = true;
			rafId = requestAnimationFrame(() => {
				syncVisibility();
				ticking = false;
				rafId = null;
			});
		};

		syncVisibility();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => {
			window.removeEventListener('scroll', onScroll);
			if (rafId !== null) cancelAnimationFrame(rafId);
		};
	});

	afterNavigate(() => {
		syncVisibility();
	});

	function scrollToTop() {
		window.scrollTo({
			top: 0,
			behavior: prefersReducedMotion() ? 'auto' : 'smooth'
		});
		// Move focus to the top of the reading column without fighting the smooth
		// scroll, so keyboard users do not lose focus when the button unmounts at
		// the top of the page.
		document.getElementById('main')?.focus({ preventScroll: true });
	}
</script>

{#if visible}
	<button type="button" class="btn-bare back-to-top" aria-label="Back to top" onclick={scrollToTop}>
		<span class="back-to-top-glyph" aria-hidden="true">↑</span>
		<span class="back-to-top-label">Top</span>
	</button>
{/if}

<style>
	/* Back-to-top stamp — flat print register: square corners, opaque ground,
	 * mono data voice, colour-only hover. Positioned above page chrome and
	 * sticky rails, below modals and the PWA update prompt. */
	.back-to-top {
		position: fixed;
		right: var(--space-md);
		bottom: var(--space-md);
		z-index: var(--z-fixed);
		gap: var(--space-1-5);
		padding: var(--space-2) var(--space-3);
		min-height: var(--space-9);
		background-color: var(--color-surface-elevated);
		color: var(--color-text-emphasis);
		border: var(--border-width-thin) solid var(--color-border-dark);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		line-height: 1;
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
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

	.back-to-top-glyph {
		font-size: var(--font-size-xs);
		line-height: 1;
	}

	@media (--sm) {
		.back-to-top {
			right: var(--space-lg);
			bottom: var(--space-lg);
		}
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
		.back-to-top {
			display: none;
		}
	}
</style>
