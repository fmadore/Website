import { describe, it, expect } from 'vitest';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

/**
 * The media-order guard: a responsive rule comes after the rule it changes.
 *
 * A media query adds no specificity, so between two rules with one selector the
 * later wins. An override written above its base rule is therefore cancelled on
 * every screen, and nothing says so: the filter grid's rows were given 10px of
 * padding for a finger, above the rule that sets 2px, and never had it, so the
 * lines of two projects stood as close as the two lines of one.
 *
 * This reads every stylesheet and `<style>` block and fails on a declaration
 * that a later rule with fewer conditions sets again.
 */

const root = fileURLToPath(new URL('..', import.meta.url));

/** Shorthands whose parts do not carry their name. */
const PARTS: Record<string, string[]> = {
	gap: ['row-gap', 'column-gap'],
	inset: ['top', 'right', 'bottom', 'left']
};

/** Properties named like a part of a shorthand that leaves them alone. */
const NOT_PARTS = ['flex-direction', 'flex-wrap', 'outline-offset', 'border-collapse'];

function sets(declared: string, property: string): boolean {
	if (declared === property) return true;
	if (property.startsWith('--') || NOT_PARTS.includes(property)) return false;
	return property.startsWith(`${declared}-`) || (PARTS[declared] ?? []).includes(property);
}

/** Every declaration in `css` that a later, less conditional rule cancels. */
function cancelledIn(css: string): string[] {
	const rules: { media: string[]; selectors: string[]; props: string[] }[] = [];
	postcss.parse(css).walkRules((rule) => {
		const media: string[] = [];
		for (let at = rule.parent; at?.type === 'atrule'; at = at.parent as typeof at) {
			media.push(`${(at as postcss.AtRule).name} ${(at as postcss.AtRule).params}`);
		}
		if (media.some((condition) => condition.startsWith('keyframes'))) return;
		const props: string[] = [];
		rule.each((node) => {
			if (node.type === 'decl' && !node.important) props.push(node.prop);
		});
		rules.push({ media, props, selectors: rule.selectors });
	});

	return rules.flatMap((rule, index) =>
		rule.selectors.flatMap((selector) => {
			const later = rules
				.slice(index + 1)
				.filter(
					(other) =>
						other.selectors.includes(selector) &&
						other.media.length < rule.media.length &&
						other.media.every((condition) => rule.media.includes(condition))
				);
			return rule.props
				.filter((prop) => later.some((other) => other.props.some((set) => sets(set, prop))))
				.map((prop) => `@${rule.media.join(' @')} { ${selector} { ${prop} } }`);
		})
	);
}

describe('the media order', () => {
	it('tells a cancelled override from one that applies', () => {
		const touch = '@media (--touch) { .row { padding-top: 10px } }';
		expect(cancelledIn(`${touch} .row { padding: 0 }`)).toHaveLength(1);
		expect(cancelledIn(`.row { padding: 0 } ${touch}`)).toEqual([]);
		expect(cancelledIn(`${touch} .other { padding: 0 }`)).toEqual([]);
		expect(cancelledIn(`${touch} @media (--sm) { .row { padding: 0 } }`)).toEqual([]);
	});

	it('writes every responsive rule after the rule it changes', () => {
		const files = globSync('**/*.{css,svelte}', { cwd: root });
		expect(files.length).toBeGreaterThan(50);

		const cancelled = files.flatMap((file) => {
			const source = readFileSync(`${root}/${file}`, 'utf8');
			const css = file.endsWith('.css')
				? source
				: (source.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? '');
			return cancelledIn(css).map((hit) => `${file.replace(/\\/g, '/')} — ${hit}`);
		});
		expect(cancelled).toEqual([]);
	});
});
