import type { Locator, Page } from '@playwright/test';
import { test, expect, ready } from './fixtures';

/**
 * Filter-system E2E: the /publications index wires the runed
 * EntityFilterSystem to the urlFilterSync action. These tests exercise the
 * full loop in a real browser: chip click -> narrowed list + URL query;
 * clear -> everything restored; deep link with a query -> filters applied.
 */

const bibItems = 'ol.bib-list > li';

test('narrowing from page two resets pagination and preserves search on reload', async ({
	page
}) => {
	await page.goto('/publications');
	await ready(page);
	await page.getByRole('button', { name: 'Page 2', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await page.getByRole('button', { name: /^Books/ }).click();
	await page.getByRole('searchbox').fill('Islam');
	await expect(page).toHaveURL(/q=Islam/);
	const count = await page.locator(bibItems).count();
	expect(count).toBeGreaterThan(0);
	await expect(page.getByRole('button', { name: 'Page 2', exact: true })).toHaveCount(0);
	await page.reload();
	await ready(page);
	await expect(page.getByRole('searchbox')).toHaveValue('Islam');
	await expect(page.locator(bibItems)).toHaveCount(count);
});

test('repeated type parameters and search survive back and forward', async ({ page }) => {
	await page.goto('/publications?type=book&type=chapter&q=Islam');
	await ready(page);
	await expect(page.getByRole('button', { name: /^Books/ })).toHaveClass(/chip--selected/);
	await expect(page.getByRole('button', { name: /^Chapters/ })).toHaveClass(/chip--selected/);
	const original = page.url();
	await page.getByRole('link', { name: 'CV', exact: true }).first().click();
	await expect(page).toHaveURL(/\/cv$/);
	await page.goBack();
	await expect(page).toHaveURL(original);
	await expect(page.getByRole('searchbox')).toHaveValue('Islam');
	await expect(page.getByRole('button', { name: /^Chapters/ })).toHaveClass(/chip--selected/);
	await page.goForward();
	await expect(page).toHaveURL(/\/cv$/);
});

test('conference filters support search, type selection, and reload', async ({ page }) => {
	await page.goto('/conference-activity');
	await ready(page);
	const chip = page.locator('.type-chips button').nth(1);
	await chip.click();
	await expect(chip).toHaveClass(/chip--selected/);
	await page.getByRole('searchbox').fill('Islam');
	await expect(page).toHaveURL(/q=Islam/);
	const selected = await chip.getAttribute('title');
	await page.reload();
	await ready(page);
	await expect(page.getByRole('searchbox')).toHaveValue('Islam');
	await expect(page.locator('.type-chips .chip--selected')).toHaveAttribute('title', selected!);
});

/**
 * Clicks the "Books" type chip until the URL reflects the filter. The first
 * click on a freshly loaded page can land before hydration attaches the
 * handler (there is no DOM marker for that moment), so retry — guarded by the
 * URL state so an applied filter is never toggled straight back off.
 */
async function selectBooksChip(page: Page, booksChip: Locator): Promise<void> {
	await expect(async () => {
		if (!page.url().includes('type=book')) await booksChip.click();
		await expect(page).toHaveURL(/\?type=book$/, { timeout: 1000 });
	}).toPass({ timeout: 15_000 });
}

test('clicking a type chip narrows the list and syncs the URL; clearing restores', async ({
	page
}) => {
	await page.goto('/publications');
	await ready(page);

	const items = page.locator(bibItems);
	const initialCount = await items.count();
	expect(initialCount).toBeGreaterThan(0);

	// The "Books" type chip carries its own facet count — use it as the oracle.
	const booksChip = page.getByRole('button', { name: /^Books/ });
	const expected = Number(await booksChip.locator('.chip-count').innerText());
	expect(expected).toBeGreaterThan(0);
	expect(expected).toBeLessThan(initialCount);

	// URL picks up the filter (one entry per value, replaceState).
	await selectBooksChip(page, booksChip);
	// The visible bibliography shrinks to the facet count.
	await expect(items).toHaveCount(expected);
	// The live summary reports the active filter.
	await expect(page.getByText(/1 filter active/)).toBeVisible();

	// Clear all restores the unfiltered list and drops the query string.
	await page.getByRole('button', { name: /Clear all/ }).click();
	await expect(page).toHaveURL(/\/publications$/);
	await expect(items).toHaveCount(initialCount);
	await expect(page.getByText(/\d+ entries/)).toBeVisible();
});

test('back from a record restores a filter set by a chip click', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	const items = page.locator(bibItems);
	const booksChip = page.getByRole('button', { name: /^Books/ });
	const expected = Number(await booksChip.locator('.chip-count').innerText());

	// The chip writes `?type=book` with a shallow replaceState, which leaves the
	// history entry's stored page URL on the plain index: Back must still read
	// the address, not that stored URL.
	await selectBooksChip(page, booksChip);
	await expect(items).toHaveCount(expected);

	await items.first().locator('.bib-title-link').click();
	await expect(page).toHaveURL(/\/publications\/[^/?#]+$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/publications\?type=book$/);
	await expect(booksChip).toHaveAttribute('aria-pressed', 'true');
	await expect(items).toHaveCount(expected);
	await expect(page.getByText(/1 filter active/)).toBeVisible();

	// And again after Forward and Back.
	await page.goForward();
	await expect(page).toHaveURL(/\/publications\/[^/?#]+$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/publications\?type=book$/);
	await expect(booksChip).toHaveAttribute('aria-pressed', 'true');
	await expect(items).toHaveCount(expected);
});

test('Clear all hands focus to the search box rather than dropping it', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	await selectBooksChip(page, page.getByRole('button', { name: /^Books/ }));
	const clearAll = page.getByRole('button', { name: /Clear all/ });
	await clearAll.focus();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/publications$/);
	await expect(clearAll).toHaveCount(0);
	await expect(page.getByRole('searchbox')).toBeFocused();
});

test('a deep link folds case and repeats onto the vocabulary and ignores unknown values', async ({
	page
}) => {
	await page.goto('/publications?type=BOOK&type=book&type=nonexistent');
	await ready(page);
	const booksChip = page.getByRole('button', { name: /^Books/ });
	await expect(booksChip).toHaveAttribute('aria-pressed', 'true');
	const expected = Number(await booksChip.locator('.chip-count').innerText());
	await expect(page.locator(bibItems)).toHaveCount(expected);
	await expect(page.getByText(/1 filter active/)).toBeVisible();
	await expect(page.locator('.facet-summary-active')).not.toContainText(/nonexistent/i);
});

test('toggling the same chip off restores the list and URL', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	const items = page.locator(bibItems);
	const initialCount = await items.count();

	const booksChip = page.getByRole('button', { name: /^Books/ });
	await selectBooksChip(page, booksChip);
	await expect(booksChip).toHaveClass(/chip--selected/);

	// The app is hydrated by now — a single plain click toggles the filter off.
	await booksChip.click();
	await expect(page).toHaveURL(/\/publications$/);
	await expect(booksChip).not.toHaveClass(/chip--selected/);
	await expect(items).toHaveCount(initialCount);
});

test('a deep link with a filter query applies the filter on load', async ({ page }) => {
	await page.goto('/publications?type=book');
	await ready(page);

	const booksChip = page.getByRole('button', { name: /^Books/ });
	// Hydration + urlFilterSync apply the URL state to the filter system.
	await expect(booksChip).toHaveClass(/chip--selected/);
	const expected = Number(await booksChip.locator('.chip-count').innerText());
	await expect(page.locator(bibItems)).toHaveCount(expected);
	await expect(page.getByText(/1 filter active/)).toBeVisible();
});

test('type counts remain selectable totals when another type is active', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);

	const booksChip = page.getByRole('button', { name: /^Books/ });
	const chaptersChip = page.getByRole('button', { name: /^Chapters/ });
	const bookCount = Number(await booksChip.locator('.chip-count').innerText());
	const chapterCount = Number(await chaptersChip.locator('.chip-count').innerText());
	await selectBooksChip(page, booksChip);

	// Counts within a facet are disjunctive: the chapter count describes what
	// selecting Chapters would add, rather than collapsing to zero under Books.
	await expect(chaptersChip.locator('.chip-count')).toHaveText(String(chapterCount));
	await chaptersChip.click();
	await expect(page).toHaveURL(/type=book/);
	await expect(page).toHaveURL(/type=chapter/);
	const combinedCount = bookCount + chapterCount;
	await expect(page.locator('.facet-summary-stat')).toContainText(`${combinedCount} of`);
	// The bibliography paginates at 12 while the summary reports the complete set.
	await expect(page.locator(bibItems)).toHaveCount(Math.min(combinedCount, 12));
});

