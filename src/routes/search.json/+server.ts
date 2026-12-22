import { json, type RequestHandler } from '@sveltejs/kit';
import { buildSearchDocument } from '#lib/server/searchIndex.ts';

/**
 * The site search's index, downloaded by `/search` when a reader opens it. An
 * internal document, not part of the published `/api`: its shape follows the
 * page's needs.
 */
export const prerender = true;

export const GET: RequestHandler = () => json(buildSearchDocument());
