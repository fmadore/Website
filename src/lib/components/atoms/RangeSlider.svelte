<!-- Custom Range Slider Component for Svelte 5 - Panel Style -->
<script lang="ts">
	import { targetHandle, type RangeHandle } from './rangeSliderMath';

	let {
		min = 0,
		max = 100,
		step = 1,
		values = $bindable([min, max]),
		single = false,
		float = false,
		ariaLabel = undefined,
		minAriaLabel = 'Minimum value',
		ariaValueText = undefined,
		minAriaValueText = undefined,
		onchange
	}: {
		min?: number;
		max?: number;
		step?: number;
		values?: [number, number];
		/**
		 * Single-handle mode: only the max handle is shown and interactive; the
		 * lower bound stays pinned to `min`, so the active bar reads as "0 → value".
		 * Used for top-N style controls (`values[1]` is the value).
		 */
		single?: boolean;
		float?: boolean;
		/** Accessible label for the (max) handle. */
		ariaLabel?: string;
		/** Accessible label for the min handle (range mode only). */
		minAriaLabel?: string;
		/** Spoken value for the (max) handle, e.g. `12 of 77 institutions`; a bare number otherwise. */
		ariaValueText?: string;
		/**
		 * Spoken value for the min handle. Two handles that together select one
		 * window should say the same thing: a screen-reader user arriving on
		 * either handle needs the window, not half of it.
		 */
		minAriaValueText?: string;
		onchange?: (event: CustomEvent<{ values: [number, number] }>) => void;
	} = $props();

	// In single mode the lower bound is pinned to `min` so only the upper value
	// is meaningful.
	$effect(() => {
		if (single && values[0] !== min) {
			values = [min, values[1]];
		}
	});

	let trackElement: HTMLDivElement;
	let dragging = $state<RangeHandle | null>(null);
	/** The drag began with both handles on one value: its direction picks which one moves. */
	let undecided = false;
	let showFloats = $state({ min: false, max: false });

	// Calculate positions as percentages
	const minPosition = $derived(((values[0] - min) / (max - min)) * 100);
	const maxPosition = $derived(((values[1] - min) / (max - min)) * 100);

	/** The value under the pointer: the handles travel the track, so it is the scale. */
	function getValueFromPosition(clientX: number): number {
		const rect = trackElement.getBoundingClientRect();
		const percentage = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
		const rawValue = min + percentage * (max - min);
		return Math.round(rawValue / step) * step;
	}

	function updateValue(type: RangeHandle, newValue: number) {
		let newValues: [number, number];

		if (type === 'min') {
			newValues = [Math.min(newValue, values[1]), values[1]];
		} else {
			newValues = [values[0], Math.max(newValue, values[0])];
		}

		// A drag reports every pixel; only a change of value is a change.
		if (newValues[0] === values[0] && newValues[1] === values[1]) return;
		values = newValues;

		// Dispatch change event
		if (onchange) {
			onchange(new CustomEvent('change', { detail: { values: newValues } }));
		}
	}

	// One path for mouse, pen and touch. Capturing the pointer sends every later
	// event of the gesture to the handle wherever the pointer goes, and the
	// capture is released however the gesture ends (lifted, cancelled by the
	// browser, handle removed), so `lostpointercapture` is the one place a drag
	// stops: no gesture can leave the handle dragging.
	function handlePointerDown(event: PointerEvent, type: RangeHandle) {
		if (event.button !== 0) return;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		dragging = type;
		undecided = !single && values[0] === values[1];
		showFloats[type] = float;
	}

	// Handles on one value lie one over the other, so the press always lands on the
	// upper: held to that handle, a drag towards the other side would never move.
	function handlePointerMove(event: PointerEvent) {
		if (!dragging) return;
		const newValue = getValueFromPosition(event.clientX);
		if (undecided && newValue !== values[0]) {
			undecided = false;
			showFloats[dragging] = false;
			dragging = targetHandle(newValue, values);
			showFloats[dragging] = float;
		}
		updateValue(dragging, newValue);
	}

	function endDrag() {
		dragging = null;
		showFloats.min = false;
		showFloats.max = false;
	}

	// A press on the track moves the nearer handle there — see `rangeSliderMath.ts`.
	function handleTrackClick(event: MouseEvent) {
		const newValue = getValueFromPosition(event.clientX);
		updateValue(targetHandle(newValue, values, single), newValue);
	}

	function handleKeyDown(event: KeyboardEvent, type: RangeHandle) {
		let newValue = values[type === 'min' ? 0 : 1];

		switch (event.key) {
			case 'ArrowLeft':
			case 'ArrowDown':
				event.preventDefault();
				newValue = Math.max(min, newValue - step);
				break;
			case 'ArrowRight':
			case 'ArrowUp':
				event.preventDefault();
				newValue = Math.min(max, newValue + step);
				break;
			case 'Home':
				event.preventDefault();
				newValue = min;
				break;
			case 'End':
				event.preventDefault();
				newValue = max;
				break;
			default:
				return;
		}

		updateValue(type, newValue);
	}
