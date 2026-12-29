import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFile } from 'node:fs/promises';
import { test, expect, ready } from './fixtures';

// Network failure injection must not be bypassed by the service-worker cache.
test.use({ serviceWorkers: 'block' });

test('BibTeX export contains the selected record', async ({ page }) => {
	await page.goto('/publications/beninese-imam-election-2022');
	await ready(page);
	const downloaded = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Download BibTeX', exact: true }).click();
	const file = await downloaded;
	expect(file.suggestedFilename()).toBe('beninese-imam-election-2022.bib');
	const text = await readFile((await file.path())!, 'utf8');
	expect(text).toMatch(/^@\w+\{/);
	expect(text).toContain('title');
	expect(text).toMatch(/imam/i);
});

test('the publications index downloads every reference, or the filtered ones', async ({ page }) => {
	await page.goto('/publications');
	await ready(page);
	const all = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Download BibTeX' }).click();
	const everything = await all;
	// The local server names the file itself; GitHub Pages leaves it to the link.
	expect(everything.suggestedFilename()).toMatch(/publications\.bib$/);
	const keys = (text: string) => [...text.matchAll(/^@\w+\{([^,]+),/gm)].map((match) => match[1]);
	const total = keys(await readFile((await everything.path())!, 'utf8')).length;

	const chip = page.getByRole('button', { name: /^Open access \d+/ });
	await chip.click();
	await expect(page).toHaveURL(/access=/);
	const count = Number((await chip.innerText()).match(/\d+/)![0]);
	expect(count).toBeLessThan(total);
	const some = page.waitForEvent('download');
	await page.getByRole('link', { name: `Download BibTeX ${count}` }).click();
	const selection = await some;
	expect(selection.suggestedFilename()).toBe('madore-publications-selection.bib');
	expect(keys(await readFile((await selection.path())!, 'utf8'))).toHaveLength(count);
});

test('a failed BibTeX export says so and can be tried again', async ({ page }) => {
	await page.goto('/publications?access=Open%20access');
	await ready(page);
	await page.route('**/publications.bib', (route) => route.abort());
	await page.getByRole('link', { name: /^Download BibTeX/ }).click();
	const retry = page.getByRole('link', { name: 'Download failed, try again' });
	await expect(retry).toBeVisible();
	await page.unroute('**/publications.bib');
	const downloaded = page.waitForEvent('download');
	await retry.click();
	expect((await downloaded).suggestedFilename()).toBe('madore-publications-selection.bib');
	await expect(page.getByRole('link', { name: /^Download BibTeX/ })).toBeVisible();
});

test('a failed BibTeX export is forgotten once the filters change', async ({ page }) => {
	await page.goto('/publications?access=Open%20access');
	await ready(page);
	await page.route('**/publications.bib', (route) => route.abort());
	await page.getByRole('link', { name: /^Download BibTeX/ }).click();
	const failed = page.getByRole('link', { name: 'Download failed, try again' });
	await expect(failed).toBeVisible();
	await page.getByRole('button', { name: /^Open access \d+/ }).click();
	await expect(failed).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Download BibTeX', exact: true })).toBeVisible();
});

test('a poster talk prints its poster and downloads the PDF', async ({ page }) => {
	await page.goto('/communications/responsible-ai-access-mcp-server-2026');
	await ready(page);
	await expect(page.getByRole('heading', { name: 'Poster', exact: true })).toBeVisible();
	await expect(page.locator('#poster img.plate')).toBeVisible();
	const downloaded = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Download PDF', exact: true }).click();
	const file = await downloaded;
	expect(file.suggestedFilename()).toBe('responsible-ai-access-mcp-server-2026-poster.pdf');
	const bytes = await readFile((await file.path())!);
	expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});

for (const fontMode of ['loaded', 'failed', 'stalled'] as const) {
	test(`CV PDF preserves content with ${fontMode} fonts`, async ({ page }) => {
		test.setTimeout(60000);
		if (fontMode === 'failed') await page.route('**/fonts/pdf/**', (route) => route.abort());
		if (fontMode === 'stalled') await page.route('**/fonts/pdf/**', () => {});
		await page.goto('/cv');
		await ready(page);
		expect(await page.locator('#cv-content .cv-section-wrapper').count()).toBeGreaterThan(15);
		const downloaded = page.waitForEvent('download');
		await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
		const file = await downloaded;
		const bytes = await readFile((await file.path())!);
		expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
		expect(bytes.toString('latin1')).toContain('%%EOF');
		expect(bytes.toString('latin1').match(/\/Type \/Page\b/g)!.length).toBeGreaterThan(3);
		expect(bytes.length).toBeGreaterThan(20000);
		const loadingTask = getDocument({
			data: new Uint8Array(bytes),
			verbosity: 0,
			useSystemFonts: true
		});
		const pdf = await loadingTask.promise;
		try {
			const text: string[] = [];
			const urls: string[] = [];
			for (let i = 1; i <= pdf.numPages; i++) {
				const pdfPage = await pdf.getPage(i);
				const content = await pdfPage.getTextContent();
				text.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
				const annotations = await pdfPage.getAnnotations();
				urls.push(...annotations.flatMap((item) => (item.url ? [String(item.url)] : [])));
			}
			const exported = text.join(' ').replace(/\s+/g, ' ');
			expect(exported).toContain('Frédérick Madore');
			expect(exported).toMatch(/Publications/i);
			expect(exported).toContain('Religious Activism');
			expect(exported).toMatch(/Teaching/i);
			expect(exported).toContain('2026');
			// A project's address rows keep their caps keys and the dots between
			// addresses, both of which live outside the text on screen (CSS
			// capitals, an `aria-hidden` separator).
			expect(exported).toMatch(/\bSITE\b/);
			expect(exported).toMatch(/\bCODE \S+ · \S+/);
			expect(urls.some((url) => url.includes('frederickmadore.com'))).toBe(true);
			// The letterhead prints every address the page's own does.
			for (const link of await page.locator('.cv-contact-section a').all()) {
				expect(urls.map((url) => new URL(url).href)).toContain(
					new URL((await link.getAttribute('href'))!).href
				);
			}
		} finally {
			await loadingTask.destroy();
		}

		await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeEnabled();
	});
}

test('PNG export works for the SVG chart plates', async ({ page }) => {
	await page.goto('/publications/visualisations');
	await ready(page);
	for (const selector of ['section:has(.stacked-chart)', 'section:has(svg.arc-svg)']) {
		const section = page.locator(selector).first();
		await section.scrollIntoViewIfNeeded();
		const button = section.getByRole('button', { name: 'Download chart as PNG' }).first();
		await expect(button).toBeEnabled();
		const downloaded = page.waitForEvent('download');
		await button.click();
		const bytes = await readFile((await (await downloaded).path())!);
		expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
		expect(bytes.readUInt32BE(16)).toBeGreaterThan(100);
		expect(bytes.length).toBeGreaterThan(1000);
	}
});

test('clipboard denial reports failure and leaves the reference selectable', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'clipboard', {
			value: {
				writeText: async () => {
					throw new Error('denied');
				}
			}
		});
		document.execCommand = () => false;
	});

	const selectText = (locator: ReturnType<typeof page.locator>) =>
		locator.evaluate((el) => {
			if (getComputedStyle(el).userSelect === 'none') return '';
			const selection = window.getSelection();
			selection?.removeAllRanges();
			const range = document.createRange();
			range.selectNodeContents(el);
			selection?.addRange(range);
			return selection?.toString() ?? '';
		});

	await page.goto('/publications/beninese-imam-election-2022');
	await ready(page);
	await page.getByRole('button', { name: 'Copy reference', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Copy failed', exact: true })).toBeVisible();
	await expect(page.locator('.pub-actions [role="status"]')).toHaveText(
		'Copy failed. Select the formatted reference under Cite below.'
	);
	const fallback = page.locator('.pub-actions-fallback');
	await expect(fallback).toBeVisible();
	const citeLink = fallback.getByRole('link', { name: 'Cite', exact: true });
	await expect(citeLink).toHaveAttribute('href', '#pub-cite');
	await citeLink.click();
	await expect(page).toHaveURL(/#pub-cite$/);

	const citeBlock = page.locator('#pub-cite');
	await expect(citeBlock.getByRole('heading', { name: 'Cite', exact: true })).toBeVisible();
	const pubReference = citeBlock.locator('.cite-reference');
	await expect(pubReference).toBeVisible();
	const selectedPub = await selectText(pubReference);
	expect(selectedPub).toContain('Madore');
	expect(selectedPub).toContain('Islamic Africa');
	expect(selectedPub).toContain('10.1163/21540993-01202004');

	await page.goto('/communications/responsible-ai-access-mcp-server-2026');
	await ready(page);
	await page.getByRole('button', { name: 'Copy reference', exact: true }).click();
	await expect(
		page.getByRole('button', { name: 'Copy failed. Select the text above.', exact: true })
	).toBeVisible();
	const talkReference = page.locator('.cite-block .cite-reference');
	await expect(talkReference).toBeVisible();
	const selectedTalk = await selectText(talkReference);
	expect(selectedTalk).toContain('Madore');
	expect(selectedTalk).toContain('Responsible AI Access to Research Repositories');
});
