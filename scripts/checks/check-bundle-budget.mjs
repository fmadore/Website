/**
 * Bundle budget guard.
 *
 * D3, MapLibre and jsPDF are deliberately code-split (see
 * `build.rolldownOptions.output.codeSplitting` in vite.config.ts) because each is
 * enormous and each is needed on exactly one or two pages. Nothing currently
 * enforces that: a stray top-level `import { … } from 'maplibre-gl'` in a shared
 * component would silently pull a megabyte into the code every visitor downloads,
 * and every existing test would still pass. This script is the tripwire.
 *
 * It answers two questions from the Vite client manifest, which records the
 * static (`imports`) and dynamic (`dynamicImports`) edges separately:
 *
 *   1. Is any heavy library reachable through STATIC imports from the app
 *      entry or from a route? Static reachability is what forces a download
 *      before the page can render; a dynamic edge is the whole point of the
 *      split and is fine.
 *   2. Has the shared entry bundle — the JS every page pays for, whatever it
 *      is — grown past its budget?
 *
 * and, read off each chunk's sourcemap, whether a route follows a chunk group
 * the wrong way (section 4), whether the app shell carries a dataset (section
 * 5), and whether a route downloads a site module it never imports (section 6).
 *
 * Heavy chunks are identified by content signature rather than by filename,
 * because output filenames are content-hashed and the codeSplitting group names never
 * reach disk.
 *
 * Usage:
 *   node scripts/checks/check-bundle-budget.mjs
 *
 * Exit code 1 on a budget breach, a static leak, or a heavy library no chunk
 * matches any more. The three sourcemap checks are skipped when the maps are
 * not there, except under CI, where that is a failure: they run straight after
 * the build, so missing maps mean the checks have silently stopped checking.
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { env, exit } from 'node:process';
import {
	staticGraph as walkGraph,
	pageRoots,
	graphBytes,
	datasetSources
} from '../lib/bundle-graph.mjs';
import { sourceClosure } from '../lib/source-graph.mjs';

const MANIFEST = '.svelte-kit/output/client/.vite/manifest.json';
const BUILD_DIR = 'build';

/**
 * Ceiling for the JS every visitor downloads before anything renders: the app
 * entry, the Kit runtime, and their shared chunks. Measured at 103 KiB when
 * this guard was written; the headroom absorbs ordinary growth while still
 * catching a heavy library landing in the shared graph.
 */
const ENTRY_BUDGET_KIB = 140;

/**
 * Ceiling for the JS a visitor downloads for any single route, entry included.
 * The heaviest route measured 698 KiB when this guard was written — mostly the
 * publication and communication datasets, not libraries. The budget is set
 * above that to catch a step change rather than to police ordinary growth.
 * Lowered from 850 once /cv/timeline stopped shipping the datasets; the
 * heaviest route is now /style-guide at 564 KiB.
 */
const ROUTE_BUDGET_KIB = 700;

/**
 * Signatures that identify a heavy library inside a minified chunk. Matched
 * against chunk contents because the emitted filenames are content hashes and
 * the codeSplitting group names never reach disk.
 */
const HEAVY = [
	{ name: 'MapLibre', re: /maplibregl-attrib|maplibregl-canvas|MapLibre GL JS/ },
	{ name: 'jsPDF', re: /jsPDF|jspdf/ }
];

/**
 * A chunk must be at least this big before a signature match counts.
 *
 * Without the floor the check fires on *wrappers*: the lazy-loading module that
 * names `maplibre-gl` in a dynamic import specifier, and component code that
 * references a `maplibregl-*` CSS class, both match while containing none of
 * the library. Those measured 4 KiB and 60 KiB here; the implementations are
 * 1004 KiB (MapLibre) and 390 KiB (jsPDF), so the floor
 * separates a mention from a payload with room to spare.
 *
 * D3 is deliberately absent from `HEAVY`. Its chunks are genuinely small — the
 * d3-core split measures 49 KiB — so no floor can tell a D3 payload from a
 * component that merely imports a scale, and a rule that cannot fire without
 * false positives is worse than none. D3 growth is caught by the route budget
 * below instead. Rather than loosen this, add a signature only when it is
 * verified to match the implementation and nothing else.
 */
const HEAVY_FLOOR_KIB = 150;

if (!existsSync(MANIFEST)) {
	console.error(`[bundle-budget] No manifest at ${MANIFEST}. Run \`npm run build\` first.`);
	exit(1);
}

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));

