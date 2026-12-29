import { test, expect, ready } from './fixtures';

test('mobile navigation is usable without horizontal overflow', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Covered by the mobile Chromium project');

	await page.goto('/');
	await ready(page);
	const menuButton = page.getByRole('button', { name: /navigation menu/i });
	await expect(menuButton).toBeVisible();
	// 44x44 is the platform touch-target guideline (WCAG 2.2 SC 2.5.8 requires
	// only 24x24; this is deliberately above the floor for the primary nav).
	await expect(menuButton).toHaveCSS('width', '44px');
	await expect(menuButton).toHaveCSS('height', '44px');
	await menuButton.click();
	await expect(page.getByRole('navigation', { name: /mobile/i })).toBeVisible();

	// The touch targets are keyed to the input method (`--touch` in media.css,
	// i.e. `(hover: none), (pointer: coarse)`), not to the viewport width, so a
	// narrow window alone proves nothing about them. Pin the emulation first —
	// a device profile that stopped reporting a coarse pointer would silently
	// turn every assertion below into a check of the desktop layout — then
	// open the collapsed filters disclosure and measure one chip: 44px tall, its
	// label centred in the box rather than sitting on the top edge (the defect
	// baseline alignment produced).
	await page.goto('/publications');
	await ready(page);
	expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
	const filtersToggle = page.getByRole('button', { name: 'Filters', exact: true });
	const typeGroup = page.getByRole('group', { name: 'Type' });
	await expect(filtersToggle).toHaveAttribute('aria-expanded', 'false');
	await expect(typeGroup).toBeHidden();
	await filtersToggle.click();
	await expect(filtersToggle).toHaveAttribute('aria-expanded', 'true');
	await expect(typeGroup).toBeVisible();
	const chip = typeGroup.getByRole('button').first();
	await expect(chip).toBeVisible();
	await expect(chip).toHaveCSS('min-height', '44px');
	const centring = await chip.evaluate((el) => {
		const box = el.getBoundingClientRect();
		const range = document.createRange();
		range.selectNodeContents(el);
		const text = range.getBoundingClientRect();
		return Math.abs(box.top + box.height / 2 - (text.top + text.height / 2));
	});
	expect(centring, 'chip label should be vertically centred').toBeLessThanOrEqual(1);

	for (const path of [
		'/',
		'/publications',
		'/search?q=togo',
		'/cv',
		'/publications/visualisations'
	]) {
		await page.goto(path);
		await ready(page);
		await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow, `${path} should not overflow horizontally`).toBeLessThanOrEqual(1);
	}
});

test('the masthead fits the narrowest phone, and a desktop zoomed to 400%', async ({
	page,
	isMobile
}) => {
	test.skip(!isMobile, 'Covered by the mobile Chromium project');
	// 320px is both the narrowest phone in use and WCAG 1.4.10's reflow width.
	for (const width of [320, 360, 375]) {
		await page.setViewportSize({ width, height: 640 });
		await page.goto('/teaching');
		await ready(page);
		const right = await page
			.locator('main .section')
			.first()
			.evaluate((el) => {
				return el.getBoundingClientRect().right;
			});
		const menuLine = page.locator('.hamburger-line').first();
		const lineRight = await menuLine.evaluate((el) => el.getBoundingClientRect().right);
		expect(Math.abs(lineRight - right), `menu glyph on the page edge at ${width}px`).toBeLessThan(
			1
		);
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth),
			`no sideways scroll at ${width}px`
		).toBeLessThanOrEqual(width);
	}
});

test('publications keeps the first Cite control on the opening 390×844 screen', async ({
	page,
	isMobile
}) => {
	test.skip(!isMobile, 'Covered by the mobile Chromium project');
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/publications');
	await ready(page);

	const firstCite = page
		.locator('ol.bib-list > li')
		.first()
		.getByRole('button', { name: 'Cite', exact: true });
	await expect(firstCite).toBeVisible();
	await expect(firstCite).toBeInViewport({ ratio: 1 });
});

test('publication record shows Copy reference under the byline on a 390×844 phone', async ({
	page,
	isMobile
}) => {
	test.skip(!isMobile, 'Covered by the mobile Chromium project');
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/publications/religious-activism-campuses');
	await ready(page);

	const masthead = page.locator('article .record-header');
	const byline = masthead.locator('.record-byline');
	const copyButton = masthead.getByRole('button', { name: 'Copy reference', exact: true });
	await expect(byline).toBeVisible();
	await expect(copyButton).toBeVisible();
	await expect(copyButton).toBeInViewport({ ratio: 1 });

	const bylineBox = (await byline.boundingBox())!;
	const copyBox = (await copyButton.boundingBox())!;
	expect(copyBox.y, 'Copy reference sits below the byline').toBeGreaterThanOrEqual(
		bylineBox.y + bylineBox.height
	);
});

