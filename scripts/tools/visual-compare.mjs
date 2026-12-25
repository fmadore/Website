/**
 * Compares how two builds of the site look, page by page: the safety net for a
 * change to a shared style, whose effect on the other pages nobody opens.
 *
 *   npm run compare:visual                     # this tree against origin/main
 *   npm run compare:visual -- --base-ref HEAD  # against the last commit
 *   npm run compare:visual -- --base <dir>     # against a build already made
 *   npm run compare:visual -- --only cv,home   # some of the pages listed below
 *
 * `build/` (or `--head <dir>`) is the head and must exist: `npm run build` first. Unless `--base`
 * names a build, the base ref is checked out in a temporary git worktree and
 * built there. The result is `visual-report/index.html` (gitignored): for each
 * changed view, before, after, and the difference in red. `--strict` exits 1
 * when anything changed.
 *
 * There are no committed baselines on purpose. Screenshots differ between
 * operating systems, and the site's content changes weekly, so a stored set
 * would be stale more often than right. Both builds are photographed by the
 * same browser in the same run instead, which leaves only what the change did.
 * For the same reason the CI job reports and never fails: most differences are
 * intended, and a person has to look.
 */
import { spawn, execFileSync, execSync } from 'node:child_process';
import { appendFile, mkdir, mkdtemp, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { optionValue } from '../lib/cli-args.mjs';
import { diffImages } from '../lib/image-diff.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'visual-report');
const require = createRequire(import.meta.url);

/** One page per layout, plus the pages with styling of their own. */
const PAGES = [
	['home', '/'],
	['publications', '/publications'],
	['publication', '/publications/religious-activism-campuses'],
	['talks', '/conference-activity'],
	['talk', '/communications/ai-archives-humanistica-2025'],
	['activities', '/activities'],
	['digital-humanities', '/digital-humanities'],
	['research-project', '/research/religious-activism-campuses-togo-benin'],
	['search', '/search?q=togo'],
	['cv', '/cv'],
	['charts', '/publications/visualisations'],
	['style-guide', '/style-guide']
];
const VIEWS = [
	{ name: 'desktop', theme: 'light', viewport: { width: 1280, height: 900 } },
	{ name: 'desktop-dark', theme: 'dark', viewport: { width: 1280, height: 900 } },
	{ name: 'phone', theme: 'light', viewport: { width: 390, height: 844 }, hasTouch: true }
];
const CONCURRENCY = 4;
/** Below this share of a page, a difference is antialiasing. */
const NOISE = 0.00002;
/** Up to this share a difference is photographed again before it is believed. */
const DOUBTFUL = 0.1;
const ATTEMPTS = 3;

/** `serve` on a free port, started by path so it is our own child and dies with us. */
async function startServer(directory) {
	const port = await new Promise((done, fail) => {
		const probe = createServer();
		probe.once('error', fail);
		probe.listen(0, () => {
			const { port: free } = probe.address();
			probe.close(() => done(free));
		});
	});
	const pkg = require.resolve('serve/package.json');
	const main = join(dirname(pkg), require(pkg).bin.serve);
	const child = spawn(
		process.execPath,
		[main, directory, '--listen', String(port), '--no-port-switching'],
		{ stdio: 'ignore' }
	);
	const origin = `http://localhost:${port}`;
	for (let attempt = 0; attempt < 60; attempt++) {
		try {
			if ((await fetch(origin)).ok) return { origin, stop: () => child.kill() };
		} catch {
			// Not listening yet.
		}
		await new Promise((done) => setTimeout(done, 250));
	}
	child.kill();
	throw new Error(`serve did not answer for ${directory}`);
}

/** Builds a git ref in a temporary worktree; the caller removes it. */
async function buildRef(ref) {
	const directory = await mkdtemp(join(tmpdir(), 'visual-base-'));
	const tree = join(directory, 'tree');
	const git = (...args) => execFileSync('git', args, { cwd: ROOT, stdio: 'inherit' });
	const cleanUp = async () => {
		git('worktree', 'remove', '--force', tree);
		await rm(directory, { recursive: true, force: true });
	};
	git('worktree', 'add', '--detach', tree, ref);
	try {
		// The installed packages are shared: a branch that changes a dependency is
		// compared with its own versions, which is close enough for a look.
		await symlink(join(ROOT, 'node_modules'), join(tree, 'node_modules'), 'junction');
		// One string through a shell: npm is a script on Windows, which only a
		// shell runs, and Node deprecates passing one a list of arguments.
		execSync('npm run build', { cwd: tree, stdio: ['ignore', 'ignore', 'inherit'] });
	} catch (error) {
		await cleanUp();
		throw error;
	}
	return { directory: join(tree, 'build'), cleanUp };
}

/** Resolves once the markup has stopped changing for a moment (charts, late chunks). */
function settled(page) {
	return page.evaluate(
		() =>
			new Promise((done) => {
				const quiet = 500;
				const observer = new MutationObserver(() => {
					clearTimeout(timer);
					timer = setTimeout(finish, quiet);
				});
				const finish = () => {
					clearTimeout(limit);
					observer.disconnect();
					done();
				};
				const limit = setTimeout(finish, 5_000);
				let timer = setTimeout(finish, quiet);
				observer.observe(document.body, { childList: true, subtree: true, attributes: true });
			})
	);
}

/** A full-page screenshot, or null when this build has no such page. */
async function photograph(browser, origin, path, view) {
	const context = await browser.newContext({
		viewport: view.viewport,
		hasTouch: view.hasTouch ?? false,
		colorScheme: view.theme,
		reducedMotion: 'reduce',
		serviceWorkers: 'block'
	});
	try {
		// Nothing outside the build: embeds and map tiles change on their own.
		await context.route(
			(url) => url.origin !== origin,
			(route) => route.abort()
		);
		const page = await context.newPage();
		const response = await page.goto(origin + path, { waitUntil: 'load' });
		if (!response || response.status() === 404) return null;
		await page.locator('html[data-app-ready="true"]').waitFor({ timeout: 15_000 });
		// Lazy images load when reached, so walk the page once before the picture.
		await page.evaluate(async () => {
			for (let y = 0; y < document.body.scrollHeight; y += innerHeight) {
				scrollTo(0, y);
				await new Promise((done) => setTimeout(done, 40));
			}
			scrollTo(0, 0);
			await document.fonts.ready;
		});
		await page.waitForLoadState('networkidle');
		// A map is drawn once it comes near the viewport; do not catch it half-way.
		await page
			.getByText('Loading map…')
			.first()
			.waitFor({ state: 'detached', timeout: 10_000 })
			.catch(() => {});
		await settled(page);
		return await page.screenshot({
			fullPage: true,
			animations: 'disabled',
			caret: 'hide',
			// A map without its tiles is a frame around an error, not a picture.
			mask: [page.locator('.maplibregl-map')]
		});
	} finally {
		await context.close();
	}
}

async function rawPixels(png) {
	const { data, info } = await sharp(png)
		.removeAlpha()
		.toColourspace('srgb')
		.raw()
		.toBuffer({ resolveWithObject: true });
	return { data, width: info.width, height: info.height };
}

const percent = (share) => (share < 0.0001 ? '<0.01%' : `${(share * 100).toFixed(2)}%`);

async function compare(browser, origins, [name, path], view) {
	const id = `${name}-${view.name}`;
	let before, after, compared;
	// A chart caught between two sizes differs once; a real change differs every
	// time. So a small difference has to show up in every attempt.
	for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
		[before, after] = await Promise.all(
			origins.map((origin) => photograph(browser, origin, path, view))
		);
		if (!before || !after) break;
		compared = diffImages(await rawPixels(before), await rawPixels(after));
		if (compared.share <= NOISE || compared.share > DOUBTFUL) break;
	}
	const result = { id, path, view: view.name };
	if (!after) return { ...result, state: before ? 'missing' : 'absent' };
	await writeFile(join(OUT, `${id}-after.png`), after);
	if (!before) return { ...result, state: 'new' };

	const { share, firstRow, diff, width, height } = compared;
	if (share <= NOISE) {
		await rm(join(OUT, `${id}-after.png`));
		return { ...result, state: 'same' };
	}
	await writeFile(join(OUT, `${id}-before.png`), before);
	await sharp(diff, { raw: { width, height, channels: 3 } })
		.png({ palette: true })
		.toFile(join(OUT, `${id}-diff.png`));
	return { ...result, state: 'changed', share, firstRow };
}

