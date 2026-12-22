import { describe, it, expect } from 'vitest';
import {
	splitNameList,
	buildEgoNetwork,
	buildPublicationCollaborationNetwork,
	buildCommunicationCoPresenterNetwork,
	buildCooccurrenceNetwork,
	buildInstitutionNetwork,
	englishRegionNames,
	institutionKey,
	isInstitutionalAffiliation
} from './networkAggregation';
import type { NetworkData } from './networkAggregation';
import type { Publication } from '#lib/types/publication.ts';
import type { Communication } from '#lib/types/communication.ts';

const CENTER = 'Frédérick Madore';

function node(network: NetworkData, id: string) {
	return network.nodes.find((n) => n.id === id);
}

function edge(network: NetworkData, a: string, b: string, kind?: string) {
	return network.edges.find(
		(e) =>
			((e.source === a && e.target === b) || (e.source === b && e.target === a)) &&
			(kind === undefined || e.kind === kind)
	);
}

describe('splitNameList', () => {
	it('splits on commas, "and", and ampersands', () => {
		expect(splitNameList('Jane Doe, John Smith and Alice Roe')).toEqual([
			'Jane Doe',
			'John Smith',
			'Alice Roe'
		]);
		expect(splitNameList('Jane Doe & John Smith')).toEqual(['Jane Doe', 'John Smith']);
	});

	it('handles the Oxford comma', () => {
		expect(splitNameList('A. One, B. Two, and C. Three')).toEqual(['A. One', 'B. Two', 'C. Three']);
	});

	it('does not split names containing "and" as a substring', () => {
		expect(splitNameList('Alexander Smith')).toEqual(['Alexander Smith']);
		expect(splitNameList('Rosa Randall and Sandra Anderson')).toEqual([
			'Rosa Randall',
			'Sandra Anderson'
		]);
	});

	it('passes arrays through without splitting their entries', () => {
		expect(splitNameList(['Islam and politics', ' spaced '])).toEqual([
			'Islam and politics',
			'spaced'
		]);
	});

	it('trims, de-duplicates, and drops empties and nullish input', () => {
		expect(splitNameList(' Jane Doe ,, Jane Doe ')).toEqual(['Jane Doe']);
		expect(splitNameList(null)).toEqual([]);
		expect(splitNameList(undefined)).toEqual([]);
		expect(splitNameList('')).toEqual([]);
	});
});

