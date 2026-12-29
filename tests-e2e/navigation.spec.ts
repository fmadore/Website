import { test, expect, ready } from './fixtures';

for (const dataset of ['publications', 'communications']) {
	test(`${dataset}: related-record navigation replaces the document and metadata`, async ({
		page,
		request
	}) => {
		const payload = await (await request.get(`/api/${dataset}.json`)).json();
		const records = payload.items as { id: string; project?: string }[];
		const first = records.find(
			(item) =>
				item.project &&
				records.some((other) => other.id !== item.id && other.project === item.project)
		)!;
		await page.goto(`/${dataset}/${first.id}`);
		await ready(page);
		await page.evaluate(() => {
			(window as Window & { navigationMarker?: number }).navigationMarker = 42;
		});
		const related = page.locator('a.related-item').first();
		const href = await related.getAttribute('href');
		expect(href).toBeTruthy();
		await related.click();
		await expect(page).toHaveURL(new RegExp(`${href}$`));
		await expect(page.locator('main h1')).toHaveCount(1);
		await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			'href',
			`https://www.frederickmadore.com${href}`
		);
		await expect(
			page.locator(`script#${dataset === 'publications' ? 'publication' : 'communication'}-json-ld`)
		).toHaveCount(1);
		expect(
			await page.evaluate(() => (window as Window & { navigationMarker?: number }).navigationMarker)
		).toBe(42);
		await page.goBack();
		await expect(page).toHaveURL(new RegExp(`/${first.id}$`));
		await page.goForward();
		await expect(page).toHaveURL(new RegExp(`${href}$`));
	});
}

/**
 * The activity and digital-humanities records load on the server, so a
 * client-side visit fetches the record's prerendered `__data.json` rather than
 * running a universal load over the whole dataset. Enter each from the page
 * that links it and check the record arrives whole, without a document reload.
 */
for (const { from, family, jsonLd } of [
	{ from: '/', family: 'activities', jsonLd: 'activity-json-ld' },
	{ from: '/digital-humanities', family: 'digital-humanities', jsonLd: 'dh-project-json-ld' }
]) {
	test(`${family}: a client-side visit renders the record from its server data`, async ({
		page
	}) => {
		await page.goto(from);
		await ready(page);
		await page.evaluate(() => {
			(window as Window & { navigationMarker?: number }).navigationMarker = 42;
		});
		const link = page.locator(`main a[href^="/${family}/"]:not([href*="/year/"])`).first();
		const href = await link.getAttribute('href');
		expect(href).toMatch(new RegExp(`^/${family}/[^/]+$`));
		await link.click();
		await expect(page).toHaveURL(new RegExp(`${href}$`));
		await expect(page.locator('main h1')).toHaveCount(1);
		await expect(page.locator('main h1')).not.toBeEmpty();
		await expect(page.locator(`script#${jsonLd}`)).toHaveCount(1);
		expect(
			await page.evaluate(() => (window as Window & { navigationMarker?: number }).navigationMarker)
		).toBe(42);
	});
}

/**
 * Inline citations resolve from the entries each page's server load sends
 * (`#lib/server/references`), not from a client-side copy of the index — so
 * they must resolve on a first load and again after a client-side navigation,
 * when `page.data` is replaced. An unresolved citation prints its raw id.
 */
test('inline citations resolve on load and after client-side navigation', async ({ page }) => {
	const expectResolved = async (id: string) => {
		const references = page.locator('main .item-reference');
		expect(await references.count()).toBeGreaterThan(0);
		await expect(page.locator('main')).not.toContainText(id);
		await references.first().locator('a').first().focus();
		await page.keyboard.press(' ');
		await expect(page.locator('[role="dialog"] .card-title').first()).not.toBeEmpty();
		await page.keyboard.press('Escape');
	};

	await page.goto('/research/muslim-minorities-southern-cities-benin-togo');
	await ready(page);
	await expectResolved('good-muslim-bad-muslim-togo-2021');

	await page.goto('/research');
	await ready(page);
	await page.locator('main a[href="/research/dh-ai-african-studies"]').first().click();
	await expect(page).toHaveURL(/\/research\/dh-ai-african-studies$/);
	await expectResolved('stias-dh-ai-african-studies-workshop-2026');
});

/**
 * Space opens a citation's preview; Enter follows the citation. The card's own
 * link is out of the tab order, so Enter is a keyboard user's only way to reach
 * the cited work (WCAG 2.1.1).
 */
