import { test, expect, ready } from './fixtures';

/**
 * Smoke tests: confirm the key prerendered routes load and render their core
 * content. Intentionally light — guards against build/route regressions
 * without coupling to copy or markup details.
 */

test('home page loads with the author name', async ({ page }) => {
	await page.goto('/');
	await ready(page);
	await expect(page).toHaveTitle(/Frédérick Madore/i);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('main list pages load with a top-level heading', async ({ page }) => {
	// Note: the communications list lives at /conference-activity; /communications
	// only has detail routes (/communications/[id]).
	for (const path of ['/publications', '/conference-activity', '/activities']) {
		const response = await page.goto(path);
		await ready(page);
		expect(response?.status(), `${path} should respond 200`).toBe(200);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	}
});

test('visualisation pages render each network view and its controls', async ({ page }) => {
	// Three encodings, each chosen for its data: a ranked arc ledger for the
	// egocentric networks, a seriated matrix for the co-occurrence corpora, and
	// a force graph only where spatial clustering is the actual question.
	const cases = [
		{
			path: '/publications/visualisations',
			heading: 'Author collaboration network',
			mark: 'svg.arc-svg .arc-row'
		},
		{
			path: '/publications/visualisations',
			heading: 'Keyword co-occurrence matrix',
			mark: 'svg.matrix-svg .matrix-cell'
		},
		{
			path: '/conference-activity/visualisations',
			heading: 'Co-presenter network',
			mark: 'svg.arc-svg .arc-row'
		},
		{
			path: '/conference-activity/visualisations',
			heading: 'Institution network',
			mark: 'svg.network-svg .nodes .node'
		}
	];
	for (const { path, heading, mark } of cases) {
		await page.goto(path);
		await ready(page);
		const section = page.locator('section').filter({ hasText: heading }).first();
		await section.scrollIntoViewIfNeeded();

		// Inline SVG (never a canvas), so every mark is a real element.
		await expect(section.locator(mark).first()).toBeVisible({ timeout: 15_000 });

		const search = section.locator('.network-controls .search-input');
		await expect(search).toBeVisible({ timeout: 15_000 });
		await search.fill('a');
		await expect(search).toHaveValue('a');
	}
});

test('the arc diagram ranks collaborators and omits the centre', async ({ page }) => {
	// The egocentric centre is joined to everyone by construction, so it is not
	// a data point — dropping it is the whole reason this is not a node-link map.
	await page.goto('/publications/visualisations');
	await ready(page);
	const section = page
		.locator('section')
		.filter({ hasText: 'Author collaboration network' })
		.first();
	await section.scrollIntoViewIfNeeded();

	const counts = await section
		.locator('svg.arc-svg .arc-row .arc-count')
		.evaluateAll((els) => els.map((e) => Number(e.textContent)));
	expect(counts.length).toBeGreaterThan(3);
	// Ranked, heaviest first.
	expect([...counts].sort((a, b) => b - a)).toEqual(counts);

	const names = await section
		.locator('svg.arc-svg .arc-row .arc-name')
		.evaluateAll((els) => els.map((e) => e.textContent?.trim()));
	expect(names).not.toContain('Frédérick Madore');

	// Arcs join collaborators to each other, not to a hub.
	await expect(section.locator('svg.arc-svg .arcs path').first()).toBeAttached();
});

test('the co-occurrence matrix renders a labelled, seriated grid', async ({ page }) => {
	await page.goto('/publications/visualisations');
	await ready(page);
	const section = page
		.locator('section')
		.filter({ hasText: 'Keyword co-occurrence matrix' })
		.first();
	await section.scrollIntoViewIfNeeded();

	// Both triangles are drawn, so either axis can be scanned.
	const cells = section.locator('svg.matrix-svg .matrix-cell');
	expect(await cells.count()).toBeGreaterThan(10);
	await expect(section.locator('svg.matrix-svg .matrix-label').first()).toBeVisible();

	// The accessible reading of a matrix is a table.
	await expect(section.locator('.sr-only table tbody tr').first()).toBeAttached();

	// Dispatch directly to a readable half-matrix cell. The SVG can be scaled
	// below a one-pixel physical hit area in headless browsers, making a
	// coordinate-based hover unreliable even though the handler is functional.
	const readableCell = section.locator('svg.matrix-svg .matrix-cell[tabindex="0"]').first();
	const tooltip = section.locator('.viz-tooltip');
	await expect(async () => {
		await readableCell.dispatchEvent('pointerenter', { clientX: 200, clientY: 200 });
		await expect(tooltip).toBeVisible({ timeout: 1_000 });
	}).toPass({ timeout: 15_000 });
	await expect(section.locator('svg.matrix-svg .matrix-label--hit').first()).toBeAttached();
});

test('the matrix draws the same grid on every load', async ({ page }) => {
	// Spectral seriation is deterministic: an archive should not reshuffle its
	// rows between visits.
	const read = async () => {
		await page.goto('/publications/visualisations');
		await ready(page);
		const section = page
			.locator('section')
			.filter({ hasText: 'Keyword co-occurrence matrix' })
			.first();
		await section.scrollIntoViewIfNeeded();
		await expect(section.locator('svg.matrix-svg .matrix-label').first()).toBeVisible();
		return section
			.locator('svg.matrix-svg .matrix-label')
			.evaluateAll((els) => els.map((e) => e.textContent).join('|'));
	};
	const first = await read();
	expect(first.length).toBeGreaterThan(0);
	expect(await read()).toBe(first);
});

test('the project matrix sets each project against its years and opens the work', async ({
	page
}) => {
	for (const index of ['/publications', '/conference-activity']) {
		await page.goto(`${index}/visualisations`);
		await ready(page);
		const section = page.locator('section#project-timeline');
		await section.scrollIntoViewIfNeeded();

		// A native table, not a canvas: a row per project, a column per year.
		const table = section.getByRole('table');
		await expect(table).toBeVisible();
		expect(await table.locator('tbody tr').count()).toBeGreaterThan(1);
		const years = await table
			.locator('thead th.matrix-year')
			.evaluateAll((ths) => ths.map((th) => Number.parseInt(th.textContent ?? '', 10)));
		// Every year from the first to the last, without a gap.
		expect(years.length).toBeGreaterThan(5);
		expect(years).toEqual(years.map((_, i) => years[0]! + i));
		// Some years sit under a recorded period's rule.
		expect(await table.locator('td.in-period').count()).toBeGreaterThan(0);

		// A figure opens the index filtered to its project and year.
		const href = await table.locator('a.count-fill').first().getAttribute('href');
		const query = new URL(href!, 'https://example.org/').searchParams;
		expect(query.get('project')).toBeTruthy();
		expect(query.get('year_min')).toBe(query.get('year_max'));
	}
});

test('tags by period set each tag against the periods of the record', async ({ page }) => {
	for (const index of ['/publications', '/conference-activity']) {
		await page.goto(`${index}/visualisations`);
		await ready(page);
		const section = page.locator('section#tags-by-period');
		await section.scrollIntoViewIfNeeded();

		const table = section.getByRole('table');
		await expect(table).toBeVisible();
		// Three periods in time order, each a span of years that follows the last.
		const spans = await table
			.locator('thead th.crosstab-col')
			.evaluateAll((ths) => ths.map((th) => (th.textContent ?? '').trim().split('–').map(Number)));
		expect(spans).toHaveLength(3);
		for (let i = 1; i < spans.length; i++) {
			expect(spans[i]![0]).toBe(spans[i - 1]!.at(-1)! + 1);
		}
		expect(await table.locator('tbody tr').count()).toBeGreaterThan(5);

		// A figure opens the index filtered to its tag and period.
		const href = await table.locator('a.count-fill').first().getAttribute('href');
		const query = new URL(href!, 'https://example.org/').searchParams;
		expect(query.get('tag')).toBeTruthy();
		expect(Number(query.get('year_max'))).toBeGreaterThanOrEqual(Number(query.get('year_min')));
	}
});

test('ranked bars print every count and link a key to its filtered index', async ({ page }) => {
	await page.goto('/conference-activity/visualisations');
	await ready(page);
	const section = page.locator('section#by-type');
	await section.scrollIntoViewIfNeeded();

	// An ordered list, not a canvas: every count is printed, largest first.
	const list = section.getByRole('list', { name: 'Talks by type' });
	await expect(list).toBeVisible();
	const counts = await list
		.locator('.proportion-meta')
		.evaluateAll((els) => els.map((e) => Number.parseInt(e.textContent ?? '', 10)));
	expect(counts.length).toBeGreaterThan(2);
	expect([...counts].sort((a, b) => b - a)).toEqual(counts);

	// A key opens the talks index filtered to that type.
	const href = await list.getByRole('link').first().getAttribute('href');
	expect(new URL(href!, 'https://example.org/').searchParams.get('type')).toBeTruthy();
});

test('countries studied and citations by work render on publication visualisations', async ({
	page
}) => {
	await page.goto('/publications/visualisations');
	await ready(page);

	const countries = page.locator('section#countries-studied');
	await countries.scrollIntoViewIfNeeded();
	const list = countries.getByRole('list', { name: 'Publications by country studied' });
	await expect(list).toBeVisible();
	const firstCountryHref = await list.getByRole('link').first().getAttribute('href');
	expect(
		new URL(firstCountryHref!, 'https://example.org/').searchParams.get('country')
	).toBeTruthy();

	const citations = page.locator('section#citations-by-work');
	await citations.scrollIntoViewIfNeeded();
	const table = citations.getByRole('table');
	await expect(table).toBeVisible();
	expect(await table.locator('tbody tr').count()).toBeGreaterThan(10);
	const firstWorkHref = await table.locator('a.count-row-link').first().getAttribute('href');
	expect(firstWorkHref).toMatch(/\/publications\/[^/]+$/);
});

test('searching a network dims marks without moving them', async ({ page }) => {
	// Regression guard for the ECharts behaviour this replaced: every option
	// change discarded the node positions and restarted the force simulation,
	// so the whole graph rescaled on each keystroke.
	await page.goto('/conference-activity/visualisations');
	await ready(page);
	const section = page.locator('section').filter({ hasText: 'Institution network' }).first();
	await section.scrollIntoViewIfNeeded();

	const positions = () =>
		section
			.locator('svg.network-svg .nodes circle')
			.evaluateAll((els) =>
				els.map((e) => `${e.getAttribute('cx')},${e.getAttribute('cy')}`).join('|')
			);

	await expect(section.locator('svg.network-svg .nodes circle').first()).toBeVisible({
		timeout: 15_000
	});
	const before = await positions();
	expect(before.length).toBeGreaterThan(0);

	await section.locator('.network-controls .search-input').fill('uni');
	await expect(section.locator('svg.network-svg .node--dim').first()).toBeAttached();
	expect(await positions()).toBe(before);
});

test('network marks are keyboard focusable', async ({ page }) => {
	// The canvas series this replaced could only be read via the sr-only list.
	await page.goto('/publications/visualisations');
	await ready(page);
	const section = page
		.locator('section')
		.filter({ hasText: 'Author collaboration network' })
		.first();
	await section.scrollIntoViewIfNeeded();

	const row = section.locator('svg.arc-svg .arc-row').first();
	await expect(row).toBeVisible();
	await expect(row).toHaveAttribute('tabindex', '0');
	await expect(row).toHaveAttribute('aria-label', /.+/);

	// The whole ledger is prerendered, so every assertion above is satisfied by
	// the static markup and none of them waits for hydration. A focus landing
	// before the handler is attached is lost for good — `focus` does not fire
	// again on an already-focused element — so retry through blur/refocus until
	// the page is live rather than racing it once.
	const tooltip = section.locator('.viz-tooltip');
	await expect(async () => {
		await row.blur();
		await row.focus();
		await expect(tooltip).toBeVisible({ timeout: 1_000 });
	}).toPass({ timeout: 15_000 });
});

test('rss.xml is served and is a well-formed feed', async ({ page, request }) => {
	const response = await request.get('/rss.xml');
	expect(response.status()).toBe(200);
	const xml = await response.text();
	// Parse in the browser (Node has no DOMParser); the page starts blank.
	const parsed = await page.evaluate((xmlText) => {
		const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
		return {
			hasParseError: doc.getElementsByTagName('parsererror').length > 0,
			root: doc.documentElement.nodeName,
			itemCount: doc.getElementsByTagName('item').length,
			channelTitle: doc.querySelector('channel > title')?.textContent ?? ''
		};
	}, xml);
	expect(parsed.hasParseError).toBe(false);
	expect(parsed.root).toBe('rss');
	expect(parsed.itemCount).toBeGreaterThanOrEqual(10);
	expect(parsed.channelTitle).toContain('Frédérick Madore');
});

test('publications/rss.xml is served and is a well-formed publications feed', async ({
	page,
	request
}) => {
	const response = await request.get('/publications/rss.xml');
	expect(response.status()).toBe(200);
	const xml = await response.text();
	const parsed = await page.evaluate((xmlText) => {
		const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
		return {
			hasParseError: doc.getElementsByTagName('parsererror').length > 0,
			root: doc.documentElement.nodeName,
			itemCount: doc.getElementsByTagName('item').length,
			channelTitle: doc.querySelector('channel > title')?.textContent ?? '',
			firstLink: doc.querySelector('item > link')?.textContent ?? ''
		};
	}, xml);
	expect(parsed.hasParseError).toBe(false);
	expect(parsed.root).toBe('rss');
	expect(parsed.itemCount).toBeGreaterThanOrEqual(10);
	expect(parsed.channelTitle).toContain('Publications');
	expect(parsed.firstLink).toContain('/publications/');
});

test('sitemap.xml is served and is a well-formed urlset', async ({ page, request }) => {
	const response = await request.get('/sitemap.xml');
	expect(response.status()).toBe(200);
	const xml = await response.text();
	const parsed = await page.evaluate((xmlText) => {
		const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
		const locs = Array.from(
			doc.getElementsByTagNameNS('http://www.sitemaps.org/schemas/sitemap/0.9', 'loc')
		).map((el) => el.textContent ?? '');
		return {
			hasParseError: doc.getElementsByTagName('parsererror').length > 0,
			root: doc.documentElement.nodeName,
			namespace: doc.documentElement.namespaceURI,
			lastmodCount: doc.getElementsByTagName('lastmod').length,
			urlCount: doc.getElementsByTagNameNS('http://www.sitemaps.org/schemas/sitemap/0.9', 'url')
				.length,
			firstLoc: locs[0] ?? ''
		};
	}, xml);
	expect(parsed.hasParseError).toBe(false);
	expect(parsed.root).toBe('urlset');
	expect(parsed.namespace).toBe('http://www.sitemaps.org/schemas/sitemap/0.9');
	// No modification metadata exists; event dates must never stand in for it.
	expect(parsed.lastmodCount).toBe(0);
	expect(parsed.urlCount).toBeGreaterThanOrEqual(50);
	expect(parsed.firstLoc).toContain('frederickmadore.com');
});

test('every top-level section path in the sitemap resolves (no advertised 404s)', async ({
	request
}) => {
	// Guards against a hardcoded sitemap entry with no matching route (e.g. a
	// /communications index that never existed — the list is /conference-activity).
	// Scoped to single-segment section paths, the hand-maintained ones where
	// this bug class lives; deeper [id] detail URLs are data-driven and valid
	// by construction (and covered by the JSON-LD detail test above).
	const response = await request.get('/sitemap.xml');
	const xml = await response.text();
	const paths = [...xml.matchAll(/<loc>https:\/\/www\.frederickmadore\.com([^<]*)<\/loc>/g)]
		.map((m) => m[1])
		.filter((p): p is string => !!p)
		.filter((p) => p !== '' && !p.endsWith('.xml') && p.split('/').filter(Boolean).length === 1);

	// Sanity: we actually collected the section paths, not an empty set.
	expect(paths.length).toBeGreaterThan(3);

	for (const path of paths) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect(res.status(), `${path} should not be a 404`).not.toBe(404);
	}
});

test('an unknown path renders the static 404 page', async ({ page }) => {
	const response = await page.goto('/publications/no-such-record');
	// `serve` (like GitHub Pages) responds with the prerendered 404.html and a
	// real 404 status. The content assertions are the primary guard in case a
	// different static server maps the error page to another status.
	expect(response?.status()).toBe(404);
	await expect(page).toHaveTitle(/Page not found/i);
	await expect(page.getByRole('heading', { level: 1 })).toContainText(/couldn.t be found/i);
	// The page says whose archive this is, echoes the path that failed, and
	// marks the index the URL was already inside as the way out. All three come
	// from static/404.html and its inline script, which the SvelteKit app never
	// boots to supply — src/routes/+error.svelte renders the same three for the
	// client-side case.
	await expect(page.locator('.wordmark')).toHaveText('Frédérick Madore');
	await expect(page.locator('#requested-path')).toHaveText('/publications/no-such-record');
	await expect(page.locator('.links a[aria-current="true"]')).toHaveText('Publications');
});

test('the static 404 page honours a stored theme choice', async ({ page }) => {
	// The app never boots here, so the page carries its own copy of app.html's
	// theme bootstrap; without it a reader on midnight is flashed a white page
	// by a typo.
	await page.goto('/this-page-does-not-exist');
	await page.evaluate(() => localStorage.setItem('theme', 'dark'));
	await page.goto('/this-page-does-not-exist');
	await expect(page.locator('html')).toHaveClass(/dark/);
});

test('the footer is a colophon: four groups, no controls', async ({ page }) => {
	await page.goto('/cv');
	await ready(page);
	const footer = page.locator('footer.site-footer');
	// Every string in the footer is a link or a record — there is no control
	// (the scroll-to-top button was removed: invisible in daylight, focusable
	// while transparent, and only reachable once the scrolling was done).
	await expect(footer.locator('button')).toHaveCount(0);
	await expect(footer.getByRole('heading', { level: 2 })).toHaveText([
		'Contact',
		'Academic',
		'Social',
		'The record'
	]);
	// The machine-readable exits are what a structured record owes its readers.
	for (const name of ['RSS feed', 'Sitemap', 'llms.txt', 'MCP server', 'Style guide']) {
		await expect(footer.getByRole('link', { name, exact: false })).toHaveCount(1);
	}
	// The postal address is a record to be read, not one six-line anchor.
	await expect(footer.locator('address a')).toHaveCount(1);
});

test('a publication detail page injects JSON-LD structured data', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	// Follow the first real publication item through to its detail page,
	// excluding the visualisations link which also lives under /publications/.
	const firstItem = page
		.locator('main a[href*="/publications/"]:not([href*="visualisations"])')
		.first();
	await firstItem.click();
	await expect(page).toHaveURL(/\/publications\/[^/]+$/);
	// At least one JSON-LD block (layout-level site schema + the page's own).
	const jsonLd = page.locator('script[type="application/ld+json"]');
	await expect(jsonLd.first()).toBeAttached({ timeout: 15_000 });
});

