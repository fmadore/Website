<script module lang="ts">
	// Chart dimensions. `margin.left` is the hanging mono key column of the
	// ledger: every lane names itself there, so no lane is keyed by colour
	// alone. The plate draws at 1:1 (the viewBox matches the pixel size), so
	// SVG user units are CSS pixels and the label column keeps its typographic
	// size whatever the viewport.
	const margin = { top: 40, right: 32, bottom: 26, left: 124 };
	const MIN_PLOT_WIDTH = 620;
	const LANE_HEIGHT = 52;

	/**
	 * The narrowest the plate will ever draw: the hanging lane-key column plus a
	 * readable plot floor plus the right margin. Below this the plate overflows
	 * and must be scrolled sideways.
	 */
	const MIN_PLATE_WIDTH = margin.left + MIN_PLOT_WIDTH + margin.right;

	/**
	 * Characters per line in the lane key: the column is 124px and the label is
	 * mono 2xs caps at the label tracking, about 7.8px a character, less a gap
	 * before the key rule. "PUBLICATIONS & THESES" ran 160px across the rule.
	 */
	const KEY_CHARS = 14;

	/** A lane label broken into lines of at most `KEY_CHARS`, at word boundaries. */
	export function laneKeyLines(label: string, maxChars: number = KEY_CHARS): string[] {
		const lines: string[] = [];
		for (const word of label.toUpperCase().split(/\s+/)) {
			const last = lines.at(-1);
			if (last !== undefined && `${last} ${word}`.length <= maxChars)
				lines[lines.length - 1] = `${last} ${word}`;
			else lines.push(word);
		}
		return lines;
	}
</script>

