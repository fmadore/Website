import { describe, expect, it } from 'vitest';
import { isModifiedClick } from './modifiedClick';

const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

describe('isModifiedClick', () => {
	it('is false for a plain primary click', () => {
		expect(isModifiedClick(plain)).toBe(false);
	});

	it.each(['metaKey', 'ctrlKey', 'shiftKey', 'altKey'] as const)('is true with %s held', (key) => {
		expect(isModifiedClick({ ...plain, [key]: true })).toBe(true);
	});

	it('is true for the middle button', () => {
		expect(isModifiedClick({ ...plain, button: 1 })).toBe(true);
	});
});