const APP_ENTRY = '.svelte-kit/generated/build/client-optimized/app.js';
const KIT_ENTRY = 'node_modules/@sveltejs/kit/src/runtime/client/entry.js';

/** Walk only STATIC import edges — dynamic ones are the split working as designed. */
const staticGraph = (...roots) => walkGraph(manifest, ...roots);

const sizeOf = (file) => {
	const path = `${BUILD_DIR}/${file}`;
	if (!existsSync(path)) throw new Error('Missing emitted bundle: ' + path);
	return statSync(path).size;
};

const problems = [];

/** Report a sourcemap check that had no sourcemaps to read. */
const skipped = (check) => {
	if (env.CI) {
		problems.push(
			`The ${check} check found no sourcemaps beside the chunks, so it checked nothing. Run it before they are stripped, and keep \`build.sourcemap\` on in vite.config.ts.`
		);
	}
	return `[bundle-budget] ${check}: SKIPPED — no sourcemaps beside the chunks (they are stripped before the Pages upload; run this straight after \`npm run build\`)`;
};

// --- 1. Shared entry budget ------------------------------------------------

const entryKeys = staticGraph(APP_ENTRY, KIT_ENTRY);
let entryBytes = 0;
for (const key of entryKeys) {
	const file = manifest[key]?.file;
	if (file?.endsWith('.js')) entryBytes += sizeOf(file);
}
const entryKiB = entryBytes / 1024;

console.log(
	`[bundle-budget] shared entry JS: ${entryKiB.toFixed(1)} KiB / ${ENTRY_BUDGET_KIB} KiB budget (${entryKeys.size} chunks)`
);
if (entryKiB > ENTRY_BUDGET_KIB) {
	problems.push(
		`Shared entry JS is ${entryKiB.toFixed(1)} KiB, over the ${ENTRY_BUDGET_KIB} KiB budget. Either something heavy became a static import, or the budget needs a deliberate, reviewed raise in scripts/checks/check-bundle-budget.mjs.`
	);
}

// --- 2. Heavy libraries must never be statically reachable -----------------

/** Cache chunk contents: route graphs overlap heavily. */
const signatureCache = new Map();
function heavyLibsIn(file) {
	if (!signatureCache.has(file)) {
		const path = `${BUILD_DIR}/${file}`;
		const bytes = sizeOf(file);
		const libs =
			bytes / 1024 < HEAVY_FLOOR_KIB
				? [] // too small to be a library implementation — a mention at most
				: HEAVY.filter(({ re }) => re.test(readFileSync(path, 'utf8'))).map(({ name }) => name);
		signatureCache.set(file, libs);
	}
	return signatureCache.get(file);
}

/** Every route node, plus the app shell, is an entry point a visitor can land on. */
const routeKeys = Object.keys(manifest).filter((k) =>
	/^\.svelte-kit\/generated\/build\/client-optimized\/nodes\/\d+\.js$/.test(k)
);

for (const root of [APP_ENTRY, KIT_ENTRY, ...routeKeys]) {
	for (const key of staticGraph(root)) {
		const file = manifest[key]?.file;
		if (!file?.endsWith('.js')) continue;
		for (const lib of heavyLibsIn(file)) {
			problems.push(
				`${lib} is statically reachable from ${manifest[root]?.name ?? root} via ${file}. It must be dynamically imported so only the pages that use it pay for it.`
			);
		}
	}
}

// A signature that matches nothing guards nothing: a library that renames the
// string it was known by would walk into the shell unseen.
const emitted = new Set(Object.values(manifest).map((chunk) => chunk.file));
const recognised = new Set(
	[...emitted].filter((file) => file?.endsWith('.js')).flatMap((file) => heavyLibsIn(file))
);
for (const { name } of HEAVY) {
	if (!recognised.has(name)) {
		problems.push(
			`No chunk over ${HEAVY_FLOOR_KIB} KiB matches the signature for ${name}. If the library was removed, drop it from HEAVY in scripts/checks/check-bundle-budget.mjs; if its code changed, update the signature.`
		);
	}
}

const { manifest: serverManifest } =
	await import('../../.svelte-kit/output/server/manifest-full.js');
const pages = serverManifest.routes
	.filter((route) => route.page)
	.map((route) => ({
		name: route.id,
		roots: pageRoots(route.page, '.svelte-kit/generated/build/client-optimized/nodes')
	}));
if (!pages.length) throw new Error('No pages found in server manifest');

// --- 3. Per-route weight ---------------------------------------------------

