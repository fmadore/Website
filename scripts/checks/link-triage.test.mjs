import { describe, expect, it } from 'vitest';
import { classifyNetworkError, classifyStatus, doiFromPath, linkExitCode } from './link-triage.mjs';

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

describe('doiFromPath', () => {
	it('decodes the DOI and drops the punctuation after it', () => {
		expect(doiFromPath('10.1163%2F21540993-01301001')).toBe('10.1163/21540993-01301001');
		expect(doiFromPath('10.1017/asr.2024.1).')).toBe('10.1017/asr.2024.1');
	});

	it('keeps a DOI with a broken escape as it is written', () => {
		expect(doiFromPath('10.1000/50%zz')).toBe('10.1000/50%zz');
	});
});

describe('linkExitCode', () => {
	it('reports a dead link whatever else happened', () => {
		expect(linkExitCode({ ok: 1, dead: 1, undecided: 50 })).toBe(1);
	});

	it('calls a sweep clean only when most links answered', () => {
		expect(linkExitCode({ ok: 80, dead: 0, undecided: 20 })).toBe(0);
		expect(linkExitCode({ ok: 0, dead: 0, undecided: 100 })).toBe(2);
		expect(linkExitCode({ ok: 0, dead: 0, undecided: 0 })).toBe(0);
	});
});