describe('buildEgoNetwork', () => {
	type Item = {
		id?: string;
		title: string;
		direct: string[];
		groups?: { members: string[]; bridgeTo?: string[] }[];
	};
	const build = (items: Item[]) =>
		buildEgoNetwork(
			items,
			(i) => ({
				id: i.id ?? i.title,
				title: i.title,
				direct: i.direct,
				contributorGroups: i.groups
			}),
			{ centerName: CENTER }
		);

	it('returns empty data when no items produce collaborators', () => {
		expect(build([])).toEqual({ nodes: [], edges: [] });
		expect(build([{ title: 'Solo', direct: [CENTER] }])).toEqual({ nodes: [], edges: [] });
	});

	it('puts the centre first and sorts collaborators by weight descending', () => {
		const network = build([
			{ title: 'P1', direct: ['Ann'] },
			{ title: 'P2', direct: ['Ann', 'Bob'] }
		]);
		expect(network.nodes.map((n) => n.id)).toEqual([CENTER, 'Ann', 'Bob']);
		expect(network.nodes[0]!.kind).toBe('center');
		expect(node(network, 'Ann')?.weight).toBe(2);
		expect(node(network, 'Bob')?.weight).toBe(1);
	});

	it('counts records, not raw appearances nor titles', () => {
		const network = build([
			{ id: 'a', title: 'Same', direct: ['Ann', 'Ann'] },
			{ id: 'b', title: 'Same', direct: ['Ann'] }
		]);
		expect(node(network, 'Ann')?.weight).toBe(2);
		expect(node(network, 'Ann')?.items).toEqual(['Same', 'Same']);
	});

	it('joins the spellings of one person, the centre included', () => {
		const network = buildEgoNetwork(
			[
				{ id: 'a', direct: ['Ann Ba', 'F. Madore', 'Bob'] },
				{ id: 'b', direct: ['Anne Ba', 'Ann Ba'] }
			],
			({ id, direct }) => ({ id, title: id, direct }),
			{ centerName: CENTER, names: { 'Anne Ba': 'Ann Ba', 'F. Madore': CENTER } }
		);
		expect(network.nodes.map((n) => [n.id, n.weight])).toEqual([
			[CENTER, 2],
			['Ann Ba', 2],
			['Bob', 1]
		]);
	});

	it('excludes the centre from every name list', () => {
		const network = build([
			{ title: 'P1', direct: [CENTER, 'Ann'], groups: [{ members: [CENTER, 'Eve'] }] }
		]);
		expect(node(network, CENTER)?.kind).toBe('center');
		expect(network.nodes.filter((n) => n.id === CENTER)).toHaveLength(1);
		expect(edge(network, CENTER, CENTER)).toBeUndefined();
	});

	it('emits explicit direct edges from the centre to every node', () => {
		const network = build([{ title: 'P1', direct: ['Ann', 'Bob'] }]);
		expect(edge(network, CENTER, 'Ann', 'direct')?.weight).toBe(1);
		expect(edge(network, CENTER, 'Bob', 'direct')?.weight).toBe(1);
	});

	it('creates order-independent peer edges with unique-title weights', () => {
		const network = build([
			{ title: 'P1', direct: ['Ann', 'Bob'] },
			{ title: 'P2', direct: ['Bob', 'Ann'] }
		]);
		const peers = network.edges.filter((e) => e.kind === 'peer');
		expect(peers).toHaveLength(1);
		expect(peers[0]!.weight).toBe(2);
	});

	it('links contributor group members to each other and to bridge targets', () => {
		const network = build([
			{
				title: 'Chapter',
				direct: ['Ann'],
				groups: [{ members: ['Ed One', 'Ed Two'], bridgeTo: ['Ann'] }]
			}
		]);
		expect(edge(network, 'Ed One', 'Ed Two', 'contributor')).toBeDefined();
		expect(edge(network, 'Ed One', 'Ann', 'contributor')).toBeDefined();
		expect(edge(network, 'Ed Two', 'Ann', 'contributor')).toBeDefined();
		// The chapter co-author pair stays peer-only; no peer edge among editors.
		expect(edge(network, 'Ed One', 'Ed Two', 'peer')).toBeUndefined();
	});

	it('marks a person as collaborator when they are ever direct, regardless of order', () => {
		const contributorFirst = build([
			{ title: 'V1', direct: [], groups: [{ members: ['Ann'] }] },
			{ title: 'P1', direct: ['Ann'] }
		]);
		const directFirst = build([
			{ title: 'P1', direct: ['Ann'] },
			{ title: 'V1', direct: [], groups: [{ members: ['Ann'] }] }
		]);
		expect(node(contributorFirst, 'Ann')?.kind).toBe('collaborator');
		expect(node(directFirst, 'Ann')?.kind).toBe('collaborator');
	});

	it('marks contributor-only people as contributors', () => {
		const network = build([{ title: 'V1', direct: [], groups: [{ members: ['Eve'] }] }]);
		expect(node(network, 'Eve')?.kind).toBe('contributor');
	});
});

