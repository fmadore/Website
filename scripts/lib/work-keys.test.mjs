import { describe, expect, it } from 'vitest';
import { isDoiUrl, normDoi, normTitle, titleKey } from './work-keys.mjs';

describe('normDoi', () => {
	it('reduces every spelling of a DOI to one key', () => {
		for (const spelling of [
			'10.1234/AbC',
			'https://doi.org/10.1234/abc',
			' http://dx.doi.org/10.1234/ABC ',
			'doi: 10.1234/abc'
		]) {
			expect(normDoi(spelling)).toBe('10.1234/abc');
		}
	});

	it('is empty, not nullish, when there is none', () => {
		expect([undefined, null, ''].map(normDoi)).toEqual(['', '', '']);
	});
});

it('isDoiUrl wants the resolver as host, not as a mention', () => {
	expect(isDoiUrl('https://doi.org/10.1/x')).toBe(true);
	expect(isDoiUrl('https://evil.example/?doi.org/10.1/x')).toBe(false);
	expect(isDoiUrl(undefined)).toBe(false);
});

describe('titles', () => {
	it('compare across accents, apostrophes and punctuation', () => {
		expect(normTitle('L’islam en Côte d’Ivoire : enjeux')).toBe(
			normTitle("L'Islam en Cote d'Ivoire: enjeux")
		);
	});

	it('keep a title in any script', () => {
		expect(normTitle('الإسلام')).not.toBe('');
		expect(normTitle('الإسلام')).not.toBe(normTitle('الصحافة'));
		expect(normTitle('«الإسلام»: 1')).toBe(normTitle('الإسلام 1'));
		expect(titleKey('<i>الإسلام</i> 1')).toBe(titleKey('الإسلام: 1'));
		expect(titleKey('الإسلام')).not.toBe('');
	});
});
