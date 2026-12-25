<!--
StackedYearBars — a count per year, stacked by type, as inline SVG.

It replaces the last ECharts plate, and with it the canvas library, its
lifecycle hook and the colour bridge canvas needed. It is drawn the way the
network plates are: declarative SVG from pure maths (`stackedColumns.ts`,
`chartAxis.ts`), every mark a real element, colours resolved from the tokens
so the PNG export carries them, and the tooltip a flat `NetworkTooltip`.

What it keeps from the canvas chart:
  - one fixed hue per type (`colorMap`), seven at most, the rest folded into
    a quiet-ink "Other" (`planStackSeries`);
  - a 1px cut of ground between stacked segments, so a stack reads as blocks;
  - forthcoming years in outline: the hue names the type, the missing fill
    says the work has not appeared;
  - pattern fills on demand, so no series is told apart by hue alone;
  - a tooltip per year, now also reachable from the keyboard: each year's
    column is a focusable mark whose label reads the whole stack;
  - PNG download.
What it adds: each year's total printed over its column where there is room,
so the plate states its figures rather than hiding them behind a hover.
-->
<script lang="ts">
	import { getResolvedChartColors, resolveColor } from '#lib/utils/chartColorUtils.ts';
	import { downloadSvgAsImage } from '#lib/utils/chartActions.ts';
	import { describeStack } from '#lib/utils/chartDescriptions.ts';
	import { valueAxis } from '#lib/utils/chartAxis.ts';
	import {
		planStackSeries,
		seriesTotals,
		stackColumns,
		yearLabelStep,
		type StackColumn
	} from '#lib/utils/stackedColumns.ts';
	import ChartToolbar from './ChartToolbar.svelte';
	import NetworkTooltip, { type TooltipContent } from './NetworkTooltip.svelte';
	import '#styles/components/network-viz.css';

	let {
		data,
		keys,
		colorMap = undefined,
		measure,
		itemSingular = 'item',
		itemPlural = 'items',
		forthcomingAfter = undefined,
		filename = 'stacked-bars'
	}: {
		/** One row per year, oldest first: `year` and a count per key. */
		data: Array<Record<string, number>>;
		/** The count columns of each row, which are also the legend labels. */
		keys: string[];
		/** Key → colour token (`var(--sys-viz-N)`); see `planStackSeries`. */
		colorMap?: Record<string, string>;
		/** What the stack counts, for the accessible description. */
		measure: string;
		itemSingular?: string;
		itemPlural?: string;
		/** The last year that has happened; later columns are drawn in outline. */
		forthcomingAfter?: number;
		filename?: string;
	} = $props();

	const uid = $props.id();

	let plotArea = $state<HTMLDivElement>(undefined!);
	let svgEl = $state<SVGSVGElement>(undefined!);
	let width = $state(0);
	let height = $state(0);
	let showDecal = $state(false);

	// --- Model ---------------------------------------------------------------
	const series = $derived(planStackSeries(keys, colorMap));
	const columns = $derived(stackColumns(data, series, forthcomingAfter));
	const maxTotal = $derived(Math.max(0, ...columns.map((c) => c.total)));

	// --- Colours: resolved, so an exported PNG carries them ------------------
	const colors = $derived(getResolvedChartColors());
	const ground = $derived.by(() => {
		void colors.currentTheme;
		return resolveColor('var(--color-background)');
	});
	const seriesColor = $derived.by(() => {
		void colors.currentTheme;
		return new Map(
			series.map((s) => [s.key, s.color ? resolveColor(s.color) : colors.textLight] as const)
		);
	});
	const colorOf = (key: string) => seriesColor.get(key) ?? colors.textLight;

	/**
	 * Pattern fills for the decal toggle: the series' own hue cut by lines of
	 * ground, the angle and the spacing varying by series so eight series get
	 * eight textures.
	 */
	const PATTERNS = [
		{ angle: 45, gap: 5 },
		{ angle: -45, gap: 5 },
		{ angle: 0, gap: 5 },
		{ angle: 90, gap: 5 },
		{ angle: 45, gap: 9 },
		{ angle: -45, gap: 9 },
		{ angle: 0, gap: 9 },
		{ angle: 90, gap: 9 }
	];
	const patternId = (index: number) => `${uid}-pattern-${index}`;
	const indexOf = $derived(new Map(series.map((s, i) => [s.key, i] as const)));
	const fillOf = (key: string) =>
		showDecal ? `url(#${patternId(indexOf.get(key) ?? 0)})` : colorOf(key);

	// --- Geometry --------------------------------------------------------------
	const fontSize = $derived(width > 0 && width < 480 ? 10 : 11);
	/** A four-figure mono label and its air: the advance is ~0.62em. */
	const yearLabelWidth = $derived(fontSize * 0.62 * 4 + 10);
	const margin = $derived({ top: fontSize + 10, right: 8, bottom: fontSize + 14 });

	const axis = $derived.by(() => {
		const plotHeight = Math.max(1, height - margin.top - margin.bottom);
		return valueAxis(maxTotal, Math.max(2, Math.floor(plotHeight / 48)));
	});
	/** Room for the longest tick label on the left. */
	const left = $derived(String(axis.max).length * fontSize * 0.62 + 10);
	const plot = $derived({
		x: left,
		y: margin.top,
		width: Math.max(1, width - left - margin.right),
		height: Math.max(1, height - margin.top - margin.bottom)
	});
	const pitch = $derived(columns.length > 0 ? plot.width / columns.length : plot.width);
	const barWidth = $derived(Math.min(28, pitch * 0.72));
	const labelStep = $derived(yearLabelStep(pitch, yearLabelWidth));
	/** Totals are printed over the columns when a column has room for three figures. */
	const showTotals = $derived(pitch >= fontSize * 0.62 * 3 + 4);

	const yOf = (value: number) => plot.y + plot.height * (1 - value / axis.max);
	const xOf = (index: number) => plot.x + index * pitch + (pitch - barWidth) / 2;

	// --- Reading: the year under the pointer or the focus ----------------------
	let active = $state<number | null>(null);
	let tooltip = $state<{ content: TooltipContent; x: number; y: number } | null>(null);

	const noun = (n: number) => (n === 1 ? itemSingular : itemPlural);

	function yearTitle(column: StackColumn): string {
		return column.forthcoming ? `${column.year} (forthcoming)` : String(column.year);
	}

	function stackLines(column: StackColumn): string[] {
		// Top down, as the column reads.
		return [...column.segments].reverse().map((s) => `${s.key}: ${s.value}`);
	}

	function columnLabel(column: StackColumn): string {
		const head = `${yearTitle(column)}: ${column.total} ${noun(column.total)}`;
		return column.segments.length > 0 ? `${head}. ${stackLines(column).join(', ')}.` : `${head}.`;
	}

	function show(index: number, event: PointerEvent | FocusEvent) {
		const column = columns[index];
		if (!column || !plotArea) return;
		active = index;
		const rect = plotArea.getBoundingClientRect();
		// The SVG fills the plate area from its origin, so plot coordinates are
		// area coordinates.
		const x = 'clientX' in event ? event.clientX - rect.left : xOf(index) + barWidth / 2;
		const y = 'clientY' in event ? event.clientY - rect.top : yOf(column.total);
		tooltip = {
			content: {
				title: yearTitle(column),
				meta: `Total: ${column.total} ${noun(column.total)}`,
				lines: stackLines(column)
			},
			x,
			y
		};
	}

	function clear() {
		active = null;
		tooltip = null;
	}

	const description = $derived(
		describeStack(
			measure,
			columns.map((c) => ({ label: String(c.year), value: c.total })),
			seriesTotals(columns, series),
			{ singular: itemSingular, plural: itemPlural }
		)
	);

	function handleDownload() {
		if (svgEl) void downloadSvgAsImage(svgEl, filename, ground);
	}
