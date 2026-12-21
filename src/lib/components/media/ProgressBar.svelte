<script lang="ts">
	let {
		currentTime,
		duration,
		onseek
	}: {
		currentTime: number;
		duration: number;
		onseek: (time: number) => void;
	} = $props();

	// DOM element reference
	let progressBar: HTMLDivElement | undefined = $state();

	// Format time for display
	const formatTime = (seconds: number): string => {
		const minutes = Math.floor(seconds / 60);
		const remainingSeconds = Math.floor(seconds % 60);
		return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
	};

	// Handle progress bar click
	const handleProgressClick = (event: MouseEvent) => {
		if (!progressBar || !duration) return;
		const rect = progressBar.getBoundingClientRect();
		if (rect.width <= 0) return;
		const clickX = event.clientX - rect.left;
		const pct = Math.max(0, Math.min(1, clickX / rect.width));
		onseek(pct * duration);
	};

	// Handle progress bar keyboard navigation
	const handleProgressKeydown = (event: KeyboardEvent) => {
		if (duration === 0) return;

		switch (event.code) {
			case 'ArrowLeft':
				event.preventDefault();
				onseek(Math.max(0, currentTime - 10));
				break;
			case 'ArrowRight':
				event.preventDefault();
				onseek(Math.min(duration, currentTime + 10));
				break;
			case 'Home':
				event.preventDefault();
				onseek(0);
				break;
			case 'End':
				event.preventDefault();
				onseek(duration);
				break;
		}
	};
</script>

<div class="progress">
	<span class="time">{formatTime(currentTime)}</span>
	<div
		class="progress-bar"
		style:--progress={duration > 0 ? currentTime / duration : 0}
		bind:this={progressBar}
		onclick={handleProgressClick}
		onkeydown={handleProgressKeydown}
		role="slider"
		tabindex="0"
		aria-label="Seek position"
		aria-valuemin="0"
		aria-valuemax={duration}
		aria-valuenow={currentTime}
		aria-valuetext="{formatTime(currentTime)} of {formatTime(duration)}"
	></div>
	<span class="time">{duration > 0 ? formatTime(duration) : '––:––'}</span>
</div>

<style>
	.progress {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: var(--space-md);
	}

	/* The track is drawn inside a taller box, so the target clears 24px while the
	 * mark stays a rule. */
	.progress-bar {
		position: relative;
		flex: 1;
		min-width: 0;
		height: var(--space-6);
		cursor: pointer;
	}

	.progress-bar::before,
	.progress-bar::after {
		content: '';
		position: absolute;
		inset: calc(50% - 2px) 0 auto;
		height: 4px;
		background: color-mix(in srgb, var(--color-text) 25%, transparent);
	}

	/* Pine: the position in the recording is the current thing. */
	.progress-bar::after {
		background: var(--color-accent);
		transform: scaleX(var(--progress));
		transform-origin: left center;
	}

	.progress-bar:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	.time {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-sm);
		font-variant-numeric: tabular-nums;
		letter-spacing: var(--tracking-figures);
		color: var(--color-text-soft);
	}

	@media (--touch) {
		.progress-bar {
			height: var(--space-11);
		}
	}

	@media (--high-contrast) {
		.progress-bar::before {
			background: color-mix(in srgb, var(--color-text) 50%, transparent);
		}

		.progress-bar::after {
			background: var(--color-text-emphasis);
		}
	}
</style>