test('a talk that has happened since the build leaves the upcoming block after hydration', async ({
	page,
	request
}) => {
	// Prerendered with the build's date, the page carries an "Upcoming" block
	// while any talk lies ahead of the build. A reader whose today is past every
	// talk must see it fold back into the record: no block, and the newest talk
	// heading the chronological list. An undated "Forthcoming" entry has no date
	// to pass, so it keeps the head of the list (sortUtils: forthcoming first,
	// by title) and is what the reader sees first when one exists.
	const { items } = (await (await request.get('/api/communications.json')).json()) as {
		items: { title: string; date?: string; dateISO?: string }[];
	};
	const forthcoming = items
		.filter((item) => /^(forthcoming|à paraître|a paraitre)$/i.test((item.date ?? '').trim()))
		.sort((a, b) => a.title.localeCompare(b.title));
	const newest =
		forthcoming[0] ?? items.reduce((a, b) => ((b.dateISO ?? '') > (a.dateISO ?? '') ? b : a));
	const plain = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

	await page.clock.setFixedTime(new Date('2100-01-01T12:00:00'));
	await page.goto('/conference-activity');
	await ready(page);
	await expect(page.getByRole('heading', { name: 'Upcoming', exact: true })).toHaveCount(0);
	await expect
		.poll(async () => plain(await page.locator('main .bib-list .bib-row').first().innerText()))
		.toContain(plain(newest.title));
});

