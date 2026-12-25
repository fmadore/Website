/**
 * Pure layout maths for the network graphs, kept out of the Svelte component
 * so it can be unit-tested alongside `networkAggregation.ts`.
 *
 * Given a `SelectedGraph` from `networkAggregation.selectGraph()`, this module
 * supplies the geometry in two independently testable steps:
 *
 *   computeNetworkLayout() a settled d3-force layout + deconflicted labels
 *   fitTransform()         the translate/scale that sits the result in the box
 *
 * It is the only module that pulls in d3-force, so the component imports it
 * dynamically and the force code stays in the lazy `d3-interactive` chunk.
 *
 * Two properties matter more here than in a typical force graph, and both are
 * deliberate:
 *
 * 1. **Determinism.** An archive should draw the same map on every visit.
 *    d3-force seeds node positions on a phyllotaxis spiral (already stable for
 *    a stable node order), but its forces call `Math.random()` to jiggle
 *    coincident points. `simulation.randomSource()` swaps that for a seeded
 *    PRNG, so the whole layout is a pure function of its input.
 *
 * 2. **Settled, not animated.** The simulation is ticked to convergence here
 *    and the component renders the final positions once. Nothing moves on
 *    screen — the register is print, not app (see `.impeccable.md`).
 */
import {
	forceCollide,
	forceLink,
	forceManyBody,
	forceSimulation,
	forceX,
	forceY,
	type SimulationLinkDatum,
	type SimulationNodeDatum
} from 'd3-force';
import {
	abbreviateUniversity,
	truncateLabel,
	type NetworkEdge,
	type NetworkEdgeKind,
	type NetworkNode,
	type SelectedGraph
} from '#lib/utils/networkAggregation.ts';

/** The plate's own margin around the fitted map, in screen pixels. */
const FIT_PADDING = 12;

/** A node kept by `selectGraph`, with the radius the layout will draw it at. */
export interface LaidOutNode extends NetworkNode {
	x: number;
	y: number;
	r: number;
	label: PlacedLabel;
}

/** Where a node's label goes, or `show: false` when nothing fitted. */
export interface PlacedLabel {
	text: string;
	/** Absolute position of the text anchor, in layout units. */
	x: number;
	y: number;
	anchor: 'start' | 'middle' | 'end';
	show: boolean;
}

export interface NetworkLayout {
	nodes: LaidOutNode[];
	edges: NetworkEdge[];
	/** What the plate shows once fitted, in layout units: the discs in its middle, every label inside. */
	bounds: Bounds;
	/** The size to set a label at, in layout units: `fontSize` once fitted. */
	labelSize: number;
}