describe('buildPublicationCollaborationNetwork', () => {
	const pub = (overrides: Partial<Publication>): Publication =>
		({
			id: 'x',
			type: 'article',
			title: 'T',
			authors: [CENTER],
			date: '2024',
			dateISO: '2024',
			year: 2024,
			language: 'English',
			...overrides
		}) as Publication;

	it('treats co-authors as direct collaborators and excludes the centre', () => {
		const network = buildPublicationCollaborationNetwork(
			[pub({ authors: [CENTER, 'Ann Ba'] })],
			CENTER
		);
		expect(node(network, 'Ann Ba')?.kind).toBe('collaborator');
		expect(network.nodes.filter((n) => n.id === CENTER)).toHaveLength(1);
	});

	it('preserves the network when authors acquire person links across records', () => {
		const legacy = [
			pub({ title: 'First', authors: [CENTER, 'Ann Ba', 'Bob Di'] }),
			pub({ title: 'Second', authors: [CENTER, 'Ann Ba'] })
		];
		const linked = [
			pub({
				title: 'First',
				authors: [
					{ name: CENTER, personId: 'frederick-madore' },
					'Ann Ba',
					{ name: 'Bob Di', personId: 'bob-di' }
				]
			}),
			pub({ title: 'Second', authors: [CENTER, { name: 'Ann Ba', personId: 'ann-ba' }] })
		];
		expect(buildPublicationCollaborationNetwork(linked, CENTER)).toEqual(
			buildPublicationCollaborationNetwork(legacy, CENTER)
		);
	});

	it('excludes corporate credits from the network of people', () => {
		const network = buildPublicationCollaborationNetwork(
			[
				pub({
					authors: [CENTER, { name: 'CIRAM', kind: 'organisation' }, 'Ann Ba']
				})
			],
			CENTER
		);
		expect(network.nodes.map((n) => n.id)).toEqual([CENTER, 'Ann Ba']);
	});

	it('treats editors of non-chapter works and preface authors as direct', () => {
		const network = buildPublicationCollaborationNetwork(
			[pub({ type: 'book', editors: 'Ed One and Ed Two', prefacedBy: 'Pref Author' })],
			CENTER
		);
		expect(node(network, 'Ed One')?.kind).toBe('collaborator');
		expect(node(network, 'Ed Two')?.kind).toBe('collaborator');
		expect(node(network, 'Pref Author')?.kind).toBe('collaborator');
	});

	it('treats chapter volume editors as contributors bridged to co-authors', () => {
		const network = buildPublicationCollaborationNetwork(
			[pub({ type: 'chapter', authors: [CENTER, 'Ann Ba'], editors: 'Ed One, Ed Two' })],
			CENTER
		);
		expect(node(network, 'Ed One')?.kind).toBe('contributor');
		expect(edge(network, 'Ed One', 'Ed Two', 'contributor')).toBeDefined();
		expect(edge(network, 'Ed One', 'Ann Ba', 'contributor')).toBeDefined();
		expect(edge(network, 'Ed One', 'Ann Ba', 'peer')).toBeUndefined();
	});

	it('treats table-of-contents authors of edited volumes as contributors', () => {
		const network = buildPublicationCollaborationNetwork(
			[
				pub({
					type: 'special-issue',
					tableOfContents: [
						'Front matter',
						{ title: 'Article A', authors: ['Toc One', 'Toc Two'] },
						{ title: 'Article B', authors: [CENTER] }
					]
				})
			],
			CENTER
		);
		expect(node(network, 'Toc One')?.kind).toBe('contributor');
		expect(edge(network, 'Toc One', 'Toc Two', 'contributor')).toBeDefined();
	});

	it('does not split author names containing "and"', () => {
		const network = buildPublicationCollaborationNetwork(
			[pub({ authors: [CENTER, 'Alexander Smith'] })],
			CENTER
		);
		expect(node(network, 'Alexander Smith')).toBeDefined();
		expect(node(network, 'Alex')).toBeUndefined();
	});
});

describe('buildCommunicationCoPresenterNetwork', () => {
	const comm = (overrides: Partial<Communication>): Communication =>
		({
			id: 'c',
			title: 'Talk',
			authors: [CENTER],
			date: '2024',
			dateISO: '2024-01-01',
			year: 2024,
			conference: 'Conf',
			location: 'City',
			country: 'Country',
			...overrides
		}) as Communication;

	it('unions authors, participants, and paper authors, de-duplicated', () => {
		const network = buildCommunicationCoPresenterNetwork(
			[
				comm({
					authors: [CENTER, 'Ann Ba'],
					participants: [{ name: 'Ann Ba', role: 'chair' }, { name: 'Carl Di' }],
					papers: [{ title: 'Paper', authors: [{ name: 'Dana Ek', affiliation: 'Uni' }] }]
				})
			],
			CENTER
		);
		expect(network.nodes.map((n) => n.id)).toContain('Ann Ba');
		expect(network.nodes.map((n) => n.id)).toContain('Carl Di');
		expect(network.nodes.map((n) => n.id)).toContain('Dana Ek');
		expect(node(network, 'Ann Ba')?.weight).toBe(1);
		// Everyone on the same communication is peer-linked.
		expect(edge(network, 'Carl Di', 'Dana Ek', 'peer')).toBeDefined();
	});

	it('deduplicates linked co-presenters also credited as paper authors and participants', () => {
		const network = buildCommunicationCoPresenterNetwork(
			[
				comm({
					authors: [
						{ name: CENTER, personId: 'frederick-madore' },
						'Ann Ba',
						{ name: 'Carl Di', personId: 'carl-di' }
					],
					participants: [{ name: 'Ann Ba', personId: 'ann-ba' }],
					papers: [{ title: 'Paper', authors: [{ name: 'Carl Di', personId: 'carl-di' }] }]
				})
			],
			CENTER
		);
		expect(network.nodes.map((n) => n.id)).toEqual([CENTER, 'Ann Ba', 'Carl Di']);
		expect(node(network, 'Carl Di')?.weight).toBe(1);
		expect(edge(network, 'Ann Ba', 'Carl Di', 'peer')?.weight).toBe(1);
	});

	it('excludes corporate bylines from the co-presenter network', () => {
		const network = buildCommunicationCoPresenterNetwork(
			[comm({ authors: [CENTER, { name: 'CIRAM', kind: 'organisation' }, 'Ann Ba'] })],
			CENTER
		);
		expect(network.nodes.map((n) => n.id)).toEqual([CENTER, 'Ann Ba']);
	});
});

