import { expect, it } from 'vitest';
import { resolveReleaseVersion } from './release-version.mjs';
it('resolves matching package, input, and tag identities', () => {
	expect(resolveReleaseVersion('0.2.0')).toBe('0.2.0');
	expect(
		resolveReleaseVersion('0.2.0', { input: '0.2.0', refType: 'tag', refName: 'mcp-v0.2.0' })
	).toBe('0.2.0');
});
it('rejects a mismatched artifact or tag before publishing', () => {
	expect(() => resolveReleaseVersion('0.2.0', { input: '0.3.0' })).toThrow('does not match');
	expect(() =>
		resolveReleaseVersion('0.2.0', { input: '0.2.0', refType: 'tag', refName: 'mcp-v0.3.0' })
	).toThrow('tag');
	expect(() => resolveReleaseVersion('0.2.0', { input: 'nonsense' })).toThrow('Invalid');
});
it('refuses a prerelease at the start, which the registry entry would refuse at the end', () => {
	expect(() =>
		resolveReleaseVersion('0.5.0-beta.1', { refType: 'tag', refName: 'mcp-v0.5.0-beta.1' })
	).toThrow('Invalid');
});
