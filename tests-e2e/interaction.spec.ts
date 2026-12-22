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