test('Enter on an inline citation opens the cited record', async ({ page }) => {
	await page.goto('/research/muslim-minorities-southern-cities-benin-togo');
	await ready(page);
	const link = page.locator('main .item-reference a').first();
	const href = await link.getAttribute('href');
	expect(href).toBeTruthy();
	await link.focus();
	await page.keyboard.press(' ');
	await expect(page.locator('[role="dialog"]').first()).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/(publications|communications)\/[^/]+$/);
});

test('Space on a second citation moves the preview to it', async ({ page }) => {
	await page.goto('/research/muslim-minorities-southern-cities-benin-togo');
	await ready(page);
	const links = page.locator('main .item-reference a');
	const preview = page.locator('[role="dialog"]');
	await links.nth(0).focus();
	await page.keyboard.press(' ');
	await expect(preview).toHaveCount(1);
	const first = await preview.innerText();
	await links.nth(1).focus();
	await page.keyboard.press(' ');
	// The first closes; the one just opened must not close with it.
	await expect(preview).toHaveCount(1);
	await expect(preview).not.toHaveText(first);
	await page.keyboard.press(' ');
	await expect(preview).toHaveCount(0);
});

test('back-to-top floats only in wide margins and sits in flow on narrower widths', async ({
	page
}) => {
	await page.setViewportSize({ width: 1600, height: 900 });
	await page.goto('/cv');
	await ready(page);

	const button = page.getByRole('button', { name: 'Back to top' });
	await expect(button).toHaveCount(0);

	await page.evaluate(() => window.scrollTo(0, 1200));
	await expect(button).toBeVisible();
	await expect(button).toHaveCSS('position', 'fixed');
	const floatingBox = (await button.boundingBox())!;
	const railBox = (await page.locator('#main > .container').boundingBox())!;
	expect(floatingBox.x).toBeGreaterThanOrEqual(railBox.x + railBox.width);

	await button.click();
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
	await expect(button).toHaveCount(0);

	// Narrower desktop and mobile widths keep Back to top in flow at the end of
	// <main> before the footer so nothing floats over the reading column.
	for (const size of [
		{ width: 1280, height: 720 },
		{ width: 390, height: 800 }
	]) {
		await page.setViewportSize(size);
		await page.evaluate(() => window.scrollTo(0, 1200));
		await expect(button).toBeAttached();
		await expect(button).not.toHaveCSS('position', 'fixed');
		await expect(button).not.toBeInViewport();
		await button.scrollIntoViewIfNeeded();
		await expect(button).toBeVisible();
		await button.click();
		await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 10_000 }).toBe(0);
		await expect(page.locator('#main')).toBeFocused();
	}
});

test('mobile navigation shows top-level links with separate expand/collapse controls', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 800 });
	await page.goto('/publications/visualisations');
	await ready(page);

	await page.getByRole('button', { name: 'Open navigation menu' }).click();
	const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
	await expect(nav).toBeVisible();

	const topLevelNames = [
		'Research',
		'Publications',
		'Activities',
		'DH & Software',
		'Talks & Events',
		'Teaching',
		'CV'
	];

	// All seven top-level section links appear together inside the initial
	// viewport without scrolling, with child lists collapsed initially.
	for (const name of topLevelNames) {
		const link = nav.getByRole('link', { name, exact: true });
		await expect(link).toBeVisible();
		await expect(link).toBeInViewport({ ratio: 1 });
	}

	// Current-section styling is preserved on the parent link even while its
	// child list is collapsed.
	const publicationsLink = nav.getByRole('link', { name: 'Publications', exact: true });
	await expect(publicationsLink).toHaveAttribute('aria-current', 'page');
	await expect(publicationsLink).toHaveClass(/\bcurrent\b/);

	// Child lists start collapsed behind separate, 44px+ labelled toggle buttons.
	const pubToggle = nav.getByRole('button', { name: 'Expand Publications submenu' });
	await expect(pubToggle).toHaveAttribute('aria-expanded', 'false');
	const toggleBox = (await pubToggle.boundingBox())!;
	expect(toggleBox.width).toBeGreaterThanOrEqual(44);
	expect(toggleBox.height).toBeGreaterThanOrEqual(44);
	const pubSubmenu = page.locator('#mobile-submenu-publications');
	await expect(pubSubmenu).toBeHidden();

	// Expanding reveals the child links and preserves current-page styling on
	// the active child route.
	await pubToggle.click();
	const collapseToggle = nav.getByRole('button', { name: 'Collapse Publications submenu' });
	await expect(collapseToggle).toHaveAttribute('aria-expanded', 'true');
	const vizLink = pubSubmenu.getByRole('link', { name: 'Visualisations', exact: true });
	await expect(vizLink).toBeVisible();
	await expect(vizLink).toHaveAttribute('aria-current', 'page');
	await expect(vizLink).toHaveClass(/\bcurrent\b/);

	// Collapsing hides the child list again.
	await collapseToggle.click();
	await expect(nav.getByRole('button', { name: 'Expand Publications submenu' })).toHaveAttribute(
		'aria-expanded',
		'false'
	);
	await expect(pubSubmenu).toBeHidden();

	// Direct section links navigate immediately without opening the submenu.
	await nav.getByRole('link', { name: 'Research', exact: true }).click();
	await expect(page).toHaveURL(/\/research$/);
	await expect(page.locator('#mobile-menu')).not.toHaveClass(/active/);
});

