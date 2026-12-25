import { describe, expect, it } from 'vitest';
import { numberRange } from './numberRange.ts';

describe('numberRange', () => {
	it('closes a range up on an en dash, however the record spells it', () => {
		expect(numberRange('625-646')).toBe('625–646');
		expect(numberRange('625 – 646')).toBe('625–646');
		expect(numberRange('1-5, 9-12')).toBe('1–5, 9–12');
	});

	it('leaves a single page, a hyphenated label and an absent value alone', () => {
		expect(numberRange(9)).toBe('9');
		expect(numberRange('e-12')).toBe('e-12');
		expect(numberRange(undefined)).toBe('');
	});
});
