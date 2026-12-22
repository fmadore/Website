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
