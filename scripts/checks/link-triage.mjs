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