export interface Bounds {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

/** Node radius in layout units. Area — not radius — tracks the weight. */
export function nodeRadius(
	weight: number,
	maxWeight: number,
	isCenter: boolean,
	isMobile: boolean
): number {
	if (isCenter) return isMobile ? 26 : 34;
	const min = isMobile ? 7 : 9;
	const max = isMobile ? 18 : 24;
	const t = Math.sqrt(Math.max(0, weight) / Math.max(1, maxWeight));
	return min + (max - min) * Math.min(1, t);
}

/**
 * Deterministic 32-bit PRNG (mulberry32). Handed to d3-force via
 * `randomSource` so no part of the layout depends on `Math.random()`.
 */
export function seededRandom(seed: number = 0x9e3779b9): () => number {
	let a = seed >>> 0;
	return function random(): number {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Approximate advance width of monospace text, used when no canvas exists. */
export function approximateTextWidth(text: string, fontSize: number): number {
	// Spline Sans Mono's advance is ~0.6em; every glyph is the same width.
	return text.length * fontSize * 0.6;
}

export interface LayoutOptions {
	width: number;
	height: number;
	/** A strip on the left kept for the zoom column, as in `fitTransform`. */
	insetLeft?: number;
	/** The top right-hand corner the plate's buttons cover, in screen pixels. */
	corner?: { width: number; height: number };
	isMobile?: boolean;
	/** The size a label is read at, in screen pixels, however far the map shrinks to fit. */
	fontSize?: number;
	/** Longest label rendered before truncation is attempted. */
	maxLabelChars?: number;
	/**
	 * Cap on how many nodes are labelled at all: on a narrow viewport, fewer
	 * labels leave the map room to be read. Unlabelled nodes keep their tooltip
	 * and their aria-label.
	 */
	maxLabels?: number;
	/** Injected so the component can measure with a real font. */
	measureText?: (text: string, fontSize: number) => number;
	/** Simulation ticks. 400 settles these graph sizes comfortably. */
	ticks?: number;
	seed?: number;
}

type SimNode = SimulationNodeDatum & { id: string; r: number; kind: NetworkNode['kind'] };
type SimLink = SimulationLinkDatum<SimNode> & { kind: NetworkEdgeKind; tie: number };

/**
 * The tie an edge pulls with: its `strength` when the builder shared large
 * items out (see `NetworkEdge.strength`), else its count.
 */
export function edgeTie(edge: Pick<NetworkEdge, 'weight' | 'strength'>): number {
	return edge.strength ?? edge.weight;
}

/**
 * Run the force layout to convergence and place the labels.
 *
 * The centre node (when there is one) is pinned to the middle: it is attached
 * to every other node by construction, so letting it float only smears the
 * whole graph around without encoding anything.
 */
export function computeNetworkLayout(
	selected: SelectedGraph,
	options: LayoutOptions
): NetworkLayout {
	const {
		width,
		height,
		insetLeft = 0,
		corner = { width: 0, height: 0 },
		isMobile = false,
		fontSize = isMobile ? 10 : 12,
		maxLabelChars = isMobile ? SHORT_LABEL_CHARS : 32,
		maxLabels = isMobile ? 12 : Infinity,
		measureText = approximateTextWidth,
		ticks = 400,
		seed
	} = options;

	const { nodes, edges, maxWeight } = selected;
	if (nodes.length === 0) {
		return {
			nodes: [],
			edges: [],
			bounds: { minX: 0, minY: 0, maxX: width, maxY: height },
			labelSize: fontSize
		};
	}

	const simNodes: SimNode[] = nodes.map((node) => ({
		id: node.id,
		kind: node.kind,
		r: nodeRadius(node.weight, maxWeight, node.kind === 'center', isMobile)
	}));
	const byId = new Map(simNodes.map((n) => [n.id, n]));

	// Only edges whose endpoints both survived selection reach this far, but
	// guard anyway — forceLink throws on an unresolvable node id.
	const simLinks: SimLink[] = edges
		.filter((e) => byId.has(e.source) && byId.has(e.target))
		.map((e) => ({ source: e.source, target: e.target, kind: e.kind, tie: edgeTie(e) }));

	const center = simNodes.find((n) => n.kind === 'center');
	if (center) {
		center.fx = width / 2;
		center.fy = height / 2;
	}

	const base = Math.min(width, height) / (isMobile ? 3.2 : 3.8);
	const random = seededRandom(seed);

	const simulation = forceSimulation(simNodes)
		.randomSource(random)
		.force(
			'link',
			forceLink<SimNode, SimLink>(simLinks)
				.id((d) => d.id)
				// Heavier ties sit closer together — the distance encodes the
				// weight, so the edge width isn't carrying it alone. A tie below
				// one (a pair from a large shared event) pulls in proportion, so
				// one workshop's clique cannot collapse the plate around itself.
				.distance((l) => base / (1 + Math.log1p(l.tie) * 0.45))
				.strength((l) => (l.kind === 'direct' ? 0.35 : 0.12) * Math.min(1, l.tie))
		)
		.force('charge', forceManyBody<SimNode>().strength(isMobile ? -260 : -420))
		// Centring is split into two axes, the pull along the longer one weakened
		// by the container's aspect ratio, so the cloud takes the shape of the box
		// it lives in. A plain forceCenter pulls equally and leaves a wide plate
		// with big empty margins either side, and a phone's with them above and
		// below.
		.force('x', forceX<SimNode>(width / 2).strength(0.07 / Math.max(1, width / height)))
		.force('y', forceY<SimNode>(height / 2).strength(0.07 / Math.max(1, height / width)))
		// The +6 keeps a hairline of ground between adjacent discs.
		.force('collide', forceCollide<SimNode>((d) => d.r + 6).iterations(4))
		.stop();

	for (let i = 0; i < ticks; i++) simulation.tick();

	const positioned = simNodes.map((sim, index) => ({
		node: nodes[index]!,
		x: sim.x ?? width / 2,
		y: sim.y ?? height / 2,
		r: sim.r
	}));

	// The discs settle the scale, and the labels are set to it: a map shrunk to
	// fit would shrink its names with it, to 5px on a phone. So a label is placed
	// at the size that reads as `fontSize` once fitted, inside the box the discs
	// leave, and one with no clear room there gives way.
	const discs = discBounds(positioned);
	const { k } = fitTransform(discs, width, height, FIT_PADDING, insetLeft);
	const labelSize = fontSize / k;
	const bounds = fittedBox(discs, k, width - insetLeft, height);
	const labels = placeLabels(positioned, {
		fontSize: labelSize,
		unit: 1 / k,
		bounds,
		corner,
		maxLabelChars,
		maxLabels,
		measureText
	});

	const laidOut: LaidOutNode[] = positioned.map((p, i) => ({
		...p.node,
		x: p.x,
		y: p.y,
		r: p.r,
		label: labels[i]!
	}));

	return { nodes: laidOut, edges, bounds, labelSize };
}

/** Bounding box over the discs alone. */
function discBounds(nodes: { x: number; y: number; r: number }[]): Bounds {
	return {
		minX: Math.min(...nodes.map((n) => n.x - n.r)),
		minY: Math.min(...nodes.map((n) => n.y - n.r)),
		maxX: Math.max(...nodes.map((n) => n.x + n.r)),
		maxY: Math.max(...nodes.map((n) => n.y + n.r))
	};
}

/** What the plate shows at scale `k` with the discs in its middle, in layout units. */
function fittedBox(discs: Bounds, k: number, width: number, height: number): Bounds {
	const halfWidth = (width - FIT_PADDING * 2) / k / 2;
	const halfHeight = (height - FIT_PADDING * 2) / k / 2;
	const x = (discs.minX + discs.maxX) / 2;
	const y = (discs.minY + discs.maxY) / 2;
	return { minX: x - halfWidth, minY: y - halfHeight, maxX: x + halfWidth, maxY: y + halfHeight };
}

interface Rect {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
	return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

function rectInside(rect: Rect, bounds: Bounds): boolean {
	return (
		rect.x0 >= bounds.minX &&
		rect.y0 >= bounds.minY &&
		rect.x1 <= bounds.maxX &&
		rect.y1 <= bounds.maxY
	);
}

/** From a disc's edge to the nearest point of a rectangle; negative where they overlap. */
function discToRect(disc: { x: number; y: number; r: number }, rect: Rect): number {
	const dx = Math.max(rect.x0 - disc.x, 0, disc.x - rect.x1);
	const dy = Math.max(rect.y0 - disc.y, 0, disc.y - rect.y1);
	return Math.hypot(dx, dy) - disc.r;
}

/** The length a name is cut to on a phone, and wherever the whole of it finds no room. */
const SHORT_LABEL_CHARS = 18;

/**
 * Where a name may stand around its disc, best first: beside it, above or below,
 * then the four corners (a point on a printed map is offered the same eight).
 */
const SLOTS = [
	[1, 0],
	[-1, 0],
	[0, -1],
	[0, 1],
	[Math.SQRT1_2, -Math.SQRT1_2],
	[Math.SQRT1_2, Math.SQRT1_2],
	[-Math.SQRT1_2, -Math.SQRT1_2],
	[-Math.SQRT1_2, Math.SQRT1_2]
] as const;

/**
 * Greedy label placement: important nodes claim a slot first, and anything
 * that cannot find a clear one goes unlabelled rather than being printed on
 * top of a neighbour. This is the single biggest legibility win over the
 * ECharts `graph` series, which has no label-collision handling at all.
 *
 * Each node is offered the eight slots of `SLOTS`, then the same eight further
 * out. A slot has to lie inside the plate, and no other disc may be nearer to
 * the name than its own. The centre node is always labelled — it is the subject
 * of the diagram — and claims its slot before anyone else.
 */
function placeLabels(
	positioned: { node: NetworkNode; x: number; y: number; r: number }[],
	options: {
		/** In layout units, like everything here. */
		fontSize: number;
		/** One screen pixel, in layout units. */
		unit: number;
		/** The part of the plane the plate shows. */
		bounds: Bounds;
		/** The part of that its buttons cover, in screen pixels from the plate's corner. */
		corner: { width: number; height: number };
		maxLabelChars: number;
		maxLabels: number;
		measureText: (text: string, fontSize: number) => number;
	}
): PlacedLabel[] {
	const { fontSize, unit, bounds, corner, maxLabelChars, maxLabels, measureText } = options;
	const gap = 6 * unit;
	// Horizontal breathing room, so two labels side by side stay distinct.
	const padX = 4 * unit;

	const labels: PlacedLabel[] = new Array(positioned.length);
	// The buttons' corner is taken before any label is placed.
	const claimed: Rect[] = [
		{
			x0: bounds.maxX + (FIT_PADDING - corner.width) * unit,
			y0: bounds.minY - FIT_PADDING * unit,
			x1: bounds.maxX + FIT_PADDING * unit,
			y1: bounds.minY + (corner.height - FIT_PADDING) * unit
		}
	];

	/**
	 * Candidate slot `slot` (see `SLOTS`) pushed `offset` beyond the node's edge.
	 * Trying successively larger offsets is what lets a hub in a crowded middle
	 * reach past its neighbours to clear space — with only the near ring, the
	 * heaviest nodes systematically lose their labels to the discs packed around
	 * them, which is precisely backwards.
	 */
	const candidateRect = (
		p: { x: number; y: number; r: number },
		text: string,
		[dx, dy]: readonly [number, number],
		offset: number
	): { rect: Rect; ink: Rect; label: Omit<PlacedLabel, 'show'> } => {
		const w = measureText(text, fontSize);
		const x = p.x + dx * (p.r + offset);
		// Beside its disc, the baseline sits slightly below the centre line, so the
		// text looks vertically centred against it rather than hanging off it.
		const y =
			dy === 0 ? p.y + fontSize * 0.34 : p.y + dy * (p.r + offset) + (dy > 0 ? fontSize * 0.8 : 0);
		const left = dx > 0 ? x : dx < 0 ? x - w : x - w / 2;
		return {
			// What it reserves: the whole line, ascender to descender, padded at the
			// sides. Two names packed tighter than this read as touching.
			rect: {
				x0: left - padX,
				y0: y - fontSize * 0.92,
				x1: left + w + padX,
				y1: y + fontSize * 0.24
			},
			// What is seen of it, cap height to descender, for its distance to a disc.
			ink: { x0: left, y0: y - fontSize * 0.74, x1: left + w, y1: y + fontSize * 0.2 },
			label: { text, x, y, anchor: dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle' }
		};
	};

	const offsets = [gap, gap + fontSize * 1.4, gap + fontSize * 2.8];

	// `lead` is how much further than its own every other disc has to be: on each
	// ring first a gap the eye sees, then none (a pixel's difference is not seen),
	// before the next ring out is tried.
	const passes = offsets.flatMap((offset) => [gap, -unit].map((lead) => ({ offset, lead })));

	// Centre first, then heaviest first: the nodes a reader looks for get the
	// clean slots, and the tail is what goes unlabelled.
	const order = positioned
		.map((p, index) => ({ p, index }))
		.sort(
			(a, b) =>
				Number(b.p.node.kind === 'center') - Number(a.p.node.kind === 'center') ||
				b.p.node.weight - a.p.node.weight ||
				a.p.node.id.localeCompare(b.p.node.id)
		);

	// `maxLabelChars` is a hard cap on what is drawn, not a fallback: a long name
	// is shortened even when it happens to have room, so one entry cannot crowd
	// out its neighbours. And one map has one spelling: where a name has to give
	// up "University" for "Univ.", they all do.
	const spelled = positioned.map((p) => truncateLabel(p.node.id, maxLabelChars));
	const texts = spelled.some((text) => text.includes('Univ.'))
		? positioned.map((p) => truncateLabel(abbreviateUniversity(p.node.id), maxLabelChars))
		: spelled;

	let shown = 0;

	for (const { p, index } of order) {
		const text = texts[index]!;
		const isCenter = p.node.kind === 'center';

		let placed: PlacedLabel | null = null;
		// The near-right slot, used when a label must be drawn regardless.
		const fallback: PlacedLabel = { ...candidateRect(p, text, SLOTS[0], gap).label, show: true };

		// Past the cap, only the centre still gets a label. `order` is
		// weight-descending, so the budget is spent on the heaviest nodes.
		const overBudget = shown >= maxLabels && !isCenter;

		// Where the whole name finds no room it is offered cut short, so that a heavy
		// node in a crowded middle is named rather than its lighter neighbours only.
		const short = truncateLabel(text, SHORT_LABEL_CHARS);
		const sameSpelling = short.includes('Univ.') === text.includes('Univ.');
		const tries = sameSpelling && short !== text ? [text, short] : [text];

		search: for (const { offset, lead } of overBudget ? [] : passes) {
			for (const attempt of tries) {
				for (const slot of SLOTS) {
					const { rect, ink, label } = candidateRect(p, attempt, slot, offset);
					if (!rectInside(rect, bounds) || claimed.some((c) => rectsOverlap(c, rect))) continue;

					const reach = discToRect(p, ink) + lead;
					if (positioned.some((other) => other !== p && discToRect(other, ink) < reach)) continue;

					claimed.push(rect);
					placed = { ...label, show: true };
					break search;
				}
			}
		}

		// The centre is never dropped — it is the subject of the diagram — and it
		// claims its slot so nobody else lands on top of it. Everyone else yields.
		if (placed) {
			labels[index] = placed;
			shown++;
		} else if (isCenter) {
			labels[index] = fallback;
			claimed.push(candidateRect(p, text, SLOTS[0], gap).rect);
			shown++;
		} else {
			labels[index] = { ...fallback, show: false };
		}
	}

	return labels;
}

export interface FitTransform {
	x: number;
	y: number;
	k: number;
}

/**
 * The transform that sits `bounds` inside a `width`×`height` box with `padding`
 * to spare. Capped at k = 1 so a sparse graph is never blown up past its
 * nominal size — it only ever shrinks to fit.
 *
 * `insetLeft` reserves a strip on the left for chrome drawn over the plate
 * (the zoom column), so the fitted view never puts a label under a button.
 */
export function fitTransform(
	bounds: Bounds,
	width: number,
	height: number,
	padding: number = FIT_PADDING,
	insetLeft: number = 0
): FitTransform {
	const inset = Math.max(0, Math.min(insetLeft, width / 2));
	const contentWidth = Math.max(1, bounds.maxX - bounds.minX);
	const contentHeight = Math.max(1, bounds.maxY - bounds.minY);
	const k = Math.min(
		1,
		(width - inset - padding * 2) / contentWidth,
		(height - padding * 2) / contentHeight
	);
	return {
		k,
		x: inset + (width - inset) / 2 - ((bounds.minX + bounds.maxX) / 2) * k,
		y: height / 2 - ((bounds.minY + bounds.maxY) / 2) * k
	};
}
