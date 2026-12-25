/**
 * Loads the site's static JSON datasets.
 *
 * The server reads the published files over HTTP rather than importing
 * `src/lib/data` directly: those modules are assembled by Vite's
 * `import.meta.glob`, which only exists inside a Vite build. Fetching also means
 * the server always reflects what the live site is actually serving, with no
 * rebuild step of its own.
 *
 * Point `WEBSITE_API_BASE` at a local build (`http://localhost:4173`) to develop
 * against unpublished content.
 */

import { createDocumentLoader } from '#lib/utils/apiDocumentLoader.ts';
import { findRecord } from '#lib/utils/apiSearch.ts';
import { setting } from './env.js';
import type {
	DatasetName,
	ApiDocumentName,
	ApiItem as Item,
	DatasetPayload,
	CvPayload
} from '#lib/apiContract.ts';
export type { DatasetName, ApiDocumentName, Item, CvPayload };

const DEFAULT_BASE = 'https://www.frederickmadore.com';

const fetchDocument = createDocumentLoader({
	// Trailing slashes would produce `//api/...` on join.
	base: (setting('WEBSITE_API_BASE') ?? DEFAULT_BASE).replace(/\/+$/, ''),
	timeoutMs: Number(setting('WEBSITE_API_TIMEOUT_MS') ?? 10000),
	ttlMs: Number(setting('WEBSITE_API_CACHE_TTL_MS') ?? 300000)
});

/** Load one complete API document for exposure as an MCP resource. */
export async function loadApiDocument(name: ApiDocumentName): Promise<unknown> {
	return fetchDocument<unknown>(name);
}

/** All items in a dataset, in the order the site publishes them (newest first). */
export async function loadDataset(name: DatasetName): Promise<Item[]> {
	const payload = await fetchDocument<DatasetPayload<Item>>(name);
	return payload.items;
}

export async function loadCv(): Promise<CvPayload> {
	return fetchDocument<CvPayload>('cv');
}

/** Look up one record, with a message that helps the caller recover. */
export async function findItem(name: DatasetName, id: string): Promise<Item> {
	return findRecord(await loadDataset(name), name, id);
}
