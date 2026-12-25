<!--
MediaPlayer — one recording and its transport, on a single ruled strip: play,
the position, the times and the volume. The page around it says what the
recording is; the strip only plays it.
-->
<script lang="ts">
	import Button from '#lib/components/atoms/Button.svelte';
	import ProgressBar from './ProgressBar.svelte';
	import VolumeControl from './VolumeControl.svelte';

	let { src, title = '' }: { src: string; title?: string } = $props();

	let isPlaying = $state(false);
	let currentTime = $state(0);
	let duration = $state(0);
	let volume = $state(1);
	let isMuted = $state(false);
	let hasError = $state(false);
	let isLoading = $state(true);

	let mediaElement: HTMLAudioElement | null = $state(null);

	// Media event handlers
	const handleLoadedMetadata = () => {
		const el = mediaElement;
		if (!el) return;
		duration = Number.isFinite(el.duration) ? el.duration : 0;
		isLoading = false;
	};

	const handleTimeUpdate = () => {
		const el = mediaElement;
		if (!el) return;
		currentTime = el.currentTime || 0;
	};

	const handlePlay = () => {
		isPlaying = true;
	};

	const handlePause = () => {
		isPlaying = false;
	};

	const handleEnded = () => {
		isPlaying = false;
		currentTime = 0;
	};

	const handleError = () => {
		hasError = true;
		isLoading = false;
		// The element's own MediaError code is a diagnostic, not interface copy.
		if (import.meta.env.DEV) console.error('Media unavailable:', mediaElement?.error);
	};

	// Use $effect to properly handle media element events
	$effect(() => {
		const el = mediaElement;
		if (!el) return; // will rerun once bound

		isLoading = true;
		el.addEventListener('loadedmetadata', handleLoadedMetadata);
		el.addEventListener('timeupdate', handleTimeUpdate);
		el.addEventListener('play', handlePlay);
		el.addEventListener('pause', handlePause);
		el.addEventListener('ended', handleEnded);
		el.addEventListener('error', handleError);

		// A 404 can resolve before this effect runs, in which case neither `error`
		// nor `loadedmetadata` will fire again and the player would sit on its
		// spinner for ever. Read the element's settled state instead.
		if (el.error) handleError();
		else if (el.readyState >= 1) handleLoadedMetadata();

		return () => {
			el.removeEventListener('loadedmetadata', handleLoadedMetadata);
			el.removeEventListener('timeupdate', handleTimeUpdate);
			el.removeEventListener('play', handlePlay);
			el.removeEventListener('pause', handlePause);
			el.removeEventListener('ended', handleEnded);
			el.removeEventListener('error', handleError);
		};
	});

	// Toggle play/pause
	const togglePlayPause = () => {
		const el = mediaElement;
		if (!el) return;
		if (isPlaying) el.pause();
		// A refused or interrupted start leaves the player paused, which its
		// button already says; a file that will not load fires `error`.
		else el.play().catch(() => {});
	};

	// Seek to specific time
	const seekTo = (time: number) => {
		const el = mediaElement;
		// Need metadata (duration > 0) and element
		if (!el || !duration || duration === Infinity) return;
		const clamped = Math.max(0, Math.min(duration, time));
		// Setting currentTime after metadata (readyState >= 1) is allowed
		el.currentTime = clamped;
		currentTime = clamped;
	};

	/** What unmuting comes back to when the slider was left at zero. */
	const RESTORED_VOLUME = 0.5;

	// Toggle mute. A player turned down to zero is as silent as a muted one, so
	// the same button brings its sound back.
	const toggleMute = () => {
		const el = mediaElement;
		if (!el) return;
		const silent = isMuted || volume === 0;
		if (volume === 0) el.volume = volume = RESTORED_VOLUME;
		isMuted = !silent;
		el.muted = isMuted;
	};

	// Set volume
	const setVolume = (newVolume: number) => {
		volume = Math.max(0, Math.min(1, newVolume));
		void (mediaElement && (mediaElement.volume = volume));
		// Raising the slider of a muted player asks to hear it.
		if (isMuted && volume > 0) toggleMute();
	};

	// Keyboard controls
	const handleKeydown = (event: KeyboardEvent) => {
		switch (event.code) {
			case 'Space':
				event.preventDefault();
				togglePlayPause();
				break;
			case 'ArrowLeft':
				event.preventDefault();
				seekTo(currentTime - 10);
				break;
			case 'ArrowRight':
				event.preventDefault();
				seekTo(currentTime + 10);
				break;
			case 'KeyM':
				event.preventDefault();
				toggleMute();
				break;
		}
	};

	// The shortcuts belong to the whole player, not to the media element alone:
	// a reader whose focus is on the progress bar or the mute button still
	// expects Space, the arrows and M to work. A focused control keeps the keys
	// it owns, so the slider keeps its arrows and a button keeps its space bar.
	const handleRegionKeydown = (event: KeyboardEvent) => {
		if (event.defaultPrevented) return;
		const target = event.target;
		if (target instanceof HTMLElement) {
			if (event.code.startsWith('Arrow') && target.closest('input, [role="slider"]')) return;
			if (event.code === 'Space' && target.closest('button')) return;
		}
		handleKeydown(event);
	};
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class="media-player"
	role="region"
	tabindex="-1"
	onkeydown={handleRegionKeydown}
	aria-label={title ? `Audio player: ${title}` : 'Audio player'}
