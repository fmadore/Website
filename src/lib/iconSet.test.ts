import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BUNDLED_ICONS } from './iconSet';

const src = fileURLToPath(new URL('..', import.meta.url));

/** `prefix:name` for each icon set the site draws from; an empty name is one built at run time. */
const ICON_NAME = /['"`](mdi|lucide|academicons|simple-icons|local):([a-z0-9-]*)/g;

const referenced = new Map<string, string>();
const dynamic: string[] = [];
for (const file of globSync('**/*.{svelte,ts}', { cwd: src })) {
	const path = file.split('\\').join('/');
	if (path === 'lib/iconSet.ts' || path.endsWith('.test.ts')) continue;
	for (const [, prefix, name] of readFileSync(`${src}/${file}`, 'utf8').matchAll(ICON_NAME)) {
		if (name) referenced.set(`${prefix}:${name}`, path);
		else dynamic.push(path);
	}
}

describe('bundled icons', () => {
	it('are all drawn somewhere', () => {
		expect(Object.keys(BUNDLED_ICONS).filter((name) => !referenced.has(name))).toEqual([]);
	});

	it('include every icon a component names', () => {
		const missing = [...referenced].filter(([name]) => !(name in BUNDLED_ICONS));
		expect(missing).toEqual([]);
	});

	it('are named in full, so the two checks above can see them', () => {
		expect(dynamic).toEqual([]);
	});

	it('carry path data', () => {
		for (const [name, icon] of Object.entries(BUNDLED_ICONS)) {
			expect(icon.body, name).toMatch(/<(path|circle|g)\b/);
		}
	});
});