test('home page shows phone shortcuts and places About before Selected publications', async ({
	page,
	isMobile
}) => {
	if (isMobile) await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	await ready(page);

	const shortcuts = page.getByRole('navigation', { name: 'Key sections' });
	if (isMobile) {
		await expect(shortcuts).toBeVisible();
		await expect(shortcuts).toBeInViewport({ ratio: 1 });
		for (const name of ['Publications', 'CV', 'Research']) {
			await expect(shortcuts.getByRole('link', { name, exact: true })).toBeVisible();
		}
	} else {
		await expect(shortcuts).toBeHidden();
	}

	const about = page.getByRole('heading', { level: 2, name: 'About', exact: true });
	const selectedPublications = page.getByRole('heading', {
		level: 2,
		name: 'Selected publications',
		exact: true
	});
	await expect(about).toBeVisible();
	await expect(selectedPublications).toBeVisible();
	const headings = await page
		.locator('main h2')
		.evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()));
	expect(headings.indexOf('About')).toBeGreaterThanOrEqual(0);
	expect(headings.indexOf('About')).toBeLessThan(headings.indexOf('Selected publications'));
	const aboutBox = (await about.boundingBox())!;
	const pubBox = (await selectedPublications.boundingBox())!;
	expect(aboutBox.y, 'About precedes Selected publications').toBeLessThan(pubBox.y);
});

test('the timeline keeps its key and its record card on a phone screen', async ({
	page,
	isMobile
}) => {
	test.skip(!isMobile, 'Covered by the mobile Chromium project');
	await page.goto('/cv/timeline');
	await ready(page);
	const width = page.viewportSize()!.width;
	const inside = async (selector: string) => {
		const box = (await page.locator(selector).boundingBox())!;
		expect(box.x, `${selector} starts on screen`).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width, `${selector} ends on screen`).toBeLessThanOrEqual(width);
	};
	// The plate opens scrolled to the recent years; nothing below it goes along.
	expect(await page.locator('.plate-scroller').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
	await inside('.timeline-key');

	await page.locator('.mark:has(.timeline-point)').last().tap();
	const card = page.getByRole('region', { name: 'Selected record' });
	await expect(card).toBeInViewport();
	await inside('.detail-card');
	for (const name of ['Previous record', 'Next record', 'Close record details']) {
		const box = (await card.getByRole('button', { name }).boundingBox())!;
		expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(TOUCH_FLOOR);
	}
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBeLessThanOrEqual(1);
});

test('a map popup stays on its map, with its cross in reach, on a phone screen', async ({
	page,
	isMobile
}) => {
	test.skip(!isMobile, 'Covered by the mobile Chromium project');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.route('**://basemaps.cartocdn.com/**/style.json', (route) =>
		route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
	);
	await page.goto('/conference-activity/visualisations');
	await ready(page);
	const section = page.locator('#venue-locations');
	await section.scrollIntoViewIfNeeded();
	const popup = section.locator('.maplibregl-popup');
	// The longest list, and the southernmost point, which leaves least room under it.
	for (const country of ['Germany', 'South Africa']) {
		const marker = section.locator(`.location-marker[aria-label^="${country}:"]`);
		await expect(marker).toBeVisible({ timeout: 15_000 });
		await marker.press('Enter');
		await expect(popup).toBeVisible();
		await expect
			.poll(async () => {
				const map = (await section.locator('.maplibregl-map').boundingBox())!;
				const card = (await popup.boundingBox())!;
				return (
					card.x >= map.x &&
					card.y >= map.y &&
					card.x + card.width <= map.x + map.width &&
					card.y + card.height <= map.y + map.height
				);
			})
			.toBe(true);
		// Playwright presses the cross only where no map button lies over it.
		await popup.getByRole('button', { name: 'Close popup' }).tap({ timeout: 5000 });
		await expect(popup).toHaveCount(0);
	}
});

test('the year tables open on the recent years on a phone screen', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Covered by the mobile Chromium project');
	await page.goto('/publications/visualisations');
	await ready(page);
	const width = page.viewportSize()!.width;
	for (const [table, years] of [
		['.project-matrix', '.matrix-year'],
		['.crosstab--compact', '.crosstab-col']
	]) {
		const last = (await page.locator(`${table} ${years}`).last().boundingBox())!;
		expect(last.x + last.width, `${table}: the last year ends on screen`).toBeLessThanOrEqual(
			width
		);
		expect(last.x, `${table}: and starts there`).toBeGreaterThan(width / 2);
	}
});