<script lang="ts">
	import { scaleUtc } from 'd3-scale';
	import { type TimelineItem, TIMELINE_CATEGORIES, getCategoryColor } from '#lib/types/timeline.ts';
	import TimelineTooltip from './timeline/TimelineTooltip.svelte';
	import TimelineDetailCard from './timeline/TimelineDetailCard.svelte';
	import { onMount, tick } from 'svelte';
	import { BUILT_AT } from '#lib/utils/buildDate.ts';
	import { prefersReducedMotion } from '#lib/utils/motion.ts';
	import {
		BAR_HALF_HEIGHT,
		DOT_RADIUS,
		TARGET_HALF,
		laneOffsets,
		markAt
	} from '#lib/utils/timelineMarks.ts';

	interface Props {
		items?: TimelineItem[];
		class?: string;
	}

	let { items = [], class: className = '' }: Props = $props();

	// Get unique categories present in the data.
	// $derived.by caches the filtered array; the previous $derived(() => fn)
	// returned a function that recomputed on every call site (4× per render).
	const activeCategories = $derived.by(() => {
		const cats = items.map((item) => item.category);
		const uniqueCats = new Set(cats);
		// Return all categories but filter by presence in data, preserving order
		return TIMELINE_CATEGORIES.filter((c) => uniqueCats.has(c.id));
	});

	// The plate sizes to the space it is given, with a readable floor. Below the
	// floor it overflows and scrolls sideways inside its own scroller. Measured
	// rather than guessed at a breakpoint: the caption must not promise a scroll
	// on a viewport where the plate already fits.
	let containerWidth = $state(0);
	const chartWidth = $derived(Math.max(MIN_PLATE_WIDTH, Math.floor(containerWidth)));
	const overflows = $derived(containerWidth > 0 && containerWidth < MIN_PLATE_WIDTH);
	const chartHeight = $derived(
		margin.top + Math.max(1, activeCategories.length) * LANE_HEIGHT + margin.bottom
	);
	const innerWidth = $derived(chartWidth - margin.left - margin.right);
	const innerHeight = $derived(Math.max(1, activeCategories.length) * LANE_HEIGHT);

	// Where an ongoing bar ends. The plate is prerendered, so it hydrates drawn
	// to the build's date — the geometry in the HTML — and redraws to the
	// reader's today once mounted.
	let now = $state(BUILT_AT);
	let scrollerEl = $state<HTMLDivElement | null>(null);
	onMount(() => {
		now = new Date();
		// Where the plate overflows, it opens on the recent years rather than on
		// the empty stretch before the first record: the reader came for the
		// present. Instant, not smooth (the register is print), and once, so a
		// reader who scrolls back is never pulled forward again. The lane key is
		// pinned, so the lanes stay named.
		if (scrollerEl && scrollerEl.scrollWidth > scrollerEl.clientWidth) {
			scrollerEl.scrollLeft = scrollerEl.scrollWidth;
		}
	});

	// Calculate the year domain
	const yearDomain = $derived.by((): [Date, Date] => {
		if (items.length === 0) {
			const currentYear = now.getUTCFullYear();
			return [
				new Date(Date.UTC(currentYear - 20, 0, 1)),
				new Date(Date.UTC(currentYear + 1, 11, 31))
			];
		}

		const allDates = items.flatMap((item) => {
			const dates = [item.startDate];
			if (item.endDate) dates.push(item.endDate);
			// For ongoing items, use current date
			if (item.isOngoing) dates.push(now);
			return dates;
		});

		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const minDate = new Date(Math.min(...allDates.map((d) => d.getTime())));
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const maxDate = new Date(Math.max(...allDates.map((d) => d.getTime())));

		// Add some padding
		minDate.setUTCFullYear(minDate.getUTCFullYear() - 2);
		maxDate.setUTCFullYear(maxDate.getUTCFullYear() + 1);

		return [minDate, maxDate];
	});

	const xScale = $derived(scaleUtc().domain(yearDomain).range([0, innerWidth]));

	/**
	 * The present, drawn once: a 1px pine rule at the date ongoing bars run to
	 * (the build's date in the prerendered HTML, the reader's once mounted),
	 * labelled under the plate. Pine is "the current thing", and this is it.
	 */
	const presentX = $derived(xScale(now));

	// Generate x-axis ticks
	const xTicks = $derived.by(() => {
		const [minDate, maxDate] = yearDomain;
		const ticks: Date[] = [];
		const startYear = Math.ceil(minDate.getUTCFullYear() / 5) * 5;
		const endYear = maxDate.getUTCFullYear();

		for (let year = startYear; year <= endYear; year += 5) {
			ticks.push(new Date(Date.UTC(year, 0, 1)));
		}
		return ticks;
	});

	function formatRange(item: TimelineItem): string {
		const start = item.startDate.getUTCFullYear();
		if (item.endDate) {
			const end = item.endDate.getUTCFullYear();
			return end === start ? `${start}` : `${start}–${end}`;
		}
		if (item.isOngoing) return `${start}–present`;
		return `${start}`;
	}

	// One row per category: hanging mono key, hairline above, marks to the right.
	const lanes = $derived.by(() =>
		activeCategories.map((category, index) => {
			const laneItems = items
				.filter((item) => item.category === category.id)
				.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
			return {
				...category,
				index,
				top: index * LANE_HEIGHT,
				centre: index * LANE_HEIGHT + LANE_HEIGHT / 2,
				keyLines: laneKeyLines(category.label),
				count: laneItems.length,
				items: laneItems
			};
		})
	);

	interface Mark {
		item: TimelineItem;
		laneIndex: number;
		x: number;
		width: number;
		y: number;
		duration: boolean;
		colour: string;
		name: string;
	}

	// Flat, lane-major then chronological — this order is also the keyboard
	// order, so a roving tabindex over it reads the plate the way it is drawn.
	const marks = $derived.by((): Mark[] =>
		lanes.flatMap((lane) => {
			const boxes = lane.items.map((item) => {
				const x = xScale(item.startDate);
				const duration = !!(item.endDate || item.isOngoing);
				const end = item.endDate ?? now;
				return { x, duration, width: duration ? Math.max(6, xScale(end) - x) : 0 };
			});
			const offsets = laneOffsets(boxes);
			return lane.items.map((item, i) => ({
				...boxes[i]!,
				item,
				laneIndex: lane.index,
				y: lane.centre + offsets[i]!,
				colour: getCategoryColor(item.category),
				name: `${item.title}, ${lane.label}, ${formatRange(item)}`
			}));
		})
	);

	// Bars first within a lane, so a dot is never painted under one. The index
	// each entry carries is still its place in `marks`, the keyboard order.
	const paintOrder = $derived(
		marks
			.map((mark, index) => ({ mark, index }))
			.sort(
				(a, b) =>
					a.mark.laneIndex - b.mark.laneIndex ||
					Number(b.mark.duration) - Number(a.mark.duration) ||
					a.index - b.index
			)
	);

	// State for interaction
	let containerEl = $state<HTMLDivElement | null>(null);
	let plotEl = $state<SVGGElement | null>(null);
	/** The mark under the pointer, which need not be the target the event hit. */
	let hoverIndex = $state<number | null>(null);
	let tooltipOpen = $state(false);
	let tooltipX = $state(0);
	let tooltipY = $state(0);
	let tooltipItem = $state<TimelineItem | null>(null);
	/**
	 * The selection is an index into `marks`, not into `items`.
	 *
	 * `items` arrives in the order the data files were aggregated; `marks` is
	 * the order the plate is drawn in, lane by lane and then chronological. Two
	 * orders meant Previous and Next walked a sequence the reader could not see
	 * — pressing Next from the first record in a lane could land three lanes
	 * away — and the count under them ("4 of 31") was counting a third thing
	 * again. One index, keyed to what is on screen, and the roving tabindex
	 * follows it so the keyboard and the buttons never disagree about where the
	 * reader is.
	 *
	 * Nothing is selected on arrival. The effect that opened the most recent
	 * record for the reader put a card between them and the plate before they
	 * had asked a question of it, and it fought every attempt to close it.
	 */
	let selectedIndex = $state<number | null>(null);
	let focusIndex = $state(0);

	const rovingIndex = $derived(Math.min(focusIndex, Math.max(0, marks.length - 1)));
	const selectedMark = $derived(selectedIndex === null ? null : (marks[selectedIndex] ?? null));

	function placeTooltip(x: number, y: number) {
		tooltipX = x;
		tooltipY = y;
	}

	/**
	 * The mark an event is on. The targets overlap, so the one that received the
	 * event is only a fallback: for a click with no pointer behind it, which is
	 * how assistive technology activates a control.
	 */
	function markUnder(e: MouseEvent, received: number): number {
		const origin = plotEl?.getScreenCTM()?.inverse();
		if (!origin || (e.type === 'click' && e.detail === 0)) return received;
		const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(origin);
		const found = markAt(marks, point.x, point.y);
		return found === -1 ? received : found;
	}

	// The tooltip is placed in the scroller's content, so it follows the plate.
	function showTooltip(e: PointerEvent, received: number) {
		if (!scrollerEl) return;
		const rect = scrollerEl.getBoundingClientRect();
		hoverIndex = markUnder(e, received);
		tooltipOpen = true;
		tooltipItem = marks[hoverIndex]?.item ?? null;
		placeTooltip(e.clientX - rect.left + scrollerEl.scrollLeft, e.clientY - rect.top);
	}

	function showTooltipForMark(mark: Mark) {
		tooltipOpen = true;
		tooltipItem = mark.item;
		placeTooltip(margin.left + mark.x + (mark.duration ? mark.width / 2 : 0), margin.top + mark.y);
	}

	function hideTooltip() {
		hoverIndex = null;
		tooltipOpen = false;
		tooltipItem = null;
	}

	async function selectMark(index: number) {
		if (index < 0 || index >= marks.length) return;
		selectedIndex = index;
		// The roving tabindex follows the selection, so tabbing back into the
		// plate returns to the record the card is showing.
		focusIndex = index;

		// Bring the card into view on a phone, once it is drawn: the first record
		// opened has no card yet. `scrollIntoView({ behavior: 'smooth' })` ignores
		// `prefers-reduced-motion`, so readers who opt out get an instant scroll.
		if (window.innerWidth < 768) {
			await tick();
			containerEl?.querySelector('.detail-card')?.scrollIntoView({
				behavior: prefersReducedMotion() ? 'auto' : 'smooth',
				block: 'nearest'
			});
		}
	}

	function openMark(e: MouseEvent, received: number) {
		const index = markUnder(e, received);
		selectMark(index);
		containerEl
			?.querySelector<SVGGElement>(`[data-mark="${index}"]`)
			?.focus({ preventScroll: true });
	}

	function focusMark(index: number) {
		const next = Math.max(0, Math.min(marks.length - 1, index));
		focusIndex = next;
		containerEl?.querySelector<SVGGElement>(`[data-mark="${next}"]`)?.focus();
	}

	/** Nearest mark in time within another lane — keeps vertical moves aligned. */
	function nearestInLane(laneIndex: number, x: number): number {
		let best = -1;
		let bestDistance = Number.POSITIVE_INFINITY;
		marks.forEach((mark, index) => {
			if (mark.laneIndex !== laneIndex) return;
			const distance = Math.abs(mark.x - x);
			if (distance < bestDistance) {
				bestDistance = distance;
				best = index;
			}
		});
		return best === -1 ? 0 : best;
	}

	function onMarkKeydown(event: KeyboardEvent, mark: Mark, index: number) {
		switch (event.key) {
			case 'Enter':
			case ' ':
			case 'Spacebar':
				// Space must activate as well as Enter, without scrolling the page.
				event.preventDefault();
				selectMark(index);
				break;
			case 'ArrowRight':
				event.preventDefault();
				focusMark(index + 1);
				break;
			case 'ArrowLeft':
				event.preventDefault();
				focusMark(index - 1);
				break;
			case 'ArrowDown':
				event.preventDefault();
				focusMark(nearestInLane(Math.min(lanes.length - 1, mark.laneIndex + 1), mark.x));
				break;
			case 'ArrowUp':
				event.preventDefault();
				focusMark(nearestInLane(Math.max(0, mark.laneIndex - 1), mark.x));
				break;
			case 'Home':
				event.preventDefault();
				focusMark(0);
				break;
			case 'End':
				event.preventDefault();
				focusMark(marks.length - 1);
				break;
			default:
				break;
		}
	}

	function goToPrevious() {
		if (selectedIndex !== null) selectMark(selectedIndex - 1);
	}

	function goToNext() {
		if (selectedIndex !== null) selectMark(selectedIndex + 1);
	}

	/** The Close button goes with the card: hand focus back to the record it showed. */
	function closeDetailCard() {
		if (selectedIndex === null) return;
		const index = selectedIndex;
		selectedIndex = null;
		focusMark(index);
	}