test('desktop navigation controls are readable and fit at 1280px without colliding', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto('/publications');
	await ready(page);

	const navLinks = page.locator('.desktop-nav .nav-link');
	await expect(navLinks).toHaveCount(7);

	// Readable nav labels (~12–13px) meeting target size floors.
	const metrics = await navLinks.evaluateAll((els) =>
		els.map((el) => {
			const rect = el.getBoundingClientRect();
			return {
				text: el.textContent?.trim() ?? '',
				fontSize: parseFloat(getComputedStyle(el).fontSize),
				width: rect.width,
				height: rect.height
			};
		})
	);
	for (const m of metrics) {
		expect(m.fontSize, `${m.text}: readable nav font size`).toBeGreaterThanOrEqual(12);
		expect(m.fontSize, `${m.text}: compact nav font size`).toBeLessThanOrEqual(14.5);
		expect(m.width, `${m.text}: WCAG 2.5.8 target width`).toBeGreaterThanOrEqual(24);
		expect(m.height, `${m.text}: WCAG 2.5.8 target height`).toBeGreaterThanOrEqual(24);
	}

	// Wordmark, nav links, search link and theme toggle sit on one row inside
	// the header container with zero horizontal collisions.
	const headerContainer = (await page.locator('.site-header > .container').boundingBox())!;
	const controls = await page
		.locator('.site-header .site-title, .desktop-nav .nav-link, .header-tools > *')
		.evaluateAll((els) =>
			els.map((el) => {
				const r = el.getBoundingClientRect();
				return { left: r.left, right: r.right, midY: (r.top + r.bottom) / 2 };
			})
		);
	expect(controls.length).toBe(10);
	const rowMidY = controls[0]!.midY;
	for (let i = 0; i < controls.length; i++) {
		const curr = controls[i]!;
		expect(curr.left).toBeGreaterThanOrEqual(headerContainer.x - 1);
		expect(curr.right).toBeLessThanOrEqual(headerContainer.x + headerContainer.width + 1);
		expect(Math.abs(curr.midY - rowMidY), `control ${i} stays on single header row`).toBeLessThan(
			12
		);
		if (i > 0) {
			const prev = controls[i - 1]!;
			expect(prev.right, `control ${i - 1} must not collide with ${i}`).toBeLessThanOrEqual(
				curr.left
			);
		}
	}

	// Opening a right-side dropdown keeps it inside the 1280px viewport.
	const talksTrigger = page.locator('.desktop-nav').getByRole('link', { name: 'Talks & Events' });
	await talksTrigger.focus();
	const submenu = page
		.locator('.desktop-nav')
		.getByRole('list', { name: 'Talks & Events submenu' });
	await expect(submenu).toBeVisible();
	const submenuBox = (await submenu.boundingBox())!;
	expect(submenuBox.x).toBeGreaterThanOrEqual(0);
	expect(submenuBox.x + submenuBox.width).toBeLessThanOrEqual(1280);
});

/** A modified click belongs to the browser: the preview must not swallow it. */
test('Ctrl/Cmd-click on an inline citation opens it in a new tab', async ({
	page,
	context,
	isMobile
}) => {
	test.skip(isMobile, 'there is no modified click on a touch screen');
	await page.goto('/research/muslim-minorities-southern-cities-benin-togo');
	await ready(page);
	const before = page.url();
	const opened = context.waitForEvent('page');
	await page
		.locator('main .item-reference a')
		.first()
		.click({ modifiers: ['ControlOrMeta'] });
	const tab = await opened;
	await expect(tab).toHaveURL(/\/(publications|communications)\/[^/]+$/);
	expect(page.url()).toBe(before);
	await tab.close();
});
