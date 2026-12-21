import type {
	DigitalHumanitiesProject,
	ProjectLink,
	ProjectLinkType
} from '#lib/types/digitalHumanities.ts';
import { formatDisplayUrl } from '#lib/utils/textUtils.ts';

export interface ProjectLinkGroup {
	type: ProjectLinkType;
	/** Mono key printed before the addresses of this kind. */
	key: string;
	links: ProjectLink[];
}

/** Display order; also the keys the CV and project pages print. */
const LINK_KEYS: readonly { type: ProjectLinkType; key: string }[] = [
	{ type: 'site', key: 'Site' },
	{ type: 'install', key: 'Install' },
	{ type: 'code', key: 'Code' },
	{ type: 'data', key: 'Data' }
] as const;

/** Groups a project's public addresses by kind, dropping empty groups. */
export function groupProjectLinks(
	project: Pick<DigitalHumanitiesProject, 'links'>
): ProjectLinkGroup[] {
	const all: ProjectLink[] = project.links ?? [];

	return LINK_KEYS.map(({ type, key }) => ({
		type,
		key,
		links: all.filter((link) => (link.type ?? 'site') === type)
	})).filter((group) => group.links.length > 0);
}

/**
 * What to print for a link: its explicit label, or the bare address — which is
 * what a CV should show, and what a reader can copy off a printed page.
 */
/** A project's addresses of one kind, in record order. */
export function projectLinksOfType(
	project: Pick<DigitalHumanitiesProject, 'links'>,
	type: ProjectLinkType
): ProjectLink[] {
	return (project.links ?? []).filter((link) => (link.type ?? 'site') === type);
}

export function projectLinkText(link: ProjectLink): string {
	return link.label ?? formatDisplayUrl(link.url);
}

/** Bundled icon names for app-store install links, keyed by link label. */
const STORE_ICONS: Readonly<Record<string, string>> = {
	'Microsoft Store': 'local:microsoft-store',
	'Mac App Store': 'simple-icons:apple'
};

/** Bundled icon name for a store link (Microsoft Store, Mac App Store), if any. */
export function storeLinkIcon(link: Pick<ProjectLink, 'label'>): string | undefined {
	return link.label ? STORE_ICONS[link.label] : undefined;
}

/**
 * The store install links of a project, in declaration order. Falls back to the
 * first install link when an application lists install addresses none of which
 * is a named store (for example GitHub releases only).
 */
export function projectStoreLinks(project: Pick<DigitalHumanitiesProject, 'links'>): ProjectLink[] {
	const installs = projectLinksOfType(project, 'install');
	const stores = installs.filter((link) => Boolean(storeLinkIcon(link)));
	return stores.length > 0 ? stores : installs.slice(0, 1);
}