/**
 * The second tier. Every sweep of the touch floor used to reach the index and
 * record templates and stop at the plate chrome one click away: toolbars at
 * 36px, zoom buttons at 32, the data-table disclosure at 32, the viz search
 * field at 37 (the September 2026 design audit). The visualisation pages are
 * first-class templates, so their controls are measured here like the chips.
 */
const TOUCH_FLOOR = 43.5;
const vizChrome: Record<string, { selector: string; square?: boolean }[]> = {
	'/publications/visualisations': [
		{ selector: '.toolbar-btn', square: true },
		{ selector: '.chip-row--joined .chip' },
		{ selector: '.chart-table > summary' },
		{ selector: '.breadcrumb-link' },
		{ selector: '.map-mode-toggle .chip' },
		{ selector: '.maplibregl-ctrl-group button', square: true }
	],
	'/conference-activity/visualisations': [
		{ selector: '.toolbar-btn', square: true },
		{ selector: '.viz-zoom-btn', square: true },
		{ selector: '.search-input' },
		{ selector: '.chart-table > summary' }
	]
};

for (const [path, links] of [
	['/no-such-page', 8],
	['/offline.html', 1]
] as const) {
	test(`${path}: the ways out take the 44px touch floor`, async ({ page, isMobile }) => {
		test.skip(!isMobile, 'Covered by the mobile Chromium project');
		await page.goto(path);
		const heights = await page
			.locator('main a')
			.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
		expect(heights).toHaveLength(links);
		expect(Math.min(...heights)).toBeGreaterThanOrEqual(TOUCH_FLOOR);
	});
}

for (const [path, controls] of Object.entries(vizChrome)) {
	test(`${path}: plate chrome takes the 44px touch floor`, async ({ page, isMobile }) => {
		test.skip(!isMobile, 'Covered by the mobile Chromium project');
		test.setTimeout(60_000);
		// Measure the controls independently of the third-party basemap service.
		// Its failure and recovery are covered by the resilience tests.
		await page.route('**://basemaps.cartocdn.com/**/style.json', (route) =>
			route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
		);
		await page.goto(path);
		await ready(page);
		expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
		// The plates mount as they scroll into view; walk the page so every one does.
		await page.evaluate(async () => {
			for (let y = 0; y < document.body.scrollHeight; y += 500) {
				scrollTo(0, y);
				await new Promise((resolve) => setTimeout(resolve, 80));
			}
		});
		for (const { selector, square } of controls) {
			const targets = page.locator(selector);
			await expect(targets.first(), `${selector} on ${path}`).toBeAttached({ timeout: 15_000 });
			const undersized = await targets.evaluateAll(
				(nodes, [floor, needsWidth]) =>
					nodes
						.map((node) => node.getBoundingClientRect())
						.filter((box) => box.width > 0 && box.height > 0)
						.filter((box) => box.height < floor || (needsWidth && box.width < floor))
						.map((box) => `${box.width.toFixed(1)}×${box.height.toFixed(1)}`),
				[TOUCH_FLOOR, Boolean(square)] as const
			);
			expect(undersized, `${selector} on ${path}`).toEqual([]);
		}
	});
}

/**
 * Printing: anything wider than the sheet makes the browser shrink every page
 * to fit it, and the tables still lost their totals at the edge. That includes
 * what is hidden from the eye: a table for screen readers once did it.
 */
for (const path of ['/publications/visualisations', '/conference-activity/visualisations']) {
	test(`${path} prints on A4 at full size, without its controls`, async ({ page, isMobile }) => {
		test.skip(isMobile, 'paper is one size');
		// A4 less 12mm margins, in CSS pixels.
		await page.setViewportSize({ width: 703, height: 1000 });
		await page.goto(path);
		await ready(page);
		await expect(page.locator('.matrix-svg')).toBeAttached();
		await page.emulateMedia({ media: 'print' });
		const { wide, controls } = await page.evaluate(() => {
			const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.classList[0] ?? ''}`;
			const elements = [...document.querySelectorAll('body *')];
			const drawn = elements.filter((el) => el.getClientRects().length > 0);
			return {
				wide: drawn
					// Inside a visually hidden box the box does the clipping.
					.filter((el) => !el.parentElement?.closest('.sr-only'))
					.filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
					.map(name),
				controls: drawn
					.filter((el) => el.matches('.chart-toolbar, .network-controls, .viz-zoom-controls'))
					.map(name)
			};
		});
		expect(wide).toEqual([]);
		expect(controls).toEqual([]);
	});
}
