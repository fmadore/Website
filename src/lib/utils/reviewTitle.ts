import { author } from '#lib/data/siteConfig.ts';

const fold = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();

/**
 * Whether a book review carries a title of its own. Most are headed by the
 * citation of the book under review ("Frédérick Madore, Religious Activism …
 * 308 pp."), which its own record page has already printed.
 */
export function hasOwnReviewTitle(reviewTitle: string, bookTitle: string): boolean {
	const title = fold(reviewTitle);
	const [first, ...rest] = fold(author.name).split(' ');
	const names = [[first, ...rest].join(' '), [...rest, first].join(' ')];
	return ![...names, fold(bookTitle)].some((opening) => title.startsWith(opening));
}
