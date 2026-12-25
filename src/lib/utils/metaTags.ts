/**
 * Shared utilities for MetaTags components (publications, communications, activities).
 * Provides common meta tag creation, author name formatting, and tag validation.
 */

import { isPersonContributor } from '#lib/utils/contributor.ts';
import { toLastFirstFormat } from '#lib/utils/nameUtils.ts';
import type { Contributor } from '#lib/types/contributor.ts';

// Name-string helpers live in nameUtils; re-exported here so existing
// `#lib/utils/metaTags` imports keep working unchanged.
export { toLastFirstFormat, splitNames, parseAuthorName } from '#lib/utils/nameUtils.ts';

export interface MetaTag {
	name: string;
	content: string;
}

/**
 * Creates a meta tag only if content exists and condition is met.
 */
export function createConditionalTag(
	name: string,
	content: string | undefined,
	condition: boolean = true
): MetaTag[] {
	if (!content || !condition) return [];
	return [{ name, content }];
}

/**
 * Creates meta tags for authors/editors with "Last, First" formatting.
 */
export function createAuthorTags(
	authors: readonly Contributor[] | undefined,
	tagName: string
): MetaTag[] {
	if (!authors) return [];
	return authors.map((author) => ({
		name: tagName,
		content: toLastFirstFormat(author)
	}));
}

/**
 * The people a talk is credited to, in order, as citation managers file a name.
 *
 * A record credited to an organisation alone falls back to `siteAuthor`: CIRAM
 * convened the round table, and the site's author spoke at it, which is why the
 * record is here.
 */
export function creditedPeople(
	authors: readonly Contributor[] | undefined,
	siteAuthor: string
): string[] {
	const people = authors?.filter(isPersonContributor) ?? [];
	return (people.length > 0 ? people : [siteAuthor]).map(toLastFirstFormat);
}

/**
 * Generates a full URL from a relative path, using the site origin and base path.
 *
 * Kit's `base` is page-relative during prerender ('.', '..'), since
 * `paths.relative` is on by default, and a relative prefix cannot follow an
 * origin: it baked `https://www.frederickmadore.com../images/…` into the head
 * of every talk and activity page. Only an absolute base path is joined.
 */
export function getFullUrl(
	origin: string,
	basePath: string,
	path: string | undefined
): string | undefined {
	if (!path) return undefined;
	if (path.startsWith('http://') || path.startsWith('https://')) return path;
	const prefix = basePath.startsWith('/') ? basePath : '';
	return `${origin}${prefix}${path.startsWith('/') ? '' : '/'}${path}`;
}

/**
 * Removes duplicate tags and filters out empty content.
 */
export function deduplicateAndFilterTags(tags: MetaTag[]): MetaTag[] {
	const uniqueTags = tags.filter((tag, index) => {
		const key = `${tag.name}:${tag.content}`;
		return tags.findIndex((t) => `${t.name}:${t.content}` === key) === index;
	});

	return uniqueTags.filter((tag) => {
		if (!tag.content) return false;
		if (typeof tag.content === 'string') {
			return tag.content.trim() !== '';
		}
		return String(tag.content).trim() !== '';
	});
}

/**
 * One entry in a declarative head-tag list consumed by {@link buildHeadTags}.
 *
 * - `content` may be `undefined`/empty — the entry is then skipped, mirroring
 *   the old `createConditionalTag` behaviour.
 * - `when` (default `true`) gates the entry on a type-specific condition
 *   (e.g. "only journal-shaped publications carry `citation_volume`").
 */
export interface HeadTagEntry {
	name: string;
	content: string | undefined;
	when?: boolean;
}

/**
 * Builds the final ordered meta-tag list from a declarative entry list.
 *
 * Each MetaTags component declares its per-type field mapping as an ordered
 * array of entries (nested arrays are flattened in place, so repeated tags
 * like per-author `citation_author` or per-keyword `DC.subject` slot into the
 * sequence); this helper applies the shared emission rules:
 *
 * 1. an entry is dropped when `when` is `false` or `content` is falsy
 *    (identical end state to the previous push-then-filter flow, since
 *    `deduplicateAndFilterTags` removed empty-content tags anyway);
 * 2. duplicates (same name + content) are removed, keeping the first;
 * 3. whitespace-only content is removed.
 *
 * Output order is exactly the entry order of the surviving tags.
 */
export function buildHeadTags(entries: ReadonlyArray<HeadTagEntry | HeadTagEntry[]>): MetaTag[] {
	const tags: MetaTag[] = [];
	for (const entry of entries.flat()) {
		if (entry.when === false || !entry.content) continue;
		tags.push({ name: entry.name, content: entry.content });
	}
	return deduplicateAndFilterTags(tags);
}

/**
 * One `[key, value]` field for {@link buildCoins}. A falsy value skips the
 * field — the exact semantics of the `if (x) params.set(...)` guards the
 * per-category COinS builders used before.
 */
export type CoinsField = readonly [key: string, value: string | undefined];

/**
 * Serializes an ordered COinS field list into an OpenURL context string,
 * seeded with the scaffold params from {@link createCoinsParams}.
 *
 * Appends, so a repeatable key keeps every value in order: OpenURL repeats
 * `rft.au` once per author. It used `URLSearchParams.set`, which kept only the
 * last author of every co-authored work.
 */
export function buildCoins(fields: ReadonlyArray<CoinsField>, rfrId?: string): string {
	const params = createCoinsParams(rfrId);
	for (const [key, value] of fields) {
		if (value) params.append(key, value);
	}
	return params.toString();
}

/**
 * Seeds an OpenURL/COinS parameter set with the common scaffold params
 * (`url_ver`, `ctx_ver`, `rfr_id`) in their canonical order. Callers append
 * format-specific fields afterwards; `URLSearchParams.toString()` preserves
 * insertion order so the serialized output is stable.
 *
 * @param rfrId - The referrer id; publications historically use a different
 *   value from the rest, so it is parameterised to keep output unchanged.
 */
export function createCoinsParams(rfrId: string = 'info:sid/frederickmadore.com'): URLSearchParams {
	const params = new URLSearchParams();
	params.set('url_ver', 'Z39.88-2004');
	params.set('ctx_ver', 'Z39.88-2004');
	params.set('rfr_id', rfrId);
	return params;
}
