<!--
ChartToolbar - Reusable toolbar for the SVG chart plates.
Provides a pattern-fill toggle (accessibility), download as PNG, and optional
fullscreen. Each plate exports itself, through `downloadSvgAsImage`, from the
`onDownload` it passes.
-->
<script lang="ts">
	import Icon from '@iconify/svelte';

	let {
		onDownload,
		showDecal = $bindable(false),
		showDecalToggle = true,
		showFullscreen = false,
		fullscreenTarget
	}: {
		/** Rasterises the plate and downloads it. */
		onDownload: () => void;
		showDecal?: boolean;
		showDecalToggle?: boolean;
		showFullscreen?: boolean;
		fullscreenTarget?: HTMLElement;
	} = $props();

	let isFullscreen = $state(false);

	function toggleDecal() {
		showDecal = !showDecal;
	}

	async function toggleFullscreen() {
		if (!fullscreenTarget) return;

		try {
			if (isFullscreen) await document.exitFullscreen();
			else await fullscreenTarget.requestFullscreen();
		} catch {
			// Fullscreen not supported or denied
		}
	}

	$effect(() => {
		// The one place the state is set: the button, Escape and the browser's own
		// controls all arrive here. The page has several plates, and only the one
		// on screen is in fullscreen.
		function onFullscreenChange() {
			isFullscreen =
				fullscreenTarget !== undefined && document.fullscreenElement === fullscreenTarget;
		}

		document.addEventListener('fullscreenchange', onFullscreenChange);
		return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
	});
</script>

<div class="chart-toolbar" role="toolbar" aria-label="Chart actions">
	{#if showDecalToggle}
		<button
			class={['toolbar-btn', { active: showDecal }]}
			onclick={toggleDecal}
			title={showDecal ? 'Remove pattern fills' : 'Add pattern fills'}
			aria-label={showDecal ? 'Remove pattern fills' : 'Add pattern fills'}
			aria-pressed={showDecal}
		>
			<Icon icon="lucide:contrast" width="16" height="16" />
		</button>
	{/if}
	{#if showFullscreen && fullscreenTarget}
		<button
			class={['toolbar-btn', { active: isFullscreen }]}
			onclick={toggleFullscreen}
			title={isFullscreen ? 'Exit fullscreen' : 'View fullscreen'}
			aria-label={isFullscreen ? 'Exit fullscreen' : 'View fullscreen'}
		>
			<Icon icon={isFullscreen ? 'lucide:shrink' : 'lucide:expand'} width="16" height="16" />
		</button>
	{/if}
	<button
		class="toolbar-btn"
		onclick={onDownload}
		title="Download chart as PNG"
		aria-label="Download chart as PNG"
	>
		<Icon icon="lucide:download" width="16" height="16" />
	</button>
</div>

<style>
	/*
	 * Apparatus, not chrome: the toolbar is a small stamped control block sitting
	 * in the plate's corner. It used to sit at 0.6 opacity and fade in on hover,
	 * which is an app affordance — a printed page does not hide its apparatus —
	 * and left the icons under the contrast floor at rest. Full opacity, quiet
	 * ink, and hover is a border/colour change only.
	 */
	.chart-toolbar {
		position: absolute;
		top: max(var(--space-2), var(--plate-inset, 0px));
		right: max(var(--space-2), var(--plate-inset, 0px));
		z-index: 10;
		display: flex;
		gap: var(--space-1);
	}

	.toolbar-btn {
		/* WCAG 2.5.8 floor with room to spare; the glyph is 16px. */
		width: var(--space-8);
		height: var(--space-8);
		min-width: var(--space-6);
		min-height: var(--space-6);
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: var(--color-surface-elevated);
		border: var(--border-width-thin) solid var(--color-border);
		border-radius: 0;
		color: var(--color-text-soft);
		cursor: pointer;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);
	}

	/* The house move on a quiet control: the edge darkens, the ink comes up.
	   No pine — the accent marks the current thing, not the hovered one. */
	.toolbar-btn:hover:not(:disabled) {
		border-color: var(--color-border-dark);
		color: var(--color-text-emphasis);
	}

	.toolbar-btn:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	.toolbar-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	/* Engaged toggle — solid ink fill, exactly as a selected chip. */
	.toolbar-btn.active {
		background-color: var(--color-primary);
		color: var(--color-text-inverted);
		border-color: var(--color-primary);
	}

	.toolbar-btn.active:hover {
		background-color: var(--color-primary-dark);
		border-color: var(--color-primary-dark);
		color: var(--color-text-inverted);
	}

	/* Below --lg the toolbar leaves the drawing area for a right-aligned control
	 * row above it; the plate turns itself into a column to receive it (see
	 * VizChartCard). Nothing here knows how tall the plate is. */
	@media (--lg-down) {
		.chart-toolbar {
			position: static;
			align-self: flex-end;
			margin-bottom: var(--space-2);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.toolbar-btn {
			transition: none !important;
		}
	}

	/* The site's 44px touch floor, as on the index controls. */
	@media (--touch) {
		.toolbar-btn {
			width: var(--space-11);
			height: var(--space-11);
		}
	}

	@media print {
		.chart-toolbar {
			display: none;
		}
	}
</style>
