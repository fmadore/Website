<script lang="ts">
	import Button from '#lib/components/atoms/Button.svelte';

	let {
		volume,
		isMuted,
		onvolumechange,
		onmutetoggle
	}: {
		volume: number;
		isMuted: boolean;
		onvolumechange: (volume: number) => void;
		onmutetoggle: () => void;
	} = $props();

	const uid = $props.id();
	const sliderId = `volume-${uid}`;
	const volumePercentage = $derived((isMuted ? 0 : volume) * 100);
</script>

<div class="volume-controls">
	<Button bare onclick={onmutetoggle} ariaLabel={isMuted ? 'Unmute' : 'Mute'} class="control-btn">
		{#snippet icon()}
			{#if isMuted || volume === 0}
				<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
					<path
						d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"
					/>
				</svg>
			{:else if volume < 0.5}
				<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
					<path
						d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"
					/>
				</svg>
			{:else}
				<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
					<path
						d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
					/>
				</svg>
			{/if}
		{/snippet}
	</Button>

	<input
		id={sliderId}
		name={sliderId}
		type="range"
		min="0"
		max="1"
		step="0.1"
		value={isMuted ? 0 : volume}
		oninput={(e) => onvolumechange(parseFloat(e.currentTarget.value))}
		class="volume-slider"
		style:--volume="{volumePercentage}%"
		aria-label="Volume"
		aria-valuetext="{Math.round((isMuted ? 0 : volume) * 100)}%"
	/>
</div>

<style>
	.volume-controls {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	/* The level, as ink on the same 4px rule the position runs on: a data
	 * proportion, which is the one gradient the system allows. */
	.volume-slider {
		width: var(--space-20);
		height: var(--space-6);
		margin: 0;
		appearance: none;
		cursor: pointer;
		background: linear-gradient(
				to right,
				var(--color-primary) var(--volume),
				color-mix(in srgb, var(--color-text) 25%, transparent) var(--volume)
			)
			center / 100% 4px no-repeat;
	}

	.volume-slider:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	.volume-slider::-webkit-slider-thumb {
		appearance: none;
		width: var(--space-2);
		height: var(--space-4);
		background: var(--color-primary);
		border: none;
		border-radius: 0;
	}

	.volume-slider::-moz-range-thumb {
		width: var(--space-2);
		height: var(--space-4);
		background: var(--color-primary);
		border: none;
		border-radius: 0;
	}

	.volume-slider:hover::-webkit-slider-thumb {
		background: var(--color-accent);
	}

	.volume-slider:hover::-moz-range-thumb {
		background: var(--color-accent);
	}

	/* A phone has its own volume keys, and iOS ignores the slider: mute stays. */
	@media (--sm-down) {
		.volume-slider {
			display: none;
		}
	}
</style>
