/**
 * What a response, or the lack of one, says about a link: the verdicts of
 * `check-links.mjs`, kept apart from the requests so they can be tested.
 */

/**
 * Triage an HTTP status into rot vs. noise.
 *
 * Only 404/410 — the codes that actually mean "this resource is gone" — count
 * as dead. 401/403/405/406/429 and 5xx mean the server declined to answer a
 * robot, which says nothing about whether a human would see the page.
 */
export function classifyStatus(status) {
	if (status >= 200 && status < 400) return 'ok';
	if (status === 404 || status === 410) return 'dead';
	return 'blocked';
}

/**
 * Triage a request that never got a response.
 *
 * Only ENOTFOUND is rot: the name server answered, and the domain is not there
 * (the single most common way an academic link dies). EAI_AGAIN is the resolver
 * saying it could not find out, on this machine at this moment, which is as
 * inconclusive as a timeout.
 */
export function classifyNetworkError(error) {
	const cause = error?.cause?.code ?? error?.name ?? String(error);
	if (cause === 'ENOTFOUND') return { status: 'dead', reason: 'domain does not resolve' };
	if (cause === 'EAI_AGAIN') return { status: 'inconclusive', reason: 'DNS lookup failed' };
	if (cause === 'TimeoutError') return { status: 'inconclusive', reason: 'timed out' };
	return { status: 'inconclusive', reason: `network error (${cause})` };
}

/**
 * The DOI in a `doi.org` address, without the punctuation of the sentence it
 * ended. One with a broken escape is kept as written: it is a bad link to
 * report, not a reason to stop the sweep.
 */
export function doiFromPath(path) {
	let doi = path;
	try {
		doi = decodeURIComponent(path);
	} catch {
		// not percent-encoded
	}
	return doi.replace(/[.,;)]+$/, '');
}

/**
 * The exit code of a whole sweep: 1 when a link is dead, 0 when enough of them
 * answered to call the site clean, 2 when fewer than half did. An hour without a
 * network finds no dead link either, and the workflow closes its issue on a 0.
 */
export function linkExitCode({ ok, dead, undecided }) {
	if (dead > 0) return 1;
	return ok >= undecided ? 0 : 2;
}
