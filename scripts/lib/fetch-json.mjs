/**
 * JSON over HTTP with a second and a third chance, for the scheduled checks
 * that read other people's APIs.
 *
 * Statuses worth trying again are the ones that describe the moment rather than
 * the request. 429 is the one that matters: unauthenticated Google Books is
 * throttled per IP, and a GitHub runner shares its IP with every other job on
 * the host, so the quota can be spent before a script ever runs.
 */
export const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const RETRY_BACKOFF_MS = [2_000, 8_000];
const RETRY_ATTEMPTS = RETRY_BACKOFF_MS.length + 1;
const MAX_WAIT_MS = 30_000;

/** `Retry-After` in either of its spellings, capped so a silly value cannot stall the job. */
export function retryAfterMs(response, fallback) {
	const header = response.headers.get('retry-after');
	if (!header) return fallback;
	const seconds = Number(header);
	const ms = Number.isFinite(seconds)
		? seconds * 1000
		: Number.isFinite(Date.parse(header))
			? Date.parse(header) - Date.now()
			: NaN;
	return Number.isFinite(ms) && ms > 0 ? Math.min(ms, MAX_WAIT_MS) : fallback;
}

/**
 * Fetch a JSON document: a GET, unless `method` and `body` say otherwise (a long
 * SPARQL query is a POST that only reads). An unsuccessful status throws an
 * Error whose message is `<status> <statusText>` and whose `status` is the
 * number; a network error or a timeout throws as `fetch` threw it. `sleep` and
 * `warn` are parameters so a test can run without waiting or printing.
 */
export async function fetchJson(
	url,
	{
		method,
		headers,
		body,
		timeoutMs = 30_000,
		label = 'fetch',
		sleep = (ms) => new Promise((done) => setTimeout(done, ms)),
		warn = console.warn
	} = {}
) {
	for (let attempt = 0; ; attempt++) {
		const signal = AbortSignal.timeout(timeoutMs);
		const response = await fetch(url, { method, headers, body, signal });
		if (response.ok) return response.json();

		if (!RETRY_STATUSES.has(response.status) || attempt === RETRY_ATTEMPTS - 1) {
			throw Object.assign(new Error(`${response.status} ${response.statusText}`), {
				status: response.status
			});
		}
		const wait = retryAfterMs(response, RETRY_BACKOFF_MS[attempt]);
		// The host only: a query string can carry an API key.
		warn(`[${label}] ${response.status} from ${new URL(url).host}, retrying in ${wait}ms`);
		await sleep(wait);
	}
}
