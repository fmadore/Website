import { describe, expect, it } from 'vitest';
import { optionValue } from './cli-args.mjs';

describe('optionValue', () => {
	it('reads both spellings', () => {
		expect(optionValue(['--report=out.md'], 'report')).toBe('out.md');
		expect(optionValue(['--x', '--report', 'out.md'], 'report')).toBe('out.md');
	});

	it('is null when the option is absent, and does not match a longer one', () => {
		expect(optionValue(['--reports=out.md', 'report'], 'report')).toBeNull();
	});

	it('throws when the value is missing, rather than writing nothing', () => {
		for (const args of [['--report'], ['--report='], ['--report', '--skip-wikidata']]) {
			expect(() => optionValue(args, 'report')).toThrow('--report needs a value');
		}
	});
});
