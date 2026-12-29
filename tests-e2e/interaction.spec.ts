import { test, expect, ready } from './fixtures';

test('a deck that has loaded survives going fullscreen', async ({ page }) => {
	await page.clock.install();
	await page.route('https://slides.frederickmadore.com/**', (route) =>
		route.fulfill({ contentType: 'text/html', body: '<!doctype html><p>Deck</p>' })
	);
	await page.goto('/communications/beyond-keywords-ai-iwac-mcp-2026');
	await ready(page);
	await page.getByRole('button', { name: /^View slides/ }).click();
	const deck = page.locator('iframe.deck-frame');
	await expect(deck.contentFrame().getByText('Deck')).toBeVisible();
	await page.getByRole('button', { name: 'Fullscreen' }).click();
	// Well past the watchdog that drops a deck which never loads.
	await page.clock.runFor(30_000);
	await expect(deck).toBeAttached();
	await expect(page.getByText('The deck could not be loaded.')).toHaveCount(0);
});

test('Back closes the mobile menu and lets the page scroll', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 });
	await page.goto('/');
	await ready(page);
	await page.getByRole('button', { name: 'Open navigation menu' }).click();
	await page.locator('#mobile-menu').getByRole('link', { name: 'Teaching' }).click();
	await expect(page).toHaveURL(/\/teaching$/);
	await page.getByRole('button', { name: 'Open navigation menu' }).click();
	await expect(page.locator('#mobile-menu')).toHaveClass(/active/);
	await page.goBack();
	await expect(page).toHaveURL(/:\d+\/$/);
	await expect(page.locator('#mobile-menu')).not.toHaveClass(/active/);
	expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
});

test('every timeline mark opens its own record from its centre', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/cv/timeline');
	await ready(page);
	const plot = page.locator('.timeline-svg');
	await plot.scrollIntoViewIfNeeded();
	// Real pointer events at each drawn mark, read back from the mark they light up.
	const wrong = await page.evaluate(async () => {
		const missed: string[] = [];
		for (const mark of document.querySelectorAll<SVGGElement>('.mark[data-mark]')) {
			const box = mark.querySelector('.timeline-point, .timeline-bar')!.getBoundingClientRect();
			const at = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
			const target = document.elementFromPoint(at.clientX, at.clientY)?.closest('.mark');
			target?.dispatchEvent(new PointerEvent('pointermove', { ...at, bubbles: true }));
			await new Promise(requestAnimationFrame);
			if (!mark.classList.contains('hovered')) missed.push(mark.getAttribute('aria-label')!);
		}
		return missed;
	});
	expect(wrong).toEqual([]);

	const crowded = page.locator('.mark:has(.timeline-point)').nth(40);
	const box = (await crowded.locator('.timeline-point').boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await expect(crowded).toHaveClass(/selected/);
	await expect(crowded).toBeFocused();
});

test('the institution network lets the page scroll and zooms with Ctrl', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/conference-activity/visualisations');
	await ready(page);
	const plot = page.locator('.network-svg');
	await plot.scrollIntoViewIfNeeded();
	await expect(plot.locator('.node').first()).toBeAttached({ timeout: 15_000 });
	const box = (await plot.boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + 60);
	const layer = plot.locator('> g').first();
	const before = await layer.getAttribute('transform');
	const top = await page.evaluate(() => window.scrollY);

	await page.keyboard.down('Control');
	await page.mouse.wheel(0, -100);
	await page.keyboard.up('Control');
	await expect.poll(() => layer.getAttribute('transform')).not.toBe(before);
	expect(await page.evaluate(() => window.scrollY)).toBe(top);

	const zoomed = await layer.getAttribute('transform');
	await page.mouse.wheel(0, 300);
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(top + 200);
	expect(await layer.getAttribute('transform')).toBe(zoomed);
});

test('a network search says where a name below the cut ranks', async ({ page }) => {
	await page.goto('/conference-activity/visualisations');
	await ready(page);
	const section = page.locator('section').filter({ has: page.getByLabel('Search co-presenters') });
	const field = section.getByLabel('Search co-presenters');
	const last = await section.locator('datalist option').last().getAttribute('value');
	await field.fill(last!);
	await expect(section.locator('.search-status')).toHaveText(
		new RegExp(`^${last} ranks \\d+ of \\d+, outside the 20 shown\\.$`)
	);
	await field.fill('zzzz');
	await expect(section.locator('.search-status')).toHaveText('No co-presenters match “zzzz”.');
});