test('a co-authored talk credits everyone to reference managers and Google Scholar', async ({
	page
}) => {
	await page.goto('/communications/responsible-ai-access-mcp-server-2026');
	const contents = (name: string) =>
		page
			.locator(`meta[name="${name}"]`)
			.evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content')));
	const authors = await contents('citation_author');
	expect(authors.length).toBeGreaterThan(1);
	expect(authors).toContain('Madore, Frédérick');
	expect(await contents('citation_presenter')).toEqual(authors);
	expect(await contents('DC.creator')).toEqual(authors);
	const coins = new URLSearchParams((await page.locator('.Z3988').getAttribute('title'))!);
	expect(coins.getAll('rft.creator')).toEqual(authors);
});

test('the Content Security Policy allows no inline script but hashed ones', async ({
	page,
	request
}) => {
	const html = await (await request.get('/')).text();
	const policy = /<meta http-equiv="content-security-policy" content="([^"]+)"/i.exec(html)?.[1];
	expect(policy, 'a CSP <meta> on the prerendered page').toBeTruthy();
	const scriptSrc = policy!
		.split(';')
		.find((directive) => directive.trim().startsWith('script-src'));
	expect(scriptSrc).not.toContain("'unsafe-inline'");
	// Nor an inline event handler, which is what 'unsafe-hashes' would admit.
	expect(scriptSrc).not.toContain("'unsafe-hashes'");
	expect(scriptSrc).toMatch(/'sha256-[^']+'/);
	// The theme bootstrap is inline, so it only runs if its hash is in the policy.
	await page.goto('/');
	await ready(page);
	await expect(page.locator('html')).toHaveClass(/\b(light|dark)\b/);
});

