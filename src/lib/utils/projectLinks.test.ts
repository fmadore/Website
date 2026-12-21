import { describe, expect, it } from 'vitest';
import {
	groupProjectLinks,
	projectLinkText,
	projectLinksOfType,
	projectStoreLinks,
	storeLinkIcon
} from './projectLinks';

describe('groupProjectLinks', () => {
	it('returns nothing when a project has no addresses', () => {
		expect(groupProjectLinks({})).toEqual([]);
	});

	it('treats an untyped link as a site', () => {
		const groups = groupProjectLinks({ links: [{ url: 'https://heshmat.zmo.de/' }] });
		expect(groups).toHaveLength(1);
		expect(groups[0]!.type).toBe('site');
		expect(groups[0]!.key).toBe('Site');
	});

	it('orders groups site, code, data regardless of declaration order', () => {
		const groups = groupProjectLinks({
			links: [
				{ url: 'https://example.org/data', type: 'data' },
				{ url: 'https://github.com/a/b', type: 'code' },
				{ url: 'https://example.org' }
			]
		});
		expect(groups.map((g) => g.type)).toEqual(['site', 'code', 'data']);
	});

	it('keeps several links of one kind in declaration order', () => {
		const groups = groupProjectLinks({
			links: [
				{ url: 'https://github.com/a/first', type: 'code' },
				{ url: 'https://github.com/a/second', type: 'code' }
			]
		});
		expect(groups[0]!.links.map((l) => l.url)).toEqual([
			'https://github.com/a/first',
			'https://github.com/a/second'
		]);
	});

	it('drops kinds the project has no links for', () => {
		const groups = groupProjectLinks({ links: [{ url: 'https://github.com/a/b', type: 'code' }] });
		expect(groups.map((g) => g.type)).toEqual(['code']);
	});
});

describe('projectLinkText', () => {
	it('falls back to the bare address', () => {
		expect(projectLinkText({ url: 'https://islam.zmo.de/s/westafrica' })).toBe(
			'islam.zmo.de/s/westafrica'
		);
	});

	it('prefers an explicit label', () => {
		expect(
			projectLinkText({ url: 'https://github.com/fmadore/IwacSearch', label: 'IwacSearch' })
		).toBe('IwacSearch');
	});
});

describe('projectLinksOfType', () => {
	it('picks one kind in declaration order, an untyped link counting as a site', () => {
		const project = {
			links: [
				{ url: 'https://example.org/live' },
				{ url: 'https://github.com/a/b', type: 'code' as const },
				{ url: 'https://example.org/mirror', type: 'site' as const }
			]
		};
		expect(projectLinksOfType(project, 'site').map((l) => l.url)).toEqual([
			'https://example.org/live',
			'https://example.org/mirror'
		]);
		expect(projectLinksOfType(project, 'data')).toEqual([]);
	});
});

describe('storeLinkIcon', () => {
	it('returns the bundled icon for Microsoft Store and Mac App Store links', () => {
		expect(storeLinkIcon({ label: 'Microsoft Store' })).toBe('local:microsoft-store');
		expect(storeLinkIcon({ label: 'Mac App Store' })).toBe('simple-icons:apple');
		expect(storeLinkIcon({ label: 'GitHub releases' })).toBeUndefined();
		expect(storeLinkIcon({})).toBeUndefined();
	});
});

describe('projectStoreLinks', () => {
	it('returns every store install link in declaration order, excluding release pages', () => {
		const project = {
			links: [
				{ url: 'https://example.org/app' },
				{
					url: 'https://apps.microsoft.com/detail/X',
					label: 'Microsoft Store',
					type: 'install' as const
				},
				{
					url: 'https://apps.apple.com/us/app/x/id123',
					label: 'Mac App Store',
					type: 'install' as const
				},
				{
					url: 'https://github.com/a/b/releases',
					label: 'GitHub releases',
					type: 'install' as const
				}
			]
		};
		expect(projectStoreLinks(project).map((l) => l.label)).toEqual([
			'Microsoft Store',
			'Mac App Store'
		]);
	});

	it('falls back to the first install link when none is a named store', () => {
		const project = {
			links: [
				{
					url: 'https://github.com/a/b/releases',
					label: 'GitHub releases',
					type: 'install' as const
				},
				{ url: 'https://example.org/mirror', label: 'Mirror', type: 'install' as const }
			]
		};
		expect(projectStoreLinks(project).map((l) => l.label)).toEqual(['GitHub releases']);
		expect(projectStoreLinks({})).toEqual([]);
	});
});
