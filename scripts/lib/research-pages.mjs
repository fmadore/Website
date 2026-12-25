/**
 * The research project pages, whose prose is authored as markup in
 * `src/routes/research/<project id>/+page.svelte`: what the prose generator and
 * the vault sync both start from.
 */
import { existsSync, globSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/**
 * The children of `<ResearchProjectLayout …>`, or null when the page has none.
 * The opening tag can span many lines and contain `{...spread}` expressions, so
 * its end is found by scanning for the `>` that closes it rather than by regex.
 */
export function layoutChildren(source, file) {
	const open = source.indexOf('<ResearchProjectLayout');
	if (open === -1) return null; // redirect stubs and other non-project pages
	const close = source.indexOf('</ResearchProjectLayout>');
	if (close === -1) throw new Error(`${file}: unterminated <ResearchProjectLayout>`);

	let depth = 0;
	for (let i = open; i < close; i += 1) {
		const char = source[i];
		if (char === '{') depth += 1;
		else if (char === '}') depth -= 1;
		else if (char === '>' && depth === 0) return source.slice(i + 1, close);
	}
	throw new Error(`${file}: could not find the end of the opening tag`);
}

/**
 * The ids a page cites with `<ItemReference id="…">`, in document order and once
 * each. A commented-out citation is not one, and `id` need not come first.
 */
export function citedIds(markup) {
	// Comments are matched, not removed: a comment is read past whole, and its
	// citations with it, where removing one could join its neighbours into another.
	const commentOrCitation = /<!--[\s\S]*?-->|<ItemReference\s+[^>]*?\bid="([^"]+)"/g;
	const ids = [...markup.matchAll(commentOrCitation)].flatMap(([, id]) => id ?? []);
	return [...new Set(ids)];
}

/**
 * Every project page as `{ slug, file, markup }`, in path order. The folder is
 * the project's id, because it is the project's address; a folder with no
 * record of that name throws rather than carrying its prose nowhere.
 */
export function researchPages(root = '.') {
	return globSync('src/routes/research/*/+page.svelte', { cwd: root })
		.sort()
		.flatMap((file) => {
			const markup = layoutChildren(readFileSync(join(root, file), 'utf8'), file);
			if (markup === null) return [];
			const slug = basename(dirname(file));
			if (!existsSync(join(root, 'src/lib/data/research', `${slug}.ts`))) {
				throw new Error(`${file}: no research project src/lib/data/research/${slug}.ts`);
			}
			return [{ slug, file, markup }];
		});
}
