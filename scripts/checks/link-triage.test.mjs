import { describe, expect, it } from 'vitest';
import { classifyNetworkError, classifyStatus } from './link-triage.mjs';

const failed = (code) => Object.assign(new TypeError('fetch failed'), { cause: { code } });

describe('classifyStatus', () => {
	it('calls only a gone resource dead', () => {
		expect([200, 301].map(classifyStatus)).toEqual(['ok', 'ok']);
		expect([404, 410].map(classifyStatus)).toEqual(['dead', 'dead']);
		expect([401, 403, 429, 503].map(classifyStatus)).toEqual(Array(4).fill('blocked'));
	});
});

describe('classifyNetworkError', () => {
	it('calls a domain that does not exist dead', () => {
		expect(classifyNetworkError(failed('ENOTFOUND')).status).toBe('dead');
	});

	it('leaves a temporary DNS failure, a timeout and anything else undecided', () => {
		const timeout = Object.assign(new Error('late'), { name: 'TimeoutError' });
		for (const error of [failed('EAI_AGAIN'), timeout, failed('ECONNRESET'), null]) {
			expect(classifyNetworkError(error).status).toBe('inconclusive');
		}
		expect(classifyNetworkError(failed('EAI_AGAIN')).reason).toBe('DNS lookup failed');
	});
});