</script>

<div class="range-slider">
	<!-- Track -->
	<div class="range-track" bind:this={trackElement} onclick={handleTrackClick} role="presentation">
		<!-- Active range highlight -->
		<div
			class="range-highlight"
			style="left: {minPosition}%; width: {maxPosition - minPosition}%"
		></div>
	</div>

	<!-- Min handle (hidden in single mode). `mousedown` is cancelled so that a drag
	     neither selects text nor takes focus. -->
	{#if !single}
		<div
			class={['range-handle', { active: dragging === 'min' }]}
			style="--handle-position: {minPosition / 100}"
			role="slider"
			tabindex="0"
			aria-valuemin={min}
			aria-valuemax={values[1]}
			aria-valuenow={values[0]}
			aria-label={minAriaLabel}
			aria-valuetext={minAriaValueText}
			onmousedown={(e) => e.preventDefault()}
			onpointerdown={(e) => handlePointerDown(e, 'min')}
			onpointermove={handlePointerMove}
			onlostpointercapture={endDrag}
			onkeydown={(e) => handleKeyDown(e, 'min')}
			onfocus={() => (showFloats.min = float)}
			onblur={() => (showFloats.min = false)}
		>
			{#if showFloats.min}
				<div class="range-float">{values[0]}</div>
			{/if}
		</div>
	{/if}

	<!-- Max handle -->
	<div
		class={['range-handle', { active: dragging === 'max' }]}
		style="--handle-position: {maxPosition / 100}"
		role="slider"
		tabindex="0"
		aria-valuemin={single ? min : values[0]}
		aria-valuemax={max}
		aria-valuenow={values[1]}
		aria-label={ariaLabel ?? (single ? 'Value' : 'Maximum value')}
		aria-valuetext={ariaValueText}
		onmousedown={(e) => e.preventDefault()}
		onpointerdown={(e) => handlePointerDown(e, 'max')}
		onpointermove={handlePointerMove}
		onlostpointercapture={endDrag}
		onkeydown={(e) => handleKeyDown(e, 'max')}
		onfocus={() => (showFloats.max = float)}
		onblur={() => (showFloats.max = false)}
	>
		{#if showFloats.max}
			<div class="range-float">{values[1]}</div>
		{/if}
	</div>
</div>

<style>
	.range-slider {
		position: relative;
		height: var(--space-10);
		width: 100%;
		margin: var(--space-2xs) 0;
		padding: var(--space-xs) var(--space-md);

		/* Track offset variable for handle positioning */
		--track-offset: var(--space-sm);

		/* No boxed container — the control is a bare track laid into the filter
		 * panel: a hairline rule, a solid ink selection, square ink markers. */
		background: transparent;
	}

	.range-track {
		position: absolute;
		top: 50%;
		left: var(--track-offset);
		right: var(--track-offset);
		height: var(--border-width-thick);
		background-color: var(--color-border);
		border-radius: 0;
		transform: translateY(-50%);
		cursor: pointer;
		transition: background-color var(--duration-fast) var(--ease-out);
	}

	.range-track:hover {
		background-color: var(--color-text-muted);
	}

	/* Active range — a solid ink bar. Square. */
	.range-highlight {
		position: absolute;
		top: 0;
		height: 100%;
		background: var(--color-primary);
		border-radius: 0;
		pointer-events: none;
	}

	/* A square ink marker, not a round knob — the system's corners are square. A
	 * tall thin bar reads as an editorial gate on the track and stays distinct
	 * from the ink selection it rides on. Hover/active shift it to pine. */
	.range-handle {
		position: absolute;
		top: 50%;
		/* Calculate position relative to track area, not slider container */
		left: calc(var(--track-offset) + var(--handle-position) * (100% - 2 * var(--track-offset)));
		width: var(--space-2-5);
		height: var(--space-5);
		background: var(--color-primary);
		border: none;
		border-radius: 0;
		transform: translate(-50%, -50%);
		cursor: grab;
		transition: background-color var(--duration-fast) var(--ease-out);
		z-index: var(--z-above);
		touch-action: none;
	}

	/* A coarse pointer gets a 44×44 hit area from the invisible ::before; the
	 * visible handle stays a thin mark. */
	@media (--touch) {
		.range-handle {
			width: var(--space-3);
			height: var(--space-6);
		}

		.range-handle::before {
			content: '';
			position: absolute;
			top: 50%;
			left: 50%;
			width: var(--space-11); /* Minimum recommended touch target size */
			height: var(--space-11);
			transform: translate(-50%, -50%);
		}
	}

	/* Pine under the pointer — the handle is live while it is being used. */
	.range-handle:hover {
		background: var(--color-accent);
		border-color: var(--color-accent);
	}

	/* A colour change alone is not a focus indicator: keyboard focus draws the
	 * same ring every other control on the site draws (`.mono-action`), so focus
	 * and hover stay distinguishable on a pointer-idle page. */
	.range-handle:focus-visible {
		background: var(--color-accent);
		border-color: var(--color-accent);
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	.range-handle.active {
		cursor: grabbing;
		background: var(--color-accent);
		border-color: var(--color-accent);
	}

	/* Value read-out above the handle — a solid ink stamp, square, in the mono
	 * data voice. No shadow, no entrance animation. */
	.range-float {
		position: absolute;
		bottom: 140%;
		left: 50%;
		transform: translateX(-50%);
		background: var(--color-primary);
		color: var(--color-text-inverted);
		padding: var(--space-2xs) var(--space-xs);
		border-radius: 0;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		white-space: nowrap;
		pointer-events: none;
	}

	.range-float::after {
		content: '';
		position: absolute;
		top: 100%;
		left: 50%;
		transform: translateX(-50%);
		border: var(--border-width-thick) solid transparent;
		border-top-color: var(--color-primary);
	}

	/* Dark mode — the bare track carries the microfilm-negative colours below;
	 * no container to restyle.
	 *
	 * The unselected track has to stay visible: it is what shows how far the
	 * handles can still travel. At 10% cream it measured 1.13:1 against the film
	 * ground and vanished; 40% carries the control's boundary past the 3:1 of
	 * SC 1.4.11 while staying quieter than the solid-cream selection it frames. */
	:global(html.dark) .range-track {
		background-color: color-mix(
			in srgb,
			var(--color-text) calc(var(--opacity-40) * 100%),
			transparent
		);
	}

	/* Responsive design - Mobile first */
	@media (--sm-down) {
		.range-slider {
			--track-offset: var(--space-xs);
			height: var(--space-9);
			margin: var(--space-xs) 0;
			padding: var(--space-xs) var(--space-sm);
		}

		.range-float {
			font-size: var(--font-size-xs);
			padding: var(--space-3xs) var(--space-2xs);
		}
	}

	/* Medium screens */
	@media (--sm) and (--lg-down) {
		.range-slider {
			height: var(--space-11);
		}
	}

	/* Large screens */
	@media (--lg) {
		.range-slider {
			--track-offset: var(--space-md);
			height: var(--space-12);
			padding: var(--space-sm) var(--space-md);
		}

		.range-handle {
			width: var(--space-3);
			height: var(--space-6);
		}
	}

	/* Respect user motion preferences — controls already shift colour instantly;
	 * disabling the remaining hairline transitions is enough. */
	@media (prefers-reduced-motion: reduce) {
		.range-slider,
		.range-track,
		.range-handle {
			transition: none;
		}
	}
</style>