test('a section chosen from the CV contents takes keyboard focus', async ({ page }) => {
	await page.goto('/cv');
	await ready(page);
	const trigger = page.getByRole('button', { name: 'Contents' });
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await trigger.click();
	await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	const contents = page.getByRole('navigation', { name: 'CV table of contents' });
	await expect(contents).toBeVisible();

	// Escape closes the overlay and returns focus to the Contents button.
	await page.keyboard.press('Escape');
	await expect(contents).toHaveCount(0);
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await expect(trigger).toBeFocused();

	// Choosing a section closes the panel and moves focus to its heading.
	await page.keyboard.press('Enter');
	await expect(contents).toBeVisible();
	await contents.getByRole('button', { name: /^Awards/ }).focus();
	await page.keyboard.press('Enter');
	await expect(contents).toHaveCount(0);
	await expect(page.locator('#cv-awards h3').first()).toBeFocused();
});

test('CV contents sits in the actions row, fits on screen, and hides in print', async ({
	page
}) => {
	await page.goto('/cv');
	await ready(page);
	const actions = page.locator('.cv-actions');
	const trigger = actions.getByRole('button', { name: 'Contents' });
	const timeline = actions.getByRole('link', { name: 'Timeline' });
	const pdf = actions.getByRole('button', { name: 'Download PDF' });
	const panel = page.getByRole('navigation', { name: 'CV table of contents' });

	for (const width of [1440, 1280, 1024, 768, 390, 320]) {
		await page.setViewportSize({ width, height: 720 });
		await page.evaluate(() => window.scrollTo(0, 0));
		await expect(trigger).toBeVisible();
		await expect(timeline).toBeVisible();
		await expect(pdf).toBeVisible();

		// In flow beside Timeline and Download PDF: never fixed or sticky over text.
		expect(
			await trigger.evaluate((el) => {
				let node: Element | null = el;
				while (node) {
					const pos = getComputedStyle(node).position;
					if (pos === 'fixed' || pos === 'sticky') return pos;
					node = node.parentElement;
				}
				return 'static';
			}),
			`${width}px: Contents control must not float`
		).toBe('static');

		// Opening the overlay keeps the panel within the viewport horizontally and
		// closes cleanly on an outside click.
		await trigger.click();
		await expect(panel).toBeVisible();
		const box = (await panel.boundingBox())!;
		expect(box.x, `${width}px: panel starts on screen`).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width, `${width}px: panel ends on screen`).toBeLessThanOrEqual(width + 1);
		await page.mouse.click(4, 4);
		await expect(panel).toHaveCount(0);
	}

	// Print hides the Contents control and actions bar completely.
	await page.emulateMedia({ media: 'print' });
	await expect(trigger).toBeHidden();
	await expect(actions).toBeHidden();
});

test('clearing the years keeps keyboard focus in the filters', async ({ page }) => {
	await page.goto('/publications?year_min=2020&year_max=2022');
	await ready(page);
	const clear = page.getByRole('button', { name: 'Clear years' });
	if (!(await clear.isVisible())) await page.getByRole('button', { name: /^More filters/ }).click();
	await clear.focus();
	await page.keyboard.press('Enter');
	await expect(clear).toHaveCount(0);
	await expect(page.locator('main input[type="search"]')).toBeFocused();
});

test('Back from a digital humanities project returns to its page of the catalogue', async ({
	page
}) => {
	await page.goto('/digital-humanities');
	await ready(page);
	await page.getByRole('button', { name: 'Page 2' }).click();
	const entry = page.locator('#dh-catalogue h3 a').first();
	const title = await entry.innerText();
	await entry.click();
	await expect(page).toHaveURL(/\/digital-humanities\/[^/]+$/);
	await page.goBack();
	await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await expect(entry).toHaveText(title);
});

test('raising the volume of a muted recording unmutes it', async ({ page }) => {
	await page.goto('/research/religious-activism-campuses-togo-benin');
	await ready(page);
	await page.getByRole('button', { name: 'Mute', exact: true }).click();
	const muted = () => page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.muted);
	expect(await muted()).toBe(true);
	await page.getByRole('slider', { name: 'Volume' }).press('ArrowRight');
	await expect(page.getByRole('button', { name: 'Mute', exact: true })).toBeVisible();
	expect(await muted()).toBe(false);
});

test('unmuting a recording turned down to zero brings its sound back', async ({ page }) => {
	await page.goto('/research/religious-activism-campuses-togo-benin');
	await ready(page);
	const slider = page.getByRole('slider', { name: 'Volume' });
	await slider.press('Home');
	await expect(slider).toHaveAttribute('aria-valuetext', '0%');
	await page.getByRole('button', { name: 'Unmute', exact: true }).click();
	await expect(slider).toHaveAttribute('aria-valuetext', '50%');
	const state = await page
		.locator('audio')
		.evaluate(({ muted, volume }: HTMLAudioElement) => ({ muted, volume }));
	expect(state).toEqual({ muted: false, volume: 0.5 });
});