</script>

<div class="viz-plate">
	<ChartToolbar onDownload={handleDownload} bind:showDecal />

	<div
		class="viz-plate-area viz-plate-area--fixed"
		bind:this={plotArea}
		bind:clientWidth={width}
		bind:clientHeight={height}
	>
		{#if width > 0 && height > 0}
			<svg
				bind:this={svgEl}
				class="stack-svg"
				viewBox="0 0 {width} {height}"
				{width}
				{height}
				role="group"
				aria-label={description}
			>
				<defs>
					{#each series as s, i (s.key)}
						{const p = $derived(PATTERNS[i % PATTERNS.length]!)}
						<pattern
							id={patternId(i)}
							width={p.gap}
							height={p.gap}
							patternUnits="userSpaceOnUse"
							patternTransform="rotate({p.angle})"
						>
							<rect width={p.gap} height={p.gap} fill={colorOf(s.key)} />
							<line x1="0" y1="0" x2="0" y2={p.gap} stroke={ground} stroke-width="1.5" />
						</pattern>
					{/each}
				</defs>

				<!-- Value rules: hairlines at each tick, the zero rule in ink. -->
				<g class="stack-axis" font-family={colors.fontFamily} font-size={fontSize}>
					{#each axis.ticks as tick (tick)}
						{const y = $derived(yOf(tick))}
						<line
							x1={plot.x}
							x2={plot.x + plot.width}
							y1={y}
							y2={y}
							stroke={tick === 0 ? colors.text : colors.border}
							stroke-width="1"
							shape-rendering="crispEdges"
						/>
						<text
							x={plot.x - 6}
							{y}
							text-anchor="end"
							dominant-baseline="middle"
							fill={colors.textLight}
						>
							{tick}
						</text>
					{/each}
				</g>

				<!-- The columns. A 1px cut of ground under each segment keeps the
				     stack reading as blocks; forthcoming years are outlined. -->
				<g class="stack-columns">
					{#each columns as column, i (column.year)}
						<g class={['stack-column', { 'stack-column--dim': active !== null && active !== i }]}>
							{#each column.segments as segment (segment.key)}
								{const top = $derived(yOf(segment.end))}
								{const h = $derived(Math.max(0.5, yOf(segment.start) - top - 1))}
								{#if column.forthcoming}
									<rect
										x={xOf(i) + 0.5}
										y={top + 0.5}
										width={Math.max(0, barWidth - 1)}
										height={Math.max(0, h - 1)}
										fill="none"
										stroke={colorOf(segment.key)}
										stroke-width="1"
									/>
								{:else}
									<rect x={xOf(i)} y={top} width={barWidth} height={h} fill={fillOf(segment.key)} />
								{/if}
							{/each}
							{#if showTotals && column.total > 0}
								<text
									class="stack-total"
									x={xOf(i) + barWidth / 2}
									y={yOf(column.total) - 4}
									text-anchor="middle"
									fill={colors.text}
									font-family={colors.fontFamily}
									font-size={fontSize}
								>
									{column.total}
								</text>
							{/if}
						</g>
					{/each}
				</g>

				<!-- Year labels, on round years when not every year has room. -->
				<g class="stack-years" font-family={colors.fontFamily} font-size={fontSize}>
					{#each columns as column, i (column.year)}
						{#if column.year % labelStep === 0}
							<text
								x={xOf(i) + barWidth / 2}
								y={plot.y + plot.height + fontSize + 6}
								text-anchor="middle"
								fill={column.forthcoming ? colors.textLight : colors.text}
							>
								{column.year}
							</text>
						{/if}
					{/each}
				</g>

				<!-- One focusable mark per year: the whole column's height, so the
				     pointer finds a short column as easily as a tall one. -->
				<g class="stack-hits">
					{#each columns as column, i (column.year)}
						<!-- A focusable graphic that reveals its description on focus is the
						     documented SVG pattern; role="button" would be a lie here. -->
						<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
						<rect
							class="stack-hit"
							x={plot.x + i * pitch}
							y={plot.y}
							width={pitch}
							height={plot.height}
							fill="transparent"
							tabindex="0"
							role="img"
							aria-label={columnLabel(column)}
							onpointerenter={(e) => show(i, e)}
							onpointermove={(e) => show(i, e)}
							onpointerleave={clear}
							onfocus={(e) => show(i, e)}
							onblur={clear}
						/>
					{/each}
				</g>
			</svg>
		{/if}

		{#if tooltip}
			<NetworkTooltip content={tooltip.content} x={tooltip.x} y={tooltip.y} />
		{/if}
	</div>

	<div class="viz-legend">
		{#each series as s, i (s.key)}
			<span class="viz-legend-entry">
				<svg class="stack-swatch" viewBox="0 0 12 12" aria-hidden="true">
					<rect
						width="12"
						height="12"
						fill={showDecal ? `url(#${patternId(i)})` : colorOf(s.key)}
					/>
				</svg>
				{s.key}
			</span>
		{/each}
		{#if columns.some((c) => c.forthcoming)}
			<span class="viz-legend-entry">
				<span class="stack-swatch stack-swatch--outline" aria-hidden="true"></span>
				Forthcoming
			</span>
		{/if}
	</div>
</div>

<style>
	.stack-svg {
		display: block;
		overflow: visible;
	}

	.stack-column {
		transition: opacity var(--duration-fast) var(--ease-out);
	}

	.stack-column--dim {
		opacity: 0.35;
	}

	.stack-hit {
		cursor: default;
	}

	.stack-hit:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
	}

	.stack-swatch {
		width: var(--space-3);
		height: var(--space-3);
		flex: none;
	}

	.stack-swatch--outline {
		box-sizing: border-box;
		border: var(--border-width-thin) solid var(--color-text-light);
	}

	@media (--reduced-motion) {
		.stack-column {
			transition: none;
		}
	}

	/* The drawing carries the size it had on screen. A sheet is narrower, and cut
	 * off the last years: scale it to the plate instead. */
	@media print {
		.stack-svg {
			width: 100%;
			height: 100%;
		}
	}
</style>
