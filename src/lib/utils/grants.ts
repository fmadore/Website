/**
 * The two rules every page that names a grant shares: how its figure prints,
 * and which grants a publication may credit. Pure, types aside.
 */
import type { Grant } from '#lib/types/grant.ts';
import type { Publication } from '#lib/types/publication.ts';
import { isForthcoming } from '#lib/utils/date-formatter.ts';

/** "€317,690", in the grant's own currency; undefined when it records no amount. */
export function formatGrantAmount(
	grant: Pick<Grant, 'amount' | 'currency'> | undefined
): string | undefined {
	if (!grant?.amount) return undefined;
	return new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: grant.currency || 'EUR',
		maximumFractionDigits: 0
	}).format(grant.amount);
}

/**
 * Whether a grant had begun by the time a work appeared, compared at the
 * coarser of the two dates' precisions: a work dated only `2025` may have come
 * out after a grant of September 2025, one dated `2024-04` cannot have.
 *
 * A forthcoming work's day or month is a placeholder, so only its year counts.
 * An undated work, or an undated grant, proves nothing either way and is let
 * through.
 */
function hadBegun(
	grant: Pick<Grant, 'dateISOStart'>,
	publication: Pick<Publication, 'date' | 'dateISO'>
): boolean {
	const published = isForthcoming(publication)
		? publication.dateISO?.slice(0, 4)
		: publication.dateISO;
	const began = grant.dateISOStart;
	if (!published || !began) return true;
	const precision = Math.min(published.length, began.length);
	return began.slice(0, precision) <= published.slice(0, precision);
}

/**
 * The grants a publication's structured data may name as its funding: the
 * awarded grants of its project that had begun when it appeared. A shared
 * project alone is not evidence: a project outlives each of its grants, and
 * its earlier publications predate the later ones.
 */
export function publicationGrants<T extends Grant>(
	publication: Pick<Publication, 'project' | 'date' | 'dateISO'>,
	grants: readonly T[]
): T[] {
	if (!publication.project) return [];
	return grants.filter(
		(grant) =>
			grant.project === publication.project &&
			(!grant.status || grant.status === 'Awarded') &&
			hadBegun(grant, publication)
	);
}