describe('buildCooccurrenceNetwork', () => {
	type Item = { id?: string; title: string; tags?: string[] };
	const build = (
		items: Item[],
		options: Partial<Parameters<typeof buildCooccurrenceNetwork<Item>>[1]> = {}
	) =>
		buildCooccurrenceNetwork(items, {
			getKeys: (i) => i.tags,
			getId: (i) => i.id ?? i.title,
			getTitle: (i) => i.title,
			...options
		});

	it('counts two items of one title as two', () => {
		const network = build([
			{ id: 'a', title: 'Same', tags: ['x', 'y'] },
			{ id: 'b', title: 'Same', tags: ['x', 'y'] }
		]);
		expect(node(network, 'x')?.weight).toBe(2);
		expect(edge(network, 'x', 'y')?.weight).toBe(2);
	});

	it('weights nodes by item count and edges by shared items', () => {
		const network = build(
			[
				{ title: 'P1', tags: ['islam', 'politics'] },
				{ title: 'P2', tags: ['islam', 'politics'] },
				{ title: 'P3', tags: ['islam'] }
			],
			{ minNodeWeight: 1, minEdgeWeight: 1 }
		);
		expect(node(network, 'islam')?.weight).toBe(3);
		expect(node(network, 'politics')?.weight).toBe(2);
		expect(edge(network, 'islam', 'politics', 'cooccurrence')?.weight).toBe(2);
		expect(network.nodes.every((n) => n.kind === 'entity')).toBe(true);
	});

	it('applies node and edge thresholds (defaults drop singletons and one-off pairs)', () => {
		const network = build([
			{ title: 'P1', tags: ['a', 'b', 'rare'] },
			{ title: 'P2', tags: ['a', 'b'] }
		]);
		expect(node(network, 'rare')).toBeUndefined();
		expect(edge(network, 'a', 'b')?.weight).toBe(2);
	});

	it('drops nodes left isolated after edge filtering by default', () => {
		const network = build([
			{ title: 'P1', tags: ['a', 'b'] },
			{ title: 'P2', tags: ['a', 'b'] },
			{ title: 'P3', tags: ['lonely'] },
			{ title: 'P4', tags: ['lonely'] }
		]);
		expect(node(network, 'lonely')).toBeUndefined();
		expect(node(network, 'a')).toBeDefined();
	});

	it('keeps isolated nodes when dropIsolatedNodes is false', () => {
		const network = build(
			[
				{ title: 'P3', tags: ['lonely'] },
				{ title: 'P4', tags: ['lonely'] }
			],
			{ dropIsolatedNodes: false }
		);
		expect(node(network, 'lonely')?.weight).toBe(2);
	});

	it('de-duplicates keys within a single item', () => {
		const network = build([{ title: 'P1', tags: ['a', 'a', ' a '] }], {
			minNodeWeight: 1,
			minEdgeWeight: 1,
			dropIsolatedNodes: false
		});
		expect(node(network, 'a')?.weight).toBe(1);
		expect(network.edges).toHaveLength(0);
	});

	it('skips items with no keys', () => {
		const network = build([{ title: 'P1' }, { title: 'P2', tags: [] }], {
			minNodeWeight: 1,
			minEdgeWeight: 1
		});
		expect(network.nodes).toHaveLength(0);
	});
});