</script>

<div
	bind:this={containerEl}
	bind:clientWidth={containerWidth}
	class="career-timeline {className}"
	role="group"
	aria-label="Career timeline, one lane per category"
>
	{#if items.length > 0}
		<p class="sr-only">
			{marks.length} records across {lanes.length} categories. Move between records with the arrow keys;
			press Enter or Space to open one.
		</p>

		<!-- The one horizontal scroller holds the plate alone, so the card and the
		     key below it always fit the column. The lane key is its own SVG, pinned
		     to the scroller's left edge, so the lanes stay named when the plate
		     opens on the recent years (or is pushed sideways) on a narrow screen.
		     The plot SVG underlaps it by the key's width, so the geometry is
		     unchanged. -->
		<div class="plate-scroller" bind:this={scrollerEl}>
			{#if tooltipOpen && tooltipItem}
				<TimelineTooltip item={tooltipItem} x={tooltipX} y={tooltipY} />
			{/if}
			<div class="plate-row">
				<svg
					class="lane-keys"
					width={margin.left}
					height={chartHeight}
					viewBox="0 0 {margin.left} {chartHeight}"
					aria-hidden="true"
				>
					<rect class="lane-keys-ground" x="0" y="0" width={margin.left} height={chartHeight} />
					<g transform="translate(0, {margin.top})">
						<line x1="0" y1="0" x2={margin.left} y2="0" class="axis-line" />
						{#each lanes as lane (lane.id)}
							{const lineCount = $derived(lane.keyLines.length)}
							{#if lane.index > 0}
								<line class="lane-rule" x1="0" y1={lane.top} x2={margin.left} y2={lane.top} />
							{/if}
							{#each lane.keyLines as line, li (li)}
								<text class="lane-label" x="0" y={lane.centre - 2 - (lineCount - 1 - li) * 12}>
									{line}
								</text>
							{/each}
							<text class="lane-count" x="0" y={lane.centre + 13}>
								{lane.count}
								{lane.count === 1 ? 'record' : 'records'}
							</text>
						{/each}
						<line class="lane-rule" x1="0" y1={innerHeight} x2={margin.left} y2={innerHeight} />
						<line
							class="key-rule"
							x1={margin.left - 0.5}
							y1="0"
							x2={margin.left - 0.5}
							y2={innerHeight}
						/>
					</g>
				</svg>
				<svg
					class="timeline-svg"
					width={chartWidth}
					height={chartHeight}
					viewBox="0 0 {chartWidth} {chartHeight}"
					style:--key-width="{margin.left}px"
				>
					<g bind:this={plotEl} transform="translate({margin.left}, {margin.top})">
						<!-- Year axis (top) -->
						<g class="x-axis">
							<line x1={-margin.left} y1="0" x2={innerWidth} y2="0" class="axis-line" />
							{#each xTicks as tick (tick.getTime())}
								{const x = $derived(xScale(tick))}
								{#if x >= 0 && x <= innerWidth}
									<g transform="translate({x}, 0)">
										<line y1="0" y2="-6" class="tick-line" />
										<text y="-12" text-anchor="middle" class="tick-label">
											{tick.getUTCFullYear()}
										</text>
									</g>
								{/if}
							{/each}
						</g>

						<!-- Lane key column: the ledger's hanging mono key, one per lane -->
						<g class="lanes">
							<line class="key-rule" x1="0" y1="0" x2="0" y2={innerHeight} />
							{#each lanes as lane (lane.id)}
								{#if lane.index > 0}
									<line
										class="lane-rule"
										x1={-margin.left}
										y1={lane.top}
										x2={innerWidth}
										y2={lane.top}
									/>
								{/if}
								<!-- The key itself is the pinned SVG above; this text stays for the
						     downloaded or printed plate, under the pinned copy on screen. -->
								{#each lane.keyLines as line, li (li)}
									<text
										class="lane-label"
										x={-margin.left}
										y={lane.centre - 2 - (lane.keyLines.length - 1 - li) * 12}
									>
										{line}
									</text>
								{/each}
								<text class="lane-count" x={-margin.left} y={lane.centre + 13}>
									{lane.count}
									{lane.count === 1 ? 'record' : 'records'}
								</text>
							{/each}
							<line
								class="lane-rule"
								x1={-margin.left}
								y1={innerHeight}
								x2={innerWidth}
								y2={innerHeight}
							/>
						</g>

						<!-- The present: one pine rule, labelled beneath the plate. -->
						{#if presentX >= 0 && presentX <= innerWidth}
							<g class="present" aria-hidden="true">
								<line x1={presentX} y1="-6" x2={presentX} y2={innerHeight} class="present-rule" />
								<text x={presentX} y={innerHeight + 17} text-anchor="middle" class="present-label">
									PRESENT
								</text>
							</g>
						{/if}

						<!-- Records -->
						<g class="marks">
							{#each paintOrder as { mark, index } (`${mark.item.category}:${mark.item.id}:${index}`)}
								{const hitWidth = $derived(Math.max(TARGET_HALF * 2, mark.width))}
								{const hitX = $derived(
									mark.duration
										? mark.x - Math.max(0, TARGET_HALF - mark.width / 2)
										: mark.x - TARGET_HALF
								)}
								<g
									class={[
										'mark',
										{ selected: selectedIndex === index, hovered: hoverIndex === index }
									]}
									data-mark={index}
									style="--_mark-colour: {mark.colour};"
									role="button"
									tabindex={index === rovingIndex ? 0 : -1}
									aria-label={mark.name}
									aria-pressed={selectedIndex === index}
									onpointermove={(e) => showTooltip(e, index)}
									onpointerleave={hideTooltip}
									onmousedown={(e) => e.preventDefault()}
									onclick={(e) => openMark(e, index)}
									onkeydown={(e) => onMarkKeydown(e, mark, index)}
									onfocus={(e) => {
										focusIndex = index;
										// For the keyboard: a mouse that closes the card
										// hands focus back here with the pointer elsewhere.
										if (e.currentTarget.matches(':focus-visible')) showTooltipForMark(mark);
									}}
									onblur={hideTooltip}
								>
									<!-- 24px hit area (WCAG 2.5.8), and the focus ring. Neighbouring
								     areas overlap: `markUnder` settles which mark an event is on,
								     and the prevented mousedown keeps focus off the wrong one. -->
									<rect
										class="mark-hit"
										x={hitX}
										y={mark.y - TARGET_HALF}
										width={hitWidth}
										height={TARGET_HALF * 2}
									/>
									{#if mark.duration}
										<rect
											class="timeline-bar"
											x={mark.x}
											y={mark.y - BAR_HALF_HEIGHT}
											width={mark.width}
											height={BAR_HALF_HEIGHT * 2}
										/>
									{:else}
										<circle class="timeline-point" cx={mark.x} cy={mark.y} r={DOT_RADIUS} />
									{/if}
								</g>
							{/each}
						</g>
					</g>
				</svg>
			</div>
		</div>

		<!-- Detail Card — only once the reader has opened a record. -->
		{#if selectedMark && selectedIndex !== null}
			<TimelineDetailCard
				item={selectedMark.item}
				index={selectedIndex}
				total={marks.length}
				onprevious={goToPrevious}
				onnext={goToNext}
				onclose={closeDetailCard}
			/>
		{/if}

		<!-- Key to the mark forms; the lanes name their own categories. -->
		<div class="timeline-key">
			<span class="key-item">
				<svg class="key-mark" viewBox="0 0 26 10" width="26" height="10" aria-hidden="true">
					<rect x="0" y="2" width="26" height="6" />
				</svg>
				<span class="key-label">Span</span>
			</span>
			<span class="key-item">
				<svg class="key-mark" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
					<circle cx="6" cy="6" r="5" />
				</svg>
				<span class="key-label">Single date</span>
			</span>
			<span class="key-note">Colour repeats the category named at the head of each lane.</span>
		</div>

		<!-- At 375 more than half of the axis is off-screen and nothing said so.
		     Printed only where the plate overflows. It is a sentence about the
		     plate, so it is a plate caption (serif italic), not the data voice. -->
		{#if overflows}
			<p class="plate-caption scroll-note">
				The plate opens on the recent years and scrolls sideways to the earlier ones.
			</p>
		{/if}
	{:else}
		<div class="empty-state">
			<p>No records to plot.</p>
		</div>
	{/if}
</div>

<style>
	.career-timeline {
		position: relative;
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	.plate-scroller {
		overflow-x: auto;
		overflow-y: hidden;
		scrollbar-width: thin;
		scrollbar-color: var(--color-border) transparent;
	}

	/* The plate draws at its natural width; the pinned lane key travels in it. */
	.plate-row {
		display: flex;
		align-items: flex-start;
		width: max-content;
	}

	.timeline-svg {
		display: block;
		flex: none;
		margin-inline-start: calc(-1 * var(--key-width));
	}

	/* Pinned over the plot's own key column: same text, opaque ground. */
	.lane-keys {
		display: block;
		flex: none;
		position: sticky;
		left: 0;
		z-index: 1;
	}

	.lane-keys-ground {
		fill: var(--color-background);
	}

	.present-rule {
		stroke: var(--color-accent);
		stroke-width: var(--rule-hairline);
	}

	.present-label {
		fill: var(--color-accent);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-medium);
		letter-spacing: var(--tracking-label);
	}

	.axis-line,
	.tick-line {
		stroke: var(--color-border);
	}

	.tick-label {
		fill: var(--color-text-light);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		font-variant-numeric: tabular-nums;
		letter-spacing: var(--tracking-figures);
	}

	/* Hairlines separate the lanes — the house separator, not a zebra fill. */
	.lane-rule,
	.key-rule {
		stroke: var(--color-hairline);
		stroke-width: var(--rule-hairline);
	}

	.lane-label {
		fill: var(--color-text-light);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-medium);
		letter-spacing: var(--tracking-label);
	}

	/* The stamp under the key: a real count, the only ornament allowed. */
	.lane-count {
		fill: var(--color-text-muted);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-variant-numeric: tabular-nums;
		letter-spacing: var(--tracking-figures);
	}

	.mark {
		cursor: pointer;
		outline: none;
	}

	.mark-hit {
		fill: transparent;
		stroke: none;
		pointer-events: all;
	}

	.timeline-bar,
	.timeline-point {
		fill: var(--_mark-colour, var(--color-accent));
		/* A ground-coloured ring keeps overlapping marks legible. */
		stroke: var(--color-background);
		stroke-width: var(--border-width-medium);
		pointer-events: none;
		transition: stroke var(--duration-fast) var(--ease-out);
	}

	.mark.hovered .timeline-bar,
	.mark.hovered .timeline-point {
		stroke: var(--color-text-emphasis);
	}

	.mark.selected .timeline-bar,
	.mark.selected .timeline-point {
		stroke: var(--color-accent);
	}

	.mark:focus-visible .mark-hit {
		stroke: var(--color-accent);
		stroke-width: var(--border-width-medium);
	}

	/* Key to the mark forms */
	.timeline-key {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-sm) var(--space-xl);
		padding-top: var(--space-md);
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	.key-item {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.key-mark {
		display: block;
		fill: var(--color-primary);
	}

	.key-label {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-light);
		text-transform: uppercase;
		letter-spacing: var(--tracking-label);
	}

	.key-note {
		font-family: var(--font-family-serif);
		font-style: italic;
		font-size: var(--font-size-sm);
		color: var(--color-text-light);
	}

	.scroll-note {
		margin: 0;
	}

	/* Empty state */
	.empty-state p {
		color: var(--color-text-muted);
	}

	.empty-state {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 200px;
	}

	@media (--md-down) {
		.timeline-key {
			gap: var(--space-2) var(--space-md);
		}
	}

	/* Paper does not scroll: the whole plate is scaled to the sheet, with the
	   lane names it carries itself in place of the pinned copy. */
	@media print {
		.plate-scroller {
			overflow: visible;
		}

		.plate-row {
			width: 100%;
		}

		.lane-keys,
		.scroll-note {
			display: none;
		}

		.timeline-svg {
			flex: 0 1 auto;
			width: 100%;
			height: auto;
			margin-inline-start: 0;
		}
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.timeline-bar,
		.timeline-point {
			transition: none !important;
		}
	}
</style>
