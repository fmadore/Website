/**
 * The names the networks join on.
 *
 * A credit is printed as its record spells it, so one person or institution can
 * appear under several spellings, each of which would be a node of its own. The
 * registries settle which are the same, but they are 220 KB and the pages need
 * only the handful of spellings that differ: these maps, sent by the page's
 * server load.
 */
import { institutions } from '#lib/data/institutions.ts';
import { allPeople } from '#lib/data/people/index.ts';
import type { CommunicationSummary } from '#lib/types/communication.ts';
import type { Contributor } from '#lib/types/contributor.ts';
import type { Publication } from '#lib/types/publication.ts';
import { collaboratorNameKey } from '#lib/utils/collaboratorAggregation.ts';
import { isPersonContributor } from '#lib/utils/contributor.ts';
import {
	englishRegionNames,
	institutionKey,
	splitNameList,
	type NameMap
} from '#lib/utils/networkAggregation.ts';

interface Credit {
	name: string;
	personId?: string;
}

/** Every name and alias of a registry, folded, onto its entry's own name. */
function registryNames(entries: readonly { name: string; aliases?: string[] }[]) {
	const names = new Map<string, string>();
	for (const { name, aliases = [] } of entries)
		for (const spelling of [name, ...aliases]) names.set(collaboratorNameKey(spelling), name);
	return names;
}

/**
 * Spelling → node name. A linked credit takes its person's name, any other the
 * registry name its spelling folds to; outside the registry, spellings that
 * differ only in accents, case or punctuation take the first one met.
 */
function nameMap(credits: Iterable<Credit>, byKey: Map<string, string>): NameMap {
	const nameById = new Map(allPeople.map((person) => [person.id, person.name]));
	const known = new Map(byKey);
	const map: Record<string, string> = {};
	for (const credit of credits) {
		const name = credit.name.trim();
		const key = collaboratorNameKey(name);
		const linked = credit.personId ? nameById.get(credit.personId) : undefined;
		const resolved = linked ?? known.get(key) ?? name;
		if (!known.has(key)) known.set(key, resolved);
		if (linked || !(name in map)) map[name] = resolved;
	}
	return Object.fromEntries(Object.entries(map).filter(([name, resolved]) => name !== resolved));
}

const credited = (contributors: readonly Contributor[] | null | undefined): Credit[] =>
	(contributors ?? [])
		.filter(isPersonContributor)
		.map((person) => (typeof person === 'string' ? { name: person } : person));

const named = (names: string | string[] | null | undefined): Credit[] =>
	splitNameList(names).map((name) => ({ name }));

/** For `buildPublicationCollaborationNetwork`. */
export function publicationPeopleNames(publications: readonly Publication[]): NameMap {
	return nameMap(
		publications.flatMap((pub) => [
			...credited(pub.authors),
			...named(pub.editors),
			...named(pub.prefacedBy ? [pub.prefacedBy] : []),
			...(pub.tableOfContents ?? []).flatMap((entry) =>
				typeof entry === 'string' ? [] : named(entry.authors)
			)
		]),
		registryNames(allPeople)
	);
}

/** For `buildCommunicationCoPresenterNetwork`. */
export function talkPeopleNames(talks: readonly CommunicationSummary[]): NameMap {
	return nameMap(
		talks.flatMap((talk) => [
			...credited(talk.authors),
			...(talk.participants ?? []),
			...(talk.papers ?? []).flatMap((paper) => paper.authors ?? [])
		]),
		registryNames(allPeople)
	);
}

/** For `buildInstitutionNetwork`, keyed on what `institutionKey` leaves. */
export function institutionNames(talks: readonly CommunicationSummary[]): NameMap {
	const countries = englishRegionNames();
	return nameMap(
		talks
			.flatMap((talk) => [
				...(talk.participants ?? []),
				...(talk.papers ?? []).flatMap((paper) => paper.authors ?? [])
			])
			.flatMap(({ affiliation }) =>
				affiliation ? [{ name: institutionKey(affiliation, countries) }] : []
			),
		registryNames(institutions)
	);
}
