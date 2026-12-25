import { describe, expect, it } from 'vitest';
import { citedIds, layoutChildren, researchPages } from './research-pages.mjs';

describe('layoutChildren', () => {
	it('skips an arrow in the opening tag', () => {
		const source =
			'<ResearchProjectLayout\n\tuse={() => 1}\n>\n<p>Prose</p></ResearchProjectLayout>';
		expect(layoutChildren(source, 'x').trim()).toBe('<p>Prose</p>');
	});

	it('is null on a page with no project, and throws on one it cannot read', () => {
		expect(layoutChildren('<p>Redirect</p>', 'x')).toBeNull();
		expect(() => layoutChildren('<ResearchProjectLayout>', 'x')).toThrow('unterminated');
	});
});

describe('citedIds', () => {
	it('lists each citation once, wherever its id is written', () => {
		const markup =
			'<ItemReference id="b" /> <ItemReference\n\tlabel="see"\n\tid="a"\n/> <ItemReference id="b" />';
		expect(citedIds(markup)).toEqual(['b', 'a']);
	});

	it('leaves out a citation that is commented out', () => {
		expect(citedIds('<!-- <ItemReference id="old" /> --><ItemReference id="new" />')).toEqual([
			'new'
		]);
	});
});

it('finds every project page, under the id its folder gives it', () => {
	const pages = researchPages();
	expect(pages.length).toBeGreaterThan(4);
	for (const { slug, file, markup } of pages) {
		expect(file.replaceAll('\\', '/')).toBe(`src/routes/research/${slug}/+page.svelte`);
		expect(markup).toContain('<p>');
	}
});