let heaviestRoute = { name: null, kib: 0 };
for (const { name, roots } of pages) {
	const bytes = graphBytes(manifest, staticGraph(APP_ENTRY, KIT_ENTRY, ...roots), sizeOf);
	const kib = bytes / 1024;
	if (kib > heaviestRoute.kib) heaviestRoute = { name, kib };
	if (kib > ROUTE_BUDGET_KIB) {
		problems.push(
			`Route ${name} statically loads ${kib.toFixed(1)} KiB, over the ${ROUTE_BUDGET_KIB} KiB budget.`
		);
	}
}

console.log(
	`[bundle-budget] heaviest route: ${heaviestRoute.name} at ${heaviestRoute.kib.toFixed(1)} KiB / ${ROUTE_BUDGET_KIB} KiB budget`
);

// --- 4. Chunk-group direction: a route must not follow a leaf into a chunk --

/**
 * Splitting a library by what each page needs only works while the groups
 * depend on each other in the intended direction, and that direction is decided
 * by which group captures a shared leaf first — a fact no test could read off
 * the config. `/cv/timeline` draws a static SVG with `scaleTime`; for a while
 * it also downloaded `d3-force`, `d3-zoom`, `d3-selection` and `d3-drag`,
 * because `d3-transition` (interactive) had captured `d3-color`, and
 * `d3-scale → d3-interpolate → d3-color` then walked the timeline into the
 * interactive chunk. Nothing failed: the route budget absorbed 58 KiB.
 *
 * So the direction is asserted here, per route, by package rather than by
 * chunk name — the codeSplitting group names never reach disk. See D3_LEAVES
 * in vite.config.ts for the fix this guards.
 */
const FORBIDDEN_PACKAGES = [
	{
		source: 'src/routes/cv/timeline/+page.svelte',
		packages: ['d3-force', 'd3-zoom', 'd3-selection'],
		why: 'the timeline needs `scaleTime` and nothing else; these are the lazily-loaded network graph’s. Check the d3 group priorities in vite.config.ts.'
	}
];

/** Route source file → the generated client node key the manifest uses. */
const NODE_DIR = '.svelte-kit/generated/build/client-optimized/nodes';
function nodeKeyFor(source) {
	for (const key of routeKeys) {
		const file = `${NODE_DIR}/${key.slice(key.lastIndexOf('/') + 1)}`;
		if (!existsSync(file)) continue;
		if (readFileSync(file, 'utf8').includes(source)) return key;
	}
	return null;
}

/**
 * The source modules a chunk was built from, read off its sourcemap — or null
 * when the map is absent (they are stripped before the Pages upload).
 */
const sourceCache = new Map();
function sourcesIn(file) {
	if (!sourceCache.has(file)) {
		const mapPath = `${BUILD_DIR}/${file}.map`;
		sourceCache.set(
			file,
			existsSync(mapPath) ? (JSON.parse(readFileSync(mapPath, 'utf8')).sources ?? []) : null
		);
	}
	return sourceCache.get(file);
}

/**
 * Which node_modules packages a chunk was built from, read off its sourcemap.
 * Exact where a content signature would be a guess — and the reason the `HEAVY`
 * list above cannot police D3 by signature at all.
 */
function packagesIn(file) {
	const packages = new Set();
	for (const source of sourcesIn(file) ?? []) {
		const match = /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(source.replace(/\\/g, '/'));
		if (match) packages.add(match[1]);
	}
	return packages;
}

let mapsSeen = 0;
for (const { source, packages, why } of FORBIDDEN_PACKAGES) {
	const node = nodeKeyFor(source);
	if (!node) {
		problems.push(
			`No client node found for ${source}. The route moved or was removed; update FORBIDDEN_PACKAGES in scripts/checks/check-bundle-budget.mjs.`
		);
		continue;
	}
	const found = new Set();
	for (const key of staticGraph(
		APP_ENTRY,
		KIT_ENTRY,
		...(pages.find((page) => page.roots.includes(node))?.roots ?? [node])
	)) {
		const file = manifest[key]?.file;
		if (!file?.endsWith('.js')) continue;
		const inChunk = packagesIn(file);
		if (inChunk.size > 0) mapsSeen += 1;
		for (const pkg of packages) if (inChunk.has(pkg)) found.add(pkg);
	}
	if (found.size > 0) {
		problems.push(`Route ${source} statically loads ${[...found].sort().join(', ')} — ${why}`);
	}
}

