import { describe, expect, it } from 'vitest';
import { allPublications } from '#lib/data/publications/index.ts';
import { allCommunicationSummaries } from '#lib/data/communications/summaries.ts';
import { institutions } from '#lib/data/institutions.ts';
import { allPeople } from '#lib/data/people/index.ts';
import { author } from '#lib/data/siteConfig.ts';
import { collaboratorNameKey } from '#lib/utils/collaboratorAggregation.ts';
import {
	buildCommunicationCoPresenterNetwork,
	buildInstitutionNetwork,
	buildPublicationCollaborationNetwork,
	type NetworkData
} from '#lib/utils/networkAggregation.ts';
import { institutionNames, publicationPeopleNames, talkPeopleNames } from './networkNames.ts';

/** Nodes that are one entry of a registry, or one name spelled two ways. */
function split(network: NetworkData, registry: readonly { name: string; aliases?: string[] }[]) {
	const entry = new Map(
		registry.flatMap(({ name, aliases = [] }) =>
			[name, ...aliases].map((spelling) => [collaboratorNameKey(spelling), name] as const)
		)
	);
	const seen = new Map<string, string[]>();
	for (const { id } of network.nodes) {
		const key = entry.get(collaboratorNameKey(id)) ?? collaboratorNameKey(id);
		seen.set(key, [...(seen.get(key) ?? []), id]);
	}
	return [...seen.values()].filter((ids) => ids.length > 1);
}

describe('the networks over the real records', () => {
	it('draws each collaborator once', () => {
		const raw = buildPublicationCollaborationNetwork(allPublications, author.name);
		const joined = buildPublicationCollaborationNetwork(
			allPublications,
			author.name,
			publicationPeopleNames(allPublications)
		);
		expect(split(raw, allPeople).length).toBeGreaterThan(0);
		expect(split(joined, allPeople)).toEqual([]);
	});

	it('draws each co-presenter once', () => {
		const joined = buildCommunicationCoPresenterNetwork(
			allCommunicationSummaries,
			author.name,
			talkPeopleNames(allCommunicationSummaries)
		);
		expect(split(joined, allPeople)).toEqual([]);
	});

	it('draws each institution once', () => {
		const raw = buildInstitutionNetwork(allCommunicationSummaries);
		const joined = buildInstitutionNetwork(allCommunicationSummaries, {
			names: institutionNames(allCommunicationSummaries)
		});
		expect(split(raw, institutions).length).toBeGreaterThan(0);
		expect(split(joined, institutions)).toEqual([]);
	});

	it('sends only the spellings that change', () => {
		const maps = [
			publicationPeopleNames(allPublications),
			talkPeopleNames(allCommunicationSummaries),
			institutionNames(allCommunicationSummaries)
		];
		for (const map of maps) {
			expect(Object.entries(map).filter(([name, resolved]) => name === resolved)).toEqual([]);
			expect(JSON.stringify(map).length).toBeLessThan(4096);
		}
	});
});
