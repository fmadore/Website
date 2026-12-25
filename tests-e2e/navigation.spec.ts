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

test('back-to-top button appears after scrolling and returns to the top', async ({ page }) => {
	await page.goto('/cv');
	await ready(page);

	const button = page.getByRole('button', { name: 'Back to top' });
	await expect(button).toHaveCount(0);

	await page.evaluate(() => window.scrollTo(0, 1200));
	await expect(button).toBeVisible();

	await button.click();
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
	await expect(button).toHaveCount(0);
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
