import { test, expect, ready } from './fixtures';

// Network failure injection must not be bypassed by the service-worker cache.
test.use({ serviceWorkers: 'block' });

const status = '.search-status';

test('the masthead leads to a search across every section', async ({ page }) => {
	await page.goto('/');
	await ready(page);
	await page.getByRole('link', { name: 'Search the site' }).filter({ visible: true }).click();
	await expect(page).toHaveURL(/\/search$/);
	const field = page.getByRole('searchbox', { name: 'Search the site' });
	await expect(field).toBeFocused();
	// Before a query, the page lists the sections and what each holds.
	await expect(page.getByRole('heading', { name: 'Browse by section' })).toBeVisible();

	await field.fill('togo');
	await expect(page.locator(status)).toHaveText(/^\d+ results in \d+ entries$/);
	await expect(page.getByRole('heading', { level: 2, name: 'Publications' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Talks & events' })).toBeVisible();
	await expect(page).toHaveURL(/q=togo/);

	await page
		.getByRole('link', { name: /Religious Activism on Campuses/ })
		.first()
		.click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Religious Activism');
	await page.goBack();
	await expect(field).toHaveValue('togo');
	await expect(page.locator(status)).toHaveText(/^\d+ results/);
});

test('the search page is marked as the current one before any script runs', async ({ request }) => {
	const html = await (await request.get('/search')).text();
	const links = html.match(/<a[^>]*aria-label="Search the site"[^>]*>/g) ?? [];
	expect(links.length).toBeGreaterThan(0);
	for (const link of links) expect(link).toContain('aria-current="page"');
});

test('one section can be opened in full, and the address keeps it', async ({ page }) => {
	await page.goto('/search?q=islam');
	await ready(page);
	const chip = page.getByRole('button', { name: /^Publications \d+/ });
	const count = Number((await chip.innerText()).match(/\d+/)![0]);
	expect(count).toBeGreaterThan(5);
	await page.getByRole('button', { name: `All ${count} in Publications` }).click();
	await expect(chip).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.search-list > li')).toHaveCount(count);
	await expect(page).toHaveURL(/section=publications/);
	await page.reload();
	await ready(page);
	await expect(page.locator('.search-list > li')).toHaveCount(count);
});

test('accents do not count, and an empty result says what to try', async ({ page }) => {
	await page.goto('/search?q=%22cote%20d%27ivoire%22');
	await ready(page);
	await expect(page.locator('mark').first()).toHaveText(/Côte d[’']Ivoire/i);
	await page.getByRole('searchbox').fill('zzzz');
	await expect(page.locator(status)).toHaveText(/^0 results/);
	await expect(page.getByText(/No entries match/)).toBeVisible();
});

test('a search index that does not load can be asked for again', async ({ page }) => {
	await page.route('**/search.json', (route) => route.abort());
	await page.goto('/search?q=togo');
	await ready(page);
	await expect(page.getByText('The search index could not be loaded.')).toBeVisible();
	await page.unroute('**/search.json');
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.locator(status)).toHaveText(/^\d+ results/);
});