test('citations in context quotes each citing work and filters by cited publication', async ({
	page
}) => {
	await page.goto('/publications/citations');
	await ready(page);
	await expect(page.getByRole('heading', { level: 1, name: 'Citations in context' })).toBeVisible();

	const quotes = page.locator('#citations blockquote');
	await expect(quotes.first()).toBeVisible();
	// Every quotation is marked with the language it is written in.
	const langs = await quotes.evaluateAll((els) => els.map((e) => e.getAttribute('lang')));
	expect(langs.every((lang) => /^[a-z]{2}$/.test(lang ?? ''))).toBe(true);

	// The cited-publication facet narrows the rows to the works quoting it, and
	// each row then shows only the passages that cite it.
	// The facet grid is closed until asked for.
	await page.getByRole('button', { name: /^More filters/ }).click();
	await page
		.getByRole('button', { name: /^Rivalités et collaborations/ })
		.first()
		.click();
	await expect(page).toHaveURL(/cited=/);
	const cites = page.locator('#citations .citation-cites');
	await expect(cites.first()).toBeVisible();
	const cited = await cites.allTextContents();
	expect(cited.every((line) => line.includes('Rivalités et collaborations'))).toBe(true);

	// A link shared before the facet had its own key (`?project=`) still
	// selects it.
	const legacy = new URL(page.url());
	const title = legacy.searchParams.get('cited')!;
	await page.goto(`/publications/citations?project=${encodeURIComponent(title)}`);
	await ready(page);
	await expect(cites.first()).toBeVisible();
	expect((await cites.allTextContents()).every((line) => line.includes(title.slice(0, 25)))).toBe(
		true
	);

	// A sentence citing two publications is quoted once, under both.
	await page.goto('/publications/citations?author=Abdoulaye+Sounaye');
	await ready(page);
	const entry = page
		.locator('#citations article')
		.filter({ hasText: 'Salafi Revolution in West Africa' });
	await expect(entry.getByText('The result of these developments')).toHaveCount(1);
	const both = entry.locator('.citation-cites').filter({ hasText: 'The New Vitality of Salafism' });
	await expect(both.getByRole('link')).toHaveCount(2);

	// What has not been read is counted, not named.
	await expect(page.getByRole('heading', { level: 2, name: 'Coverage' })).toBeVisible();
	await expect(page.locator('.coverage-figures').first()).toContainText(/\d+ not covered yet/);
});