const STATES = {
	changed: 'Changed',
	missing: 'Page no longer ships',
	new: 'New page'
};

const describe = (result) =>
	result.state === 'changed'
		? `${percent(result.share)} of the page, from ${result.firstRow} px down`
		: STATES[result.state];

function reportHtml(results) {
	const picture = (result, kind) =>
		`<figure><figcaption>${kind}</figcaption><a href="${result.id}-${kind}.png"><img src="${result.id}-${kind}.png" alt="${result.id}, ${kind}" loading="lazy"></a></figure>`;
	const sections = results.map((result) => {
		const kinds =
			result.state === 'changed'
				? ['before', 'after', 'diff']
				: result.state === 'new'
					? ['after']
					: [];
		return `<section><h2>${result.id}</h2><p><code>${result.path}</code> ${describe(result)}</p><div>${kinds.map((kind) => picture(result, kind)).join('')}</div></section>`;
	});
	return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Visual comparison</title>
<style>body{font:15px/1.5 system-ui;margin:2rem}section{border-top:3px solid;margin-top:2rem}section>div{display:grid;grid-template-columns:repeat(3,1fr);gap:1rem}figure{margin:0}img{width:100%;border:1px solid #999}</style>
<h1>Visual comparison</h1><p>${results.length} view(s) differ.</p>${sections.join('\n')}</html>`;
}

function summaryMarkdown(results, total) {
	if (results.length === 0) return `### Visual comparison\n\nAll ${total} views look the same.\n`;
	return [
		'### Visual comparison',
		'',
		`${results.length} of ${total} views differ from the base. Before, after and difference are in the \`visual-report\` artifact.`,
		'',
		'| Page | View | Difference |',
		'| --- | --- | --- |',
		...results.map((result) => `| ${result.path} | ${result.view} | ${describe(result)} |`),
		''
	].join('\n');
}

async function main() {
	const args = process.argv.slice(2);
	const head = resolve(optionValue(args, 'head') ?? join(ROOT, 'build'));
	await stat(join(head, 'index.html')).catch(() => {
		throw new Error('No build to compare: run `npm run build` first.');
	});

	const given = optionValue(args, 'base');
	const base = given
		? { directory: resolve(given), cleanUp: async () => {} }
		: await buildRef(optionValue(args, 'base-ref') ?? 'origin/main');

	await rm(OUT, { recursive: true, force: true });
	await mkdir(OUT, { recursive: true });

	const servers = [];
	let browser;
	const results = [];
	try {
		servers.push(await startServer(base.directory), await startServer(head));
		browser = await chromium.launch(
			process.env.PLAYWRIGHT_CHROMIUM_PATH
				? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH }
				: {}
		);
		const origins = servers.map((server) => server.origin);
		const only = optionValue(args, 'only')?.split(',');
		const pages = only ? PAGES.filter(([name]) => only.includes(name)) : PAGES;
		const jobs = pages.flatMap((page) => VIEWS.map((view) => [page, view]));
		const next = async () => {
			for (let job = jobs.shift(); job; job = jobs.shift()) {
				results.push(await compare(browser, origins, ...job));
			}
		};
		await Promise.all(Array.from({ length: CONCURRENCY }, next));
	} finally {
		await browser?.close();
		for (const server of servers) server.stop();
		await base.cleanUp();
	}

	const differing = results
		.filter((result) => result.state !== 'same' && result.state !== 'absent')
		.sort((a, b) => a.id.localeCompare(b.id));
	const summary = summaryMarkdown(differing, results.length);
	await writeFile(join(OUT, 'index.html'), reportHtml(differing));
	if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
	console.log(summary);
	const absent = results.filter((result) => result.state === 'absent');
	if (absent.length > 0) {
		// A renamed record would otherwise drop out of the comparison unnoticed.
		throw new Error(
			`Neither build has ${[...new Set(absent.map(({ path }) => path))].join(', ')}: update PAGES.`
		);
	}
	if (args.includes('--strict') && differing.length > 0) process.exitCode = 1;
}

await main();
