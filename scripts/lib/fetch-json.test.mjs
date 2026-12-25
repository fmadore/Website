import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchJson, retryAfterMs } from './fetch-json.mjs';

const answers = (...responses) => {
	const fetch = vi.fn(async () => responses.shift());
	vi.stubGlobal('fetch', fetch);
	return fetch;
};
const status = (code, headers) => new Response('', { status: code, statusText: 'No', headers });
const quiet = () => ({ sleep: vi.fn(async () => {}), warn: vi.fn() });

afterEach(() => vi.unstubAllGlobals());

describe('fetchJson', () => {
	it('retries a throttled request, waiting as long as it is asked to', async () => {
		answers(status(429, { 'retry-after': '3' }), status(503), Response.json({ ok: true }));
		const options = quiet();
		await expect(fetchJson('https://api.test/x?key=secret', options)).resolves.toEqual({
			ok: true
		});
		expect(options.sleep.mock.calls).toEqual([[3000], [8000]]);
		expect(options.warn.mock.calls.join()).not.toContain('secret');
	});

	it('gives up after three attempts, with the status on the error', async () => {
		const fetch = answers(status(502), status(502), status(502), Response.json({}));
		await expect(fetchJson('https://api.test/', quiet())).rejects.toMatchObject({
			message: '502 No',
			status: 502
		});
		expect(fetch).toHaveBeenCalledTimes(3);
	});

	it('sends the method and body it is given, on a retry too', async () => {
		const fetch = answers(status(503), Response.json({ ok: true }));
		const request = { method: 'POST', body: 'query=x' };
		await fetchJson('https://api.test/', { ...quiet(), ...request });
		expect(fetch).toHaveBeenCalledTimes(2);
		for (const [, init] of fetch.mock.calls) expect(init).toMatchObject(request);
	});

	it('does not retry a request that is simply wrong', async () => {
		const fetch = answers(status(400));
		await expect(fetchJson('https://api.test/', quiet())).rejects.toMatchObject({ status: 400 });
		expect(fetch).toHaveBeenCalledTimes(1);
	});
});

describe('retryAfterMs', () => {
	it('caps a long wait and ignores an unreadable one', () => {
		expect(retryAfterMs(status(429, { 'retry-after': '86400' }), 5)).toBe(30_000);
		expect(retryAfterMs(status(429, { 'retry-after': 'soon' }), 5)).toBe(5);
		expect(retryAfterMs(status(429), 5)).toBe(5);
	});
});