test('the digital humanities index files applications apart, and the CV mirrors it', async ({
	page
}) => {
	await page.goto('/digital-humanities');
	await ready(page);
	const software = page.locator('section#software');
	await expect(
		software.getByRole('heading', { name: 'Software & applications', level: 2 })
	).toBeVisible();
	await expect(software.getByRole('link', { name: 'Kalamu', exact: true })).toBeVisible();
	// An application is printed once: in its section, not again in the catalogue.
	await expect(
		page.locator('section#projects').getByRole('link', { name: 'Kalamu', exact: true })
	).toHaveCount(0);

	// A method filter lists every record that uses it, applications included.
	await page.goto('/digital-humanities?skill=Whisper');
	await ready(page);
	await expect(page.locator('section#software')).toHaveCount(0);
	await expect(
		page.locator('section#projects').getByRole('link', { name: 'Kalamu', exact: true })
	).toBeVisible();

	// The record's front door is where the application is installed.
	await page.goto('/digital-humanities/kalamu');
	await ready(page);
	await expect(page.getByRole('link', { name: /Install from Microsoft Store/ })).toHaveAttribute(
		'href',
		'https://apps.microsoft.com/detail/9MXT5555BZ1H'
	);

	// Applications published in multiple stores surface each store button.
	await page.goto('/digital-humanities/live-translation');
	await ready(page);
	await expect(page.getByRole('link', { name: /Install from Microsoft Store/ })).toHaveAttribute(
		'href',
		'https://apps.microsoft.com/detail/9PFB8LR3RR9X'
	);
	await expect(page.getByRole('link', { name: /Install from Mac App Store/ })).toHaveAttribute(
		'href',
		'https://apps.apple.com/us/app/live-translation-subtitles/id6831243754'
	);

	await page.goto('/cv');
	await ready(page);
	const cvSoftware = page.locator('#cv-software');
	await expect(cvSoftware.getByRole('heading', { name: 'Software & Applications' })).toBeVisible();
	await expect(cvSoftware.getByText('Kalamu', { exact: true })).toBeVisible();
	await expect(
		page.locator('#cv-digital-humanities').getByText('Kalamu', { exact: true })
	).toHaveCount(0);
});