test('leaving a chart mark for blank paper clears its tooltip', async ({ page, isMobile }) => {
	test.skip(isMobile, 'a finger does not hover');
	await page.goto('/publications/visualisations');
	await ready(page);
	const tooltip = page.getByRole('tooltip');

	const matrix = page.locator('svg.matrix-svg');
	await matrix.scrollIntoViewIfNeeded();
	await matrix.locator('.matrix-cell').first().hover();
	await expect(tooltip).toBeVisible();
	// The corner between the two sets of labels: inside the drawing, on no mark.
	await matrix.hover({ position: { x: 4, y: 4 } });
	await expect(tooltip).toHaveCount(0);
	await expect(matrix.locator('.matrix-cell--dim')).toHaveCount(0);

	// Each term answers over both of its labels.
	const label = matrix.locator('.label-hit[aria-hidden="true"]').first();
	await label.hover();
	await expect(tooltip).toContainText(/Publications: \d+/);

	// This plate is drawn once its section is near the screen.
	await page.locator('#per-year').scrollIntoViewIfNeeded();
	const years = page.locator('svg.stack-svg');
	await years.locator('.stack-hit').last().hover();
	await expect(tooltip).toBeVisible();
	await years.hover({ position: { x: 2, y: 2 } });
	await expect(tooltip).toHaveCount(0);
});

test('a citation opens a whole card, clear of the masthead', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/research/dh-ai-african-studies');
	await ready(page);
	const card = page.locator('.preview-card.positioned');
	for (const citation of await page.locator('.item-reference a').all()) {
		await citation.evaluate((el) => {
			// The middle of the window, where the room above and below is least.
			window.scrollBy({
				top: el.getBoundingClientRect().top - innerHeight / 2,
				behavior: 'instant'
			});
		});
		await citation.hover();
		// Its last line is in view, so nothing of the card is left to scroll to.
		await expect(card.getByText('View full details')).toBeInViewport({ ratio: 1 });
		const clearance = await card.evaluate((el) => {
			const masthead = document.querySelector('.site-header')!.getBoundingClientRect().bottom;
			return el.getBoundingClientRect().top - Math.max(0, masthead);
		});
		expect(clearance, 'the card starts below the masthead').toBeGreaterThanOrEqual(0);
		await page.keyboard.press('Escape');
		await page.mouse.move(2, 400);
		await expect(card).toHaveCount(0);
	}
});

test('a timeline record opens without its tooltip', async ({ page }) => {
	await page.goto('/cv/timeline');
	await ready(page);
	const mark = page.locator('.mark[data-mark="25"]');
	await mark.focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('tooltip')).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page.locator('.detail-card')).toBeVisible();
	await expect(page.getByRole('tooltip')).toHaveCount(0);
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('tooltip')).toBeVisible();
});

test('the back-to-top control stays clear of content and footer links across widths', async ({
	page
}) => {
	await page.goto('/teaching');
	await ready(page);

	const disjoint = (
		a: { x: number; y: number; width: number; height: number },
		b: { x: number; y: number; width: number; height: number }
	) =>
		a.x + a.width <= b.x || a.x >= b.x + b.width || a.y + a.height <= b.y || a.y >= b.y + b.height;

	// Narrower layouts (no wide margin beside the 1280px rail): in flow before
	// the footer, never fixed over reading text or footer links.
	for (const width of [1440, 1366, 1280, 1024, 768, 390, 320]) {
		await page.setViewportSize({ width, height: 700 });
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		const button = page.getByRole('button', { name: 'Back to top' });
		await expect(button).toBeVisible();
		await expect(button).not.toHaveCSS('position', 'fixed');
		const top = (await button.boundingBox())!;
		const footer = (await page.locator('footer.site-footer').boundingBox())!;
		expect(top.y + top.height, `${width}px: above the footer`).toBeLessThanOrEqual(footer.y + 1);
		for (const link of await page.locator('footer a').all()) {
			const box = (await link.boundingBox())!;
			expect(disjoint(box, top), `${width}px: ${await link.innerText()}`).toBe(true);
		}
	}

	// Wide layouts: floats strictly in the right margin outside the reading rail.
	for (const width of [1600, 1920]) {
		await page.setViewportSize({ width, height: 700 });
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		const button = page.getByRole('button', { name: 'Back to top' });
		await expect(button).toBeVisible();
		await expect(button).toHaveCSS('position', 'fixed');
		const top = (await button.boundingBox())!;
		const rail = (await page.locator('#main > .container').boundingBox())!;
		expect(top.x, `${width}px: strictly outside reading column`).toBeGreaterThanOrEqual(
			rail.x + rail.width
		);
		expect(top.x + top.width, `${width}px: inside viewport`).toBeLessThanOrEqual(width);
		for (const link of await page.locator('footer a').all()) {
			const box = (await link.boundingBox())!;
			expect(disjoint(box, top), `${width}px: ${await link.innerText()}`).toBe(true);
		}
	}
});