console.log(
	mapsSeen > 0
		? `[bundle-budget] chunk-group direction: checked ${FORBIDDEN_PACKAGES.length} route(s) against their sourcemaps`
		: skipped('chunk-group direction')
);

// --- 5. The shell carries no dataset ---------------------------------------

/**
 * The app entry and the root layout are paid for on every page, so a dataset
 * reached from them is a dataset every visitor downloads — and, since each
 * category index validates its records as it loads, parses — whatever page
 * they asked for. That happened silently: `SEO.svelte` imports the generic
 * JSON-LD factories, which also built the home page's Person schema out of
 * the education, languages and affiliations datasets, so all three rode in
 * the root layout's chunk on every route. The route budget above could not
 * notice ~17 KiB of source; only reading the chunk's own sources can.
 */
const ROOT_LAYOUT = `${NODE_DIR}/0.js`;
let shellMapsSeen = 0;
const shellDatasets = new Set();
for (const key of staticGraph(APP_ENTRY, KIT_ENTRY, ROOT_LAYOUT)) {
	const file = manifest[key]?.file;
	if (!file?.endsWith('.js')) continue;
	const sources = sourcesIn(file);
	if (!sources) continue;
	shellMapsSeen += 1;
	for (const dataset of datasetSources(sources)) shellDatasets.add(dataset);
}
if (shellDatasets.size > 0) {
	problems.push(
		`The app shell (entry + root layout) statically loads ${shellDatasets.size} dataset module(s): ${[...shellDatasets].sort().join(', ')}. Every page pays for them; import the dataset from the route (or a \`#lib/server\` module) that needs it.`
	);
}
console.log(
	shellMapsSeen > 0
		? `[bundle-budget] shell datasets: ${shellDatasets.size} dataset module(s) in the entry + root layout`
		: skipped('shell datasets')
);

// --- 6. No passengers ------------------------------------------------------

/**
 * A passenger is a site module that rides in a chunk a route loads without the
 * route ever importing it: the chunk grouping put it beside something the
 * route does need. The `shared` group's merge threshold made them — 17 KiB of
 * minified JS per route on average, the chart and network utilities on
 * /teaching among them — and it made them silently, because the page still
 * works and the budgets above absorb a few KiB. With the threshold at 0 a
 * chunk holds exactly the modules one set of routes shares, so there should be
 * none; any that appears names a grouping change to undo, not a budget to
 * raise. A route's imports are read from its source (scripts/lib/
 * source-graph.mjs), static edges only, from the route files Kit's generated
 * client nodes point at.
 */
const nodeSources = (key) =>
	[...readFileSync(key, 'utf8').matchAll(/"(?:\.\.\/)+(src\/[^"]+)"/g)].map((m) => resolve(m[1]));
let passengerMapsSeen = 0;
for (const { name, roots } of pages) {
	const imported = sourceClosure(roots.flatMap(nodeSources));
	const passengers = new Set();
	for (const key of staticGraph(APP_ENTRY, KIT_ENTRY, ...roots)) {
		const file = manifest[key]?.file;
		if (!file?.endsWith('.js')) continue;
		const sources = sourcesIn(file);
		if (!sources) continue;
		passengerMapsSeen += 1;
		for (const source of sources) {
			// Repo modules only: the relative path climbs to the root and enters
			// `src/` directly, where a package's own src/ sits under node_modules.
			const module = source.replace(/\\/g, '/').replace(/^(\.\.\/)+/, '');
			if (/^src\/.+\.(ts|js|svelte)$/.test(module) && !imported.has(module)) {
				passengers.add(module);
			}
		}
	}
	if (passengers.size > 0) {
		problems.push(
			`Route ${name} downloads ${passengers.size} module(s) it never imports: ${[...passengers].sort().join(', ')}. A chunk group merged them beside code the route does need — check the \`shared\` group in vite.config.ts (entriesAwareMergeThreshold must stay 0).`
		);
	}
}
console.log(
	passengerMapsSeen > 0
		? `[bundle-budget] passengers: checked ${pages.length} routes' chunks against their source imports`
		: skipped('passengers')
);

// --- Report ----------------------------------------------------------------

if (problems.length) {
	console.error('\n[bundle-budget] FAIL\n');
	// A single leak surfaces once per route that reaches it; report each once.
	for (const problem of [...new Set(problems)]) console.error(`  - ${problem}`);
	console.error('');
	exit(1);
}

console.log('[bundle-budget] OK — no heavy library is statically reachable.');
