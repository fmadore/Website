import { describe, expect, it } from 'vitest';
import { author } from '#lib/data/siteConfig.ts';
import { hasOwnReviewTitle } from './reviewTitle';

const BOOK = "La construction d'une sphère publique musulmane en Afrique de l'Ouest";
const reversed = author.name.split(' ').reverse().join(' ');

describe('hasOwnReviewTitle', () => {
	it.each([
		`${author.name}, ${BOOK}`,
		`${reversed}. — ${BOOK}. Québec, 2016, 208 p.`,
		`La construction d’une sphère publique musulmane en Afrique de l’Ouest by ${author.name}`
	])('is false for the book’s own citation: %s', (title) => {
		expect(hasOwnReviewTitle(title, BOOK)).toBe(false);
	});

	it('is true for a review with a heading of its own', () => {
		expect(
			hasOwnReviewTitle(`CONSTRUCTING A MUSLIM PUBLIC SPHERE IN BURKINA FASO - ${BOOK}`, BOOK)
		).toBe(true);
	});
});