test('the activities log "All" chips print what clearing their row returns', async ({ page }) => {
	await page.goto('/activities');
	await ready(page);
	const types = page.getByRole('group', { name: 'Types' });
	const tags = page.getByRole('group', { name: 'Tags' });
	const countOf = async (chip: Locator) =>
		Number((await chip.locator('.chip-count').innerText()).trim());

	// A type narrows the log; clearing the (empty) tag row returns that
	// narrowed log, not the whole of it.
	await types.getByRole('button').nth(1).click();
	await expect(types.getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true');
	const readout = page.locator('.facet-summary-stat');
	await expect(readout).toContainText('active');
	const shown = Number(/(\d+)\s+of\s+\d+/i.exec(await readout.innerText())?.[1]);
	expect(shown).toBeGreaterThan(0);
	const allTags = tags.getByRole('button', { name: /^All \d+$/ });
	await expect(allTags).toHaveAttribute('aria-pressed', 'true');
	expect(await countOf(allTags)).toBe(shown);
});

test('the chip counts and "All" narrow with the search, and the tally says so', async ({
	page
}) => {
	await page.goto('/publications');
	await ready(page);
	const typeAll = page.getByRole('group', { name: 'Type' }).getByRole('button', { name: /^All/ });
	const corpus = Number(await typeAll.locator('.chip-count').innerText());
	await page.getByRole('searchbox').fill('togo');
	await expect(page).toHaveURL(/q=togo/);
	const stat = page.locator('.facet-summary-stat');
	await expect(stat).toContainText('1 filter active');
	const shown = Number(/(\d+)\s+of\s+\d+/i.exec(await stat.innerText())?.[1]);
	expect(shown).toBeGreaterThan(0);
	expect(shown).toBeLessThan(corpus);
	// "All" prints exactly what clicking it produces: the searched list.
	await expect(typeAll.locator('.chip-count')).toHaveText(String(shown));
	await expect(stat).toBeInViewport();
	await expect(page.locator('.facet-summary-active')).toContainText(/Search: “togo”/i);
});

test('a search-only empty state offers exactly one clear control', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	await page.getByRole('searchbox').fill('zzzzqqxx');
	await expect(page.getByText(/No entries match/)).toBeVisible();
	await expect(page.getByRole('button', { name: /^Clear/ })).toHaveCount(1);
	await page.getByRole('button', { name: 'Clear search' }).click();
	await expect(page).toHaveURL(/\/publications$/);
	await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('the facet grid is closed by default and opens for a deep link into it', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	const toggle = page.getByRole('button', { name: /^More filters/ });
	const grid = page.getByRole('region', { name: 'More filters' });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(grid).toBeHidden();
	await expect(page.locator(bibItems).first()).toBeInViewport();
	await toggle.click();
	await expect(grid).toBeVisible();

	await page.goto('/publications?tag=Islam&country=togo');
	await ready(page);
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(grid).toBeVisible();
	await expect(grid.getByRole('button', { name: /^Islam/ })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(page.locator('.facet-summary-active')).toContainText(/Countries studied: Togo/i);
});

test('an old tag spelling in a shared link selects the renamed tag', async ({ page }) => {
	await page.goto('/publications?tag=AI');
	await ready(page);
	await expect(page.locator('.facet-summary-active')).toContainText(/Artificial Intelligence/i);
	await expect(page.locator('.facet-summary-stat')).toContainText('1 filter active');
});

test('the sort rides in the URL and Back from a record returns to the same page', async ({
	page
}) => {
	await page.goto('/publications');
	await ready(page);
	await expect(async () => {
		if (!page.url().includes('sort=citations'))
			await page.getByRole('button', { name: /^Cited/ }).click();
		await expect(page).toHaveURL(/\?sort=citations$/, { timeout: 1000 });
	}).toPass({ timeout: 15_000 });
	await expect(page.getByRole('button', { name: /^Cited/ })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	await page.getByRole('button', { name: 'Page 2', exact: true }).click();
	const first = page.locator(bibItems).first().locator('.bib-title-link');
	const title = await first.innerText();
	await first.click();
	await expect(page).toHaveURL(/\/publications\/[^/?#]+$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/publications\?sort=citations$/);
	await expect(page.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await expect(page.locator(bibItems).first().locator('.bib-title-link')).toHaveText(title);

	// A deep link with the sort applies it; the default order writes no parameter.
	await page.goto('/publications?sort=title');
	await ready(page);
	await expect(page.getByRole('button', { name: 'A–Z' })).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: /^Date/ }).click();
	await expect(page).toHaveURL(/\/publications$/);
});

test('the activities log searches through ?q= like the sibling indexes', async ({ page }) => {
	await page.goto('/activities?q=workshop');
	await ready(page);
	await expect(page.getByRole('searchbox', { name: 'Filter activities' })).toHaveValue('workshop');
	await expect(page.locator('.facet-summary-stat')).toContainText('1 filter active');
	await page.getByRole('searchbox', { name: 'Filter activities' }).fill('zzzzqqxx');
	await expect(page).toHaveURL(/q=zzzzqqxx/);
	await expect(page.getByRole('button', { name: /^Clear/ })).toHaveCount(1);
});

test('a co-author link by name selects the person, keyed on their id', async ({ page }) => {
	// Two spellings of one person, merged by the person id the records carry.
	// An active grid facet opens the grid itself.
	await page.goto('/publications?author=Mirco%20Schoenfeld');
	await ready(page);
	const row = page.getByRole('button', { name: /^Mirco Sch(ö|oe)nfeld/ });
	await expect(row).toHaveCount(1);
	await expect(row).toHaveAttribute('aria-pressed', 'true');
	// Any change writes the state back, naming the person by their key.
	await page.locator('.facet-tags .chip').first().click();
	await expect(page).toHaveURL(/author=mirco-schonfeld/);
});

test('the publications index filters by open access', async ({ page }) => {
	await page.goto('/publications?access=Open%20access');
	await ready(page);
	await expect(page.getByRole('button', { name: /^Open access \d+/ })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(page.getByText(/Access: Open access/)).toBeVisible();
});

test('a year bar narrows the list to its year, and pressed again gives the years back', async ({
	page
}) => {
	await page.goto('/publications');
	await ready(page);
	const bar = page.locator('.year-bar-hit[title^="2020:"]');
	const count = Number((await bar.getAttribute('title'))!.match(/: (\d+)/)![1]);
	await bar.click();
	await expect(page).toHaveURL(/2020/);
	await expect(page.locator(bibItems)).toHaveCount(count);
	await expect(page.locator('.year-bar-hit[title^="2019:"]')).toHaveClass(/--outside/);
	await bar.click();
	await expect(page).toHaveURL(/\/publications$/);
});

test('rare types wait behind one control, and a type that is set is always drawn', async ({
	page
}) => {
	const types = page.getByRole('group', { name: 'Type', exact: true });
	await page.goto('/publications');
	await ready(page);
	await expect(types.getByRole('button', { name: /^Reports/ })).toHaveCount(0);
	await types.getByRole('button', { name: /more/ }).click();
	await expect(types.getByRole('button', { name: /^Reports/ })).toBeVisible();

	await page.goto('/publications?type=report');
	await ready(page);
	await expect(types.getByRole('button', { name: /^Reports/ })).toHaveClass(/chip--selected/);
});

test('talks given at one place are all listed by their one map mark', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.route('**://basemaps.cartocdn.com/**/style.json', (route) =>
		route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
	);
	// Every talk held in the country shares one venue, so the map centres on it
	// and draws one mark whatever the zoom.
	await page.goto('/conference-activity?country=Niger');
	await ready(page);
	const talks = await page.locator(bibItems).count();
	expect(talks).toBeGreaterThan(1);
	await page.getByRole('button', { name: 'Map' }).click();
	const canvas = page.locator('.maplibregl-canvas');
	await expect(canvas).toBeVisible({ timeout: 15_000 });
	const popup = page.locator('.talks-map-popup');
	// The marks are drawn on the canvas, with no element to wait for.
	await expect(async () => {
		await canvas.click();
		await expect(popup).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 20_000 });
	await expect(popup.getByText(`${talks} talks here`)).toBeVisible();
	await expect(popup.locator('a[href*="/communications/"]')).toHaveCount(talks);
});

test('the year handles part again after a single year is selected', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	// The newest year: both handles sit at the end of the track, one over the other.
	const bar = page.locator('.year-bar-hit').last();
	const year = Number((await bar.getAttribute('title'))!.match(/^(\d{4})/)![1]);
	await bar.click();
	const toggle = page.getByRole('button', { name: /^More filters/ });
	if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
	const earliest = page.getByRole('slider', { name: 'Earliest year' });
	const latest = page.getByRole('slider', { name: 'Latest year' });
	await expect(earliest).toHaveAttribute('aria-valuenow', String(year));
	await expect(latest).toHaveAttribute('aria-valuenow', String(year));

	await latest.scrollIntoViewIfNeeded();
	const box = (await latest.boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x - 120, box.y + box.height / 2, { steps: 8 });
	await page.mouse.up();
	await expect(latest).toHaveAttribute('aria-valuenow', String(year));
	expect(Number(await earliest.getAttribute('aria-valuenow'))).toBeLessThan(year);
	await expect(page).toHaveURL(/year_min=\d{4}/);
});

test('a tag with no match left can still be switched off where it was set', async ({ page }) => {
	await page.goto('/activities?tag=Digital%20Humanities&q=zzzzqqxx');
	await ready(page);
	const chip = page
		.getByRole('group', { name: 'Tags' })
		.getByRole('button', { name: /^Digital Humanities/ });
	await expect(chip).toHaveAttribute('aria-pressed', 'true');
	await expect(chip).toContainText('0');
	await chip.click();
	await expect(page).toHaveURL(/\/activities\?q=zzzzqqxx$/);
});

for (const path of ['/publications', '/conference-activity', '/publications/citations'] as const) {
	test(`${path}: year-bar selection keeps More filters collapsed even after clearing`, async ({
		page
	}) => {
		await page.goto(path);
		await ready(page);

		const legend = page.locator('.index-hero-bars .year-bars-legend');
		await expect(legend).toContainText('Filter by year');
		await expect(legend).not.toContainText('Entries by year');

		const toggle = page.getByRole('button', { name: /^More filters/ });
		const grid = page.getByRole('region', { name: 'More filters' });
		const firstBar = page.locator('.year-bar-hit:not(:disabled)').first();
		const lastBar = page.locator('.year-bar-hit:not(:disabled)').last();

		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(grid).toBeHidden();

		// Selecting a year bar narrows the list and updates the summary without opening More filters.
		await firstBar.click();
		await expect(page).toHaveURL(/year_min=\d{4}&year_max=\d{4}/);
		await expect(page.locator('.facet-summary-active')).toContainText(/Years:/i);
		await expect(page.locator('.facet-summary-stat')).toContainText('1 filter active');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(grid).toBeHidden();

		// Clearing and selecting a year bar again must still keep More filters closed.
		await page.getByRole('button', { name: /Clear all/ }).click();
		await expect(page).toHaveURL(new RegExp(`${path}$`));
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');

		await lastBar.click();
		await expect(page).toHaveURL(/year_min=\d{4}&year_max=\d{4}/);
		await expect(page.locator('.facet-summary-active')).toContainText(/Years:/i);
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(grid).toBeHidden();

		// Toggling the same bar off and picking another keeps More filters closed too.
		await lastBar.click();
		await expect(page).toHaveURL(new RegExp(`${path}$`));
		await firstBar.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(grid).toBeHidden();

		// A manually opened panel remains user-controlled across clears and year-bar clicks.
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(grid).toBeVisible();
		await page.getByRole('button', { name: /Clear all/ }).click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(grid).toBeVisible();
		await lastBar.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(grid).toBeVisible();
	});
}

test('a year deep link applies the filter and summary without opening More filters', async ({
	page
}) => {
	await page.goto('/publications?year_min=2020&year_max=2020');
	await ready(page);

	const toggle = page.getByRole('button', { name: /^More filters/ });
	const grid = page.getByRole('region', { name: 'More filters' });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(grid).toBeHidden();
	await expect(page.locator('.facet-summary-active')).toContainText(/Years:\s*2020/i);
	await expect(page.locator('.facet-summary-stat')).toContainText('1 filter active');
	await expect(page.locator('.year-bar-hit[title^="2019:"]')).toHaveClass(/--outside/);

	await toggle.click();
	await expect(grid).toBeVisible();
	await expect(page.getByRole('slider', { name: 'Earliest year' })).toHaveAttribute(
		'aria-valuenow',
		'2020'
	);
	await expect(page.getByRole('slider', { name: 'Latest year' })).toHaveAttribute(
		'aria-valuenow',
		'2020'
	);
});

test('mobile and tablet consolidate filters behind an initially collapsed disclosure in logical tab order', async ({
	page
}) => {
	for (const viewport of [
		{ width: 768, height: 1024 },
		{ width: 390, height: 844 }
	]) {
		await page.setViewportSize(viewport);
		await page.goto('/publications');
		await ready(page);

		// Search, tally, sort, export and the consolidated disclosure stay outside.
		await expect(page.getByRole('searchbox', { name: 'Filter publications' })).toBeVisible();
		await expect(page.locator('.facet-summary-stat')).toBeVisible();
		await expect(page.getByRole('group', { name: 'Sort publications' })).toBeVisible();
		await expect(page.getByRole('link', { name: /Download BibTeX/ })).toBeVisible();

		const toggle = page.getByRole('button', { name: /^Filters/ });
		await expect(toggle).toBeVisible();
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(page.locator('#entity-quick-facets')).toBeHidden();
		await expect(page.getByRole('region', { name: 'More filters' })).toBeHidden();

		// Opening via keyboard reveals Type, Language, Access and additional facets
		// directly after the toggle in DOM and tab order.
		await toggle.focus();
		await page.keyboard.press('Enter');
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(page.locator('#entity-quick-facets')).toBeVisible();
		await expect(page.getByRole('group', { name: 'Type', exact: true })).toBeVisible();
		await expect(page.getByRole('group', { name: 'Language', exact: true })).toBeVisible();
		await expect(page.getByRole('group', { name: 'Access', exact: true })).toBeVisible();
		await expect(page.getByRole('region', { name: 'More filters' })).toBeVisible();

		await page.keyboard.press('Tab');
		const focusedInQuickFacets = await page.evaluate(
			() => !!document.activeElement?.closest('#entity-quick-facets .type-chips')
		);
		expect(focusedInQuickFacets, `Tab after Filters enters Type chips at ${viewport.width}px`).toBe(
			true
		);

		// Selecting consolidated facets updates the external summary and toggle count.
		await page.getByRole('button', { name: /^Books/ }).click();
		await page.getByRole('button', { name: /^Open access/ }).click();
		await expect(page.locator('.facet-summary-active')).toContainText(/Type: Book\b/i);
		await expect(page.locator('.facet-summary-active')).toContainText(/Access: Open access/i);

		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(toggle).toHaveText(/Filters\s+2/);
		await expect(page.locator('#entity-quick-facets')).toBeHidden();
		await expect(page.getByRole('button', { name: /Clear all/ })).toBeVisible();

		await page.getByRole('button', { name: /Clear all/ }).click();
		await expect(page).toHaveURL(/\/publications$/);
		await expect(toggle).toHaveText(/^Filters/);
		await expect(toggle).not.toHaveText(/\d/);
	}
});

test.describe('phone layout, legibility, touch targets, and 320px reflow', () => {
	test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

	test('390x844 publications index keeps first title and Cite visible with legible controls and 44px targets', async ({
		page
	}) => {
		await page.goto('/publications');
		await ready(page);

		expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);

		// Compact chart with interactive label.
		await expect(page.locator('.index-hero-bars .year-bars-legend')).toContainText(
			'Filter by year'
		);
		const chartBox = (await page.locator('.index-hero-bars .year-bars').boundingBox())!;
		expect(chartBox.height).toBeLessThanOrEqual(48);

		// Search text is at least 16px to prevent mobile zoom and meets the 44px touch floor.
		const search = page.getByRole('searchbox', { name: 'Filter publications' });
		const searchMetrics = await search.evaluate((el) => ({
			fontSize: parseFloat(getComputedStyle(el).fontSize),
			height: el.getBoundingClientRect().height
		}));
		expect(searchMetrics.fontSize).toBeGreaterThanOrEqual(16);
		expect(searchMetrics.height).toBeGreaterThanOrEqual(43.5);

		// Controls sit in the 12-13px band and meet the 44px touch floor.
		for (const control of [
			page.getByRole('button', { name: /^Filters/ }),
			page.getByRole('link', { name: /Download BibTeX/ }),
			page.getByRole('button', { name: /^Date/ }),
			page.getByRole('button', { name: 'A–Z' }),
			page.getByRole('button', { name: /^Cited/ })
		]) {
			const metrics = await control.evaluate((el) => ({
				fontSize: parseFloat(getComputedStyle(el).fontSize),
				width: el.getBoundingClientRect().width,
				height: el.getBoundingClientRect().height
			}));
			expect(metrics.fontSize).toBeGreaterThanOrEqual(12);
			expect(metrics.fontSize).toBeLessThanOrEqual(13.5);
			expect(metrics.width).toBeGreaterThanOrEqual(43.5);
			expect(metrics.height).toBeGreaterThanOrEqual(43.5);
		}

		// First actual publication title and Cite button fit inside the initial 390x844 viewport.
		const firstItem = page.locator(bibItems).first();
		const titleBox = (await firstItem.locator('.bib-title-link').boundingBox())!;
		const citeBox = (await firstItem.locator('.bib-cite').boundingBox())!;
		expect(titleBox.y).toBeGreaterThanOrEqual(0);
		expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(844);
		expect(citeBox.y).toBeGreaterThanOrEqual(0);
		expect(citeBox.y + citeBox.height).toBeLessThanOrEqual(844);
		expect(citeBox.height).toBeGreaterThanOrEqual(43.5);

		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(1);
	});

	test('narrow 320px viewports avoid horizontal overflow collapsed and expanded', async ({
		page
	}) => {
		await page.setViewportSize({ width: 320, height: 568 });

		for (const path of ['/publications', '/conference-activity', '/publications/citations']) {
			await page.goto(path);
			await ready(page);

			const collapsedOverflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(collapsedOverflow, `${path} collapsed at 320px`).toBeLessThanOrEqual(1);

			const toggle = page.getByRole('button', { name: /^Filters/ });
			await toggle.click();
			await expect(toggle).toHaveAttribute('aria-expanded', 'true');

			const expandedOverflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(expandedOverflow, `${path} expanded at 320px`).toBeLessThanOrEqual(1);
		}
	});
});
