import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The HKADH 2027 poster was first listed as "Knowledge Gaps and Mediated
// Access"; it was retitled, and its record renamed, on 2 December 2026.
export const load: PageServerLoad = async () => {
	redirect(301, '/communications/defining-its-own-terms-hkadh-2027');
};