test('the credits of a talk’s map say they open in a new tab', async ({ page }) => {
	const credit = '<a href="https://example.org/" target="_blank">Example Basemap</a>';
	await page.route('**://basemaps.cartocdn.com/**/style.json', (route) =>
		route.fulfill({
			json: {
				version: 8,
				sources: {
					land: {
						type: 'geojson',
						data: { type: 'FeatureCollection', features: [] },
						attribution: credit
					}
				},
				layers: [{ id: 'land', type: 'fill', source: 'land' }]
			}
		})
	);
	// Tall enough for the whole of the pinned rail the map sits in.
	await page.setViewportSize({ width: 1280, height: 1800 });
	await page.goto('/communications/responsible-ai-access-mcp-server-2026');
	await ready(page);
	const map = page.locator('.comm-map');
	await map.scrollIntoViewIfNeeded();
	const credits = map.getByRole('link', { name: 'Example Basemap (opens in new tab)' });
	await expect(credits).toBeVisible({ timeout: 15_000 });
	// The map is as tall as its plate, which would otherwise cut off its foot.
	await expect(credits).toBeInViewport({ ratio: 1 });
});

test('a country’s map popup opens every talk it counts', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.route('**://basemaps.cartocdn.com/**/style.json', (route) =>
		route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
	);
	await page.goto('/conference-activity/visualisations');
	await ready(page);
	const section = page.locator('#venue-locations');
	await section.scrollIntoViewIfNeeded();
	const marker = section.locator('.location-marker[aria-label^="Germany:"]');
	await expect(marker).toBeVisible();
	const count = Number((await marker.getAttribute('aria-label'))!.match(/: (\d+)/)![1]);
	await marker.press('Enter');
	const popup = section.locator('.location-popup');
	const more = popup.locator('.more-items summary');
	await expect(more.first()).toBeVisible();
	for (const summary of await more.all()) await summary.press('Enter');
	const links = popup.locator('.item-link');
	await expect(links).toHaveCount(count);
	for (const link of await links.all()) await expect(link).toBeVisible();
	await expect(popup).toContainText(`${count} talks`);
});

test('map markers and popups keep the site’s type and ground', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
	await page.route('**://basemaps.cartocdn.com/**/style.json', (route) =>
		route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
	);
	await page.goto('/conference-activity/visualisations');
	await ready(page);
	const section = page.locator('#venue-locations');
	await section.scrollIntoViewIfNeeded();
	const marker = section.locator('.location-marker[aria-label^="Germany:"]');
	await expect(marker).toBeVisible();
	await expect(marker.locator('text')).toHaveCSS('font-family', /^"?Spline Sans Mono/);

	await marker.press('Enter');
	const popup = section.locator('.maplibregl-popup');
	await expect(popup).toBeVisible();
	// MapLibre picks the side as it opens; every side must match the card.
	const tips = await popup.evaluate((el) => {
		const card = getComputedStyle(el.querySelector('.maplibregl-popup-content')!).backgroundColor;
		const tip = el.querySelector('.maplibregl-popup-tip')!;
		const anchors = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
		return Object.entries(anchors).map(([anchor, side]) => {
			el.setAttribute('class', `maplibregl-popup maplibregl-popup-anchor-${anchor}`);
			return getComputedStyle(tip).getPropertyValue(`border-${side}-color`) === card;
		});
	});
	expect(tips).toEqual([true, true, true, true]);
});

test('closing a timeline record returns focus to its mark', async ({ page }) => {
	await page.goto('/cv/timeline');
	await ready(page);
	const mark = page.locator('.mark[data-mark="25"]');
	await mark.press('Enter');
	const close = page.getByRole('button', { name: 'Close record details' });
	await close.press('Enter');
	await expect(close).toHaveCount(0);
	await expect(mark).toBeFocused();

	// Closed with the mouse, the pointer is elsewhere: no tooltip opens for it.
	await mark.press('Enter');
	await close.click();
	await expect(mark).toBeFocused();
	await expect(page.locator('.tooltip-card')).toHaveCount(0);
});