describe('buildInstitutionNetwork', () => {
	it('extracts affiliations from participants and paper authors', () => {
		const comms = [
			{
				id: 'c1',
				title: 'Panel',
				authors: [CENTER],
				date: '2024',
				dateISO: '2024-01-01',
				year: 2024,
				conference: 'Conf',
				location: 'City',
				country: 'Country',
				participants: [{ name: 'Ann', affiliation: 'Uni A' }, { name: 'NoAffil' }],
				papers: [
					{
						title: 'Paper',
						authors: [
							{ name: 'Bob', affiliation: 'Uni B' },
							{ name: 'Cara', affiliation: 'Uni A' }
						]
					}
				]
			}
		] as Communication[];

		const network = buildInstitutionNetwork(comms);
		expect(node(network, 'Uni A')?.weight).toBe(1);
		expect(node(network, 'Uni B')?.weight).toBe(1);
		expect(edge(network, 'Uni A', 'Uni B', 'cooccurrence')).toBeDefined();
		// Missing affiliations never become nodes.
		expect(network.nodes.map((n) => n.id)).not.toContain('');
	});

	function talk(id: string, affiliations: string[]): Communication {
		return {
			id,
			title: `Talk ${id}`,
			authors: [CENTER],
			date: '2024',
			dateISO: '2024-01-01',
			year: 2024,
			conference: 'Conf',
			location: 'City',
			country: 'Country',
			participants: affiliations.map((affiliation, i) => ({ name: `P${i}`, affiliation }))
		} as Communication;
	}

	it('keeps role descriptions out of the institution nodes', () => {
		const network = buildInstitutionNetwork([
			talk('t1', [
				'University of Bayreuth',
				'Author of The Shipikisha Club',
				'Author of Don’t Answer When They Call Your Name',
				'Founder, Archivi.ng',
				'Translator and Editor at Ituĩka',
				'Open Restitution'
			])
		]);
		expect(network.nodes.map((n) => n.id).sort()).toEqual([
			'Open Restitution',
			'University of Bayreuth'
		]);
	});

	it('folds a trailing country into the institution it qualifies', () => {
		const network = buildInstitutionNetwork([
			talk('t1', ['University of Ibadan, Nigeria', 'University of Bayreuth']),
			talk('t2', ['University of Ibadan', 'University of Bayreuth, Germany'])
		]);
		expect(network.nodes.map((n) => n.id).sort()).toEqual([
			'University of Bayreuth',
			'University of Ibadan'
		]);
		expect(node(network, 'University of Ibadan')?.weight).toBe(2);
		expect(edge(network, 'University of Ibadan', 'University of Bayreuth')?.weight).toBe(2);
	});

	it('shares one unit of tie strength across a large event', () => {
		const big = Array.from({ length: 9 }, (_, i) => `Inst ${i}`);
		const network = buildInstitutionNetwork([
			talk('workshop', big),
			talk('panel', ['Inst 0', 'Inst 1'])
		]);
		const repeated = edge(network, 'Inst 0', 'Inst 1')!;
		const once = edge(network, 'Inst 2', 'Inst 3')!;
		// Counts stay counts: the tooltip reports shared events.
		expect(repeated.weight).toBe(2);
		expect(once.weight).toBe(1);
		// 1/(9−1) from the workshop, plus 1 from the two-institution panel.
		expect(repeated.strength).toBeCloseTo(1 + 1 / 8);
		expect(once.strength).toBeCloseTo(1 / 8);
	});
});

describe('isInstitutionalAffiliation', () => {
	it('accepts names of bodies and rejects role descriptions', () => {
		for (const name of [
			'Leibniz-Zentrum Moderner Orient',
			'LASDEL, Niger',
			'Institut des Mondes Africains (IMAF)',
			'Indian Institute of Science'
		])
			expect(isInstitutionalAffiliation(name)).toBe(true);
		for (const role of [
			'Author of The Shipikisha Club',
			'Founder, Archivi.ng',
			'Translator and Editor at Ituĩka',
			'Unaffiliated scholar',
			'Independent researcher',
			''
		])
			expect(isInstitutionalAffiliation(role)).toBe(false);
	});
});

describe('institutionKey', () => {
	const countries = new Set(['Nigeria', 'Niger', "Côte d'Ivoire"]);
	it('drops only a final segment that is a country', () => {
		expect(institutionKey('University of Ibadan, Nigeria', countries)).toBe('University of Ibadan');
		expect(institutionKey("Université Alassane Ouattara, Côte d'Ivoire", countries)).toBe(
			'Université Alassane Ouattara'
		);
		expect(institutionKey('LLACAN, Centre national de la recherche scientifique', countries)).toBe(
			'LLACAN, Centre national de la recherche scientifique'
		);
		expect(institutionKey('Quaid-i-Azam University, Islamabad, Pakistan', countries)).toBe(
			'Quaid-i-Azam University, Islamabad, Pakistan'
		);
	});
});

describe('englishRegionNames', () => {
	it('knows the countries the affiliations name, apostrophes folded', () => {
		const names = englishRegionNames();
		for (const country of ['Nigeria', 'Niger', 'Germany', 'Pakistan', "Côte d'Ivoire", 'Canada'])
			expect(names.has(country)).toBe(true);
		expect(names.has('Islamabad')).toBe(false);
	});
});
