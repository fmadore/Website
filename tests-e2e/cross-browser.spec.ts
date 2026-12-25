import { test, expect, ready } from './fixtures';

test('core content and an embedded project render across browser engines', async ({ page }) => {
	await page.goto('/');
	await ready(page);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

	await page.goto('/publications');
	await ready(page);
	await expect(page.locator('ol.bib-list > li').first()).toBeVisible();

	await page.goto('/digital-humanities/iwac-sentiment-analysis');
	await ready(page);
	const iframe = page.locator('#iwac-sentiment-analysis-embed');
	await expect(iframe).toBeAttached();
	await expect(iframe).toHaveAttribute('loading', 'lazy');
	await expect(iframe).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
	await expect(iframe).toHaveAttribute('sandbox', /allow-scripts/);
});

test('what fills a framed box is no taller than the inside of it', async ({ page }) => {
	await page.route('**://basemaps.cartocdn.com/**/style.json', (route) =>
		route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
	);
	// WebKit's own arithmetic for a bordered box sized by its ratio cut both of
	// these at the foot, by 2px and 3px.
	for (const [path, frame] of [
		['/digital-humanities/iwac-sentiment-analysis', '.iframe-frame'],
		['/communications/ai-archives-humanistica-2025', '.comm-map']
	] as const) {
		await page.goto(path);
		await ready(page);
		const difference = await page
			.locator(frame)
			.first()
			.evaluate((el) => el.firstElementChild!.getBoundingClientRect().height - el.clientHeight);
		expect(Math.abs(difference), path).toBeLessThan(1);
	}
});
