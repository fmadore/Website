import { test, expect, ready, wcagScan } from './fixtures';

// Network failure injection must not be bypassed by the service-worker cache.
test.use({ serviceWorkers: 'block' });

test('a failed chart chunk leaves readable data and a recovery action', async ({ page }, info) => {
	await page.route('**/app/immutable/chunks/*.js', async (route) => {
		const response = await route.fetch();
		const body = await response.text();
		if (body.length > 150000 && /echartsInstance|zrender/.test(body)) await route.abort();
		else await route.fulfill({ response });
	});
	await page.goto('/publications/visualisations');
	await ready(page);
	await page.locator('.stacked-chart').first().scrollIntoViewIfNeeded();
	const retry = page.getByRole('button', { name: 'Retry chart', exact: true }).first();
	await expect(retry).toBeVisible();
	// Held by its id, not by the retry button: a successful retry removes it.
	const cardId = await page.locator('section').filter({ has: retry }).last().getAttribute('id');
	const card = page.locator(`section#${cardId}`);
	// Keep evidence for the error state at both shipped viewport classes.
	for (const width of [1280, 375]) {
		await page.setViewportSize({ width, height: 900 });
		await retry.scrollIntoViewIfNeeded();
		const status = card.locator('[role="status"]').filter({ has: retry });
		const noteBox = await status.boundingBox();
		const reloadBox = await status
			.getByRole('button', { name: 'Reload page', exact: true })
			.boundingBox();
		expect(reloadBox!.y + reloadBox!.height).toBeLessThanOrEqual(noteBox!.y + noteBox!.height);
		await page.screenshot({ path: info.outputPath(`chart-error-${width}.png`) });
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
	}
	{
		await card.locator('details.chart-table summary').first().click();
		await expect(card.locator('tbody tr').first()).toBeVisible();
	}
	await page.unroute('**/app/immutable/chunks/*.js');
	await retry.click();
	// The retry imports the chunk again and the plate recovers in place, unless
	// the browser cached the failed module evaluation for this document, when
	// the reload is the way out.
	const canvas = card.locator('.echarts-container canvas').first();
	const reload = card.getByRole('button', { name: 'Reload page', exact: true });
	await expect(canvas.or(reload).first()).toBeVisible();
	if (await reload.isVisible()) {
		await reload.click();
		await ready(page);
		await card.scrollIntoViewIfNeeded();
	}
	await expect(canvas).toBeVisible();
});

test('facet combobox supports keyboard selection and accessible open state', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	// The facet grid is closed until asked for.
	await page.getByRole('button', { name: /^More filters/ }).click();
	const field = page.getByRole('combobox', { name: /tags/ });
	await field.fill('Islam');
	await field.press('ArrowDown');
	await expect(field).toHaveAttribute('aria-activedescendant', /.+/);
	await field.press('Enter');
	await expect(page).toHaveURL(/tag=/);
	await field.press('Escape');
	await expect(field).toBeFocused();
	await field.click();
	const results = await wcagScan(page).include('.facet-combobox').analyze();
	expect(results.violations).toEqual([]);
});

test('an unavailable basemap offers a retry that restores the map', async ({ page }) => {
	const style = '**://basemaps.cartocdn.com/**/style.json';
	await page.route(style, (route) => route.abort());
	await page.goto('/conference-activity');
	await ready(page);
	await page.getByRole('button', { name: 'Map', exact: true }).click();
	await expect(page.locator('.maplibregl-canvas')).toBeVisible();
	const retry = page.getByRole('button', { name: 'Retry map', exact: true });
	await expect(retry).toBeVisible();
	await page.route(style, (route) =>
		route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
	);
	await retry.click();
	await expect(retry).toHaveCount(0);
	await expect(page.locator('.maplibregl-canvas')).toBeVisible();
	await expect(page.locator('.map-legend')).toBeVisible();
});

test('the talks map and list both apply the text query', async ({ page }) => {
	await page.route('**://basemaps.cartocdn.com/**/style.json', (route) =>
		route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
	);
	await page.goto('/conference-activity?q=zzzz_no_results');
	await ready(page);
	await page.getByRole('button', { name: 'Map', exact: true }).click();
	await expect(page.locator('.maplibregl-canvas')).toBeVisible();
	await expect(page.locator('.bib-item')).toHaveCount(0);
	await expect(page.locator('.map-legend')).toHaveCount(0);
	const search = page.getByRole('searchbox');
	await search.fill('');
	await expect(page.locator('.bib-item').first()).toBeVisible();
	await expect(page.locator('.map-legend')).toBeVisible();
});
