import { describe, expect, it } from 'vitest';
import { allPublications } from '#lib/data/publications/index.ts';
import { generateBibtex } from './bibtexGenerator.ts';
import { selectBibtexEntries } from './bibtexSelection.ts';

const document = `${allPublications.map(generateBibtex).join('\n\n')}\n`;

describe('selectBibtexEntries', () => {
	it('cuts out every record exactly as its own .bib file prints it', () => {
		for (const publication of allPublications) {
			expect(selectBibtexEntries(document, [publication.id])).toBe(
				`${generateBibtex(publication)}\n`
			);
		}
	});

	it('keeps the order of the list', () => {
		const [first, second] = allPublications;
		const selection = selectBibtexEntries(document, [second!.id, first!.id]);
		expect(selection).toBe(`${generateBibtex(second!)}\n\n${generateBibtex(first!)}\n`);
	});

	it('keeps a warning comment with the entry it is about', () => {
		const two = '@book{a,\n  title = {A}\n}\n\n% WARNING: x\n@book{b,\n  title = {B}\n}\n';
		expect(selectBibtexEntries(two, ['a'])).toBe('@book{a,\n  title = {A}\n}\n');
		expect(selectBibtexEntries(two, ['b'])).toMatch(/^% WARNING: x\n@book\{b,/);
	});

	it('fails on a record the document does not hold, rather than leaving it out', () => {
		expect(() => selectBibtexEntries(document, ['no-such-id'])).toThrow('no-such-id');
	});
});
