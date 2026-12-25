import { test, expect, ready } from './fixtures';

async function cachedPage(page: import('@playwright/test').Page) {
	await page.waitForFunction(async () => {
		const assets = performance
			.getEntriesByType('resource')
			.map(({ name }) => name)
			.filter((url) => /\/app\/immutable\/.*\.(?:js|css)$/.test(url));
		const cached = await Promise.all(
			[location.origin + location.pathname, ...assets].map((url) => caches.match(url))
		);
		return cached.every(Boolean);
	});
}

test('the app owns exactly one service-worker registration', async ({ page }) => {
	await page.goto('/');
	await ready(page);
	await page.waitForFunction(async () => {
		if (!('serviceWorker' in navigator)) return false;
		await navigator.serviceWorker.ready;
		return true;
	});

	const registrations = await page.evaluate(async () => {
		const items = await navigator.serviceWorker.getRegistrations();
		return items.map(({ scope }) => scope);
	});
	expect(registrations).toEqual([new URL(page.url()).origin + '/']);
});

test('visited pages reload offline and unvisited pages show the offline document', async ({
	page,
	context
}) => {
	await page.goto('/');
	await ready(page);
	await page.waitForFunction(() => !!navigator.serviceWorker.controller);
	await page.goto('/publications?type=book');
	await ready(page);
	await expect(page.getByRole('button', { name: /^Books/ })).toHaveClass(/chip--selected/);
	await page.waitForFunction(
		async () => !!(await caches.match(location.origin + location.pathname))
	);
	await context.setOffline(true);
	await page.reload();
	await ready(page);
	await expect(page.getByRole('button', { name: /^Books/ })).toHaveClass(/chip--selected/);
	await page.goto('/not-previously-visited-offline');
	await expect(page.getByRole('heading', { level: 1 })).toContainText('offline');
});

test('client-side visits to an index and detail page survive offline reloads', async ({
	page,
	context
}) => {
	// Bootstrap modules loaded before worker control must be in CacheStorage;
	// the browser's HTTP cache must not make an incomplete offline cache pass.
	const network = await context.newCDPSession(page);
	await network.send('Network.setCacheDisabled', { cacheDisabled: true });
	await page.addInitScript(() => {
		if (sessionStorage.getItem('worker-started')) return;
		const register = navigator.serviceWorker.register.bind(navigator.serviceWorker);
		const gate = new Promise<void>((resolve) => {
			(window as Window & { startWorker?: () => void }).startWorker = () => {
				sessionStorage.setItem('worker-started', 'true');
				resolve();
			};
		});
		navigator.serviceWorker.register = async (...args) => {
			await gate;
			return register(...args);
		};
	});
	await page.goto('/');
	await ready(page);
	expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(false);
	await page.evaluate(() => {
		(window as Window & { startWorker?: () => void }).startWorker?.();
	});
	await page.waitForFunction(() => !!navigator.serviceWorker.controller);
	await page.evaluate(() => {
		(window as Window & { navigationMarker?: boolean }).navigationMarker = true;
	});
	await page.getByRole('link', { name: 'Publications', exact: true }).first().click();
	await expect(page).toHaveURL(/\/publications$/);
	expect(
		await page.evaluate(() => (window as Window & { navigationMarker?: boolean }).navigationMarker)
	).toBe(true);
	await page.getByRole('button', { name: /^Books/ }).click();
	await expect(page).toHaveURL(/type=book/);
	await cachedPage(page);
	await network.send('Network.clearBrowserCache');
	await context.setOffline(true);
	await page.reload();
	await ready(page);
	await expect(page.getByRole('button', { name: /^Books/ })).toHaveClass(/chip--selected/);
	await context.setOffline(false);
	await page.locator('.bib-item a[href^="/publications/"]').first().click();
	await expect(page).toHaveURL(/\/publications\/[^?]+$/);
	const title = await page.getByRole('heading', { level: 1 }).textContent();
	await cachedPage(page);
	await network.send('Network.clearBrowserCache');
	await context.setOffline(true);
	await page.reload();
	await ready(page);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!);
});

/* Firefox can put a busy page under its very first worker before that worker
 * reports `installed`, and a page opened beside another can find it waiting. */
for (const order of ['in charge', 'waiting'] as const) {
	test(`a first visit offers no update when its worker is already ${order}`, async ({ page }) => {
		await page.addInitScript((order) => {
			const worker = Object.assign(new EventTarget(), { state: 'installing' });
			const manager = Object.assign(new EventTarget(), { controller: null as object | null });
			const registration = Object.assign(new EventTarget(), {
				installing: order === 'in charge' ? worker : null,
				waiting: order === 'waiting' ? worker : null
			});
			const register = async () => {
				// After the page has its registration, and listens.
				setTimeout(() => {
					if (order === 'in charge') manager.controller = worker;
					worker.state = 'installed';
					worker.dispatchEvent(new Event('statechange'));
					document.documentElement.dataset.workerReported = 'true';
				});
				return registration;
			};
			Object.assign(manager, { register });
			Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: manager });
		}, order);
		await page.goto('/');
		await ready(page);
		await expect(page.locator('html')).toHaveAttribute('data-worker-reported', 'true');
		await page.evaluate(
			() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
		);
		await expect(page.getByRole('heading', { name: 'Update available' })).toHaveCount(0);
	});
}

/** Exercise the update prompt deterministically; caching itself uses a real worker above. */
async function waitingUpdate(page: import('@playwright/test').Page) {
	await page.addInitScript(() => {
		const manager = Object.assign(new EventTarget(), { controller: {} });
		const registration = Object.assign(new EventTarget(), {
			installing: null,
			waiting: sessionStorage.getItem('update-accepted')
				? null
				: {
						postMessage(message: { type: string }) {
							if (message.type === 'SKIP_WAITING') {
								sessionStorage.setItem('update-accepted', 'true');
								manager.dispatchEvent(new Event('controllerchange'));
							}
						}
					}
		});
		Object.assign(manager, { register: async () => registration });
		Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: manager });
	});
	await page.goto('/');
	await ready(page);
	await expect(page.getByRole('heading', { name: 'Update available' })).toBeVisible();
}

test('deferring an update keeps the page and reoffers it after navigation', async ({ page }) => {
	await waitingUpdate(page);
	await page.getByRole('button', { name: 'Later', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Update available' })).toHaveCount(0);
	await page.getByRole('link', { name: 'Publications', exact: true }).first().click();
	await expect(page).toHaveURL(/\/publications$/);
	await expect(page.getByRole('heading', { name: 'Update available' })).toBeVisible();
});

test('accepting an update activates the worker and reloads the document', async ({ page }) => {
	await waitingUpdate(page);
	const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
	await page.getByRole('button', { name: 'Reload', exact: true }).click();
	await navigated;
	await ready(page);
	expect(await page.evaluate(() => sessionStorage.getItem('update-accepted'))).toBe('true');
	await expect(page.getByRole('heading', { name: 'Update available' })).toHaveCount(0);
});

test('Reload still works once another tab has activated the update', async ({ page }) => {
	await waitingUpdate(page);
	// The worker this page was offering is no longer waiting: it is in charge.
	await page.evaluate(async () => {
		const registration = await navigator.serviceWorker.register('');
		Object.assign(registration, { waiting: null });
		sessionStorage.setItem('update-accepted', 'true');
	});
	const navigated = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
	await page.getByRole('button', { name: 'Reload', exact: true }).click();
	await navigated;
	await ready(page);
	await expect(page.getByRole('heading', { name: 'Update available' })).toHaveCount(0);
});