>
	{#if hasError}
		<div class="state-note" role="status">
			<span class="dateline">Recording unavailable</span>
			<p>The recording could not be loaded. The project text above is unaffected.</p>
		</div>
	{:else}
		<audio bind:this={mediaElement} {src} preload="metadata"></audio>
		<p class="sr-only" aria-live="polite">{isLoading ? 'Loading audio…' : ''}</p>

		<div class="transport">
			<Button
				bare
				onclick={togglePlayPause}
				ariaLabel={isPlaying ? 'Pause' : 'Play'}
				class="control-btn control-btn--play"
			>
				{#snippet icon()}
					<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
						{#if isPlaying}
							<rect x="6" y="5" width="4" height="14" />
							<rect x="14" y="5" width="4" height="14" />
						{:else}
							<path d="M8 5v14l11-7z" />
						{/if}
					</svg>
				{/snippet}
			</Button>
			<ProgressBar {currentTime} {duration} onseek={seekTo} />
			<VolumeControl {volume} {isMuted} onvolumechange={setVolume} onmutetoggle={toggleMute} />
		</div>
		<p class="dateline keyboard-hint">Space to play, arrow keys to skip 10 seconds, M to mute.</p>
	{/if}
</div>

<style>
	.media-player {
		outline: none;
	}

	.media-player:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	/* A record strip between two hairlines, not a card. */
	.transport {
		display: flex;
		align-items: center;
		gap: var(--space-lg);
		padding: var(--space-md) 0;
		border-block: var(--rule-hairline) solid var(--color-hairline);
	}

	/* A sentence, not a stamp: the dateline's caps are for one-word labels. */
	.keyboard-hint {
		margin: var(--space-sm) 0 0;
		text-transform: none;
	}

	/* The shortcuts need a keyboard. */
	@media (--touch) {
		.keyboard-hint {
			display: none;
		}
	}

	/* Built on `.btn-bare`, so these are plain declarations rather than a
	 * clawback against `.btn`'s skin. Shared with VolumeControl's mute button. */
	:global(.control-btn) {
		flex: none;
		min-width: var(--space-11);
		min-height: var(--space-11);
		color: var(--color-text-emphasis);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);
	}

	:global(.control-btn:hover) {
		color: var(--color-accent);
	}

	/* The one filled control: solid ink, as every primary mark is. */
	:global(.control-btn.control-btn--play) {
		min-width: var(--space-12);
		min-height: var(--space-12);
		background: var(--color-primary);
		color: var(--color-text-inverted);
	}

	:global(.control-btn.control-btn--play:hover) {
		background: var(--color-accent);
		color: var(--color-text-inverted);
	}

	@media (--sm-down) {
		.transport {
			gap: var(--space-md);
		}
	}

	/* A recording cannot be played on paper. */
	@media print {
		.media-player {
			display: none;
		}
	}

	@media (--reduced-motion) {
		:global(.control-btn) {
			transition: none;
		}
	}
</style>
