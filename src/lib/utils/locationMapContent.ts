import { COUNTRY_COORDINATES, type LocationDatum, type LocationMapItem } from '#lib/data/geo.ts';
import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

type Coordinates = { lat: number; lng: number };

/** Precise institution markers must never inherit a country's centre. */
export function locationCoordinates(
	datum: LocationDatum,
	precisePoints = false
): Coordinates | undefined {
	const coordinates =
		precisePoints || datum.collaborators !== undefined
			? datum.coordinates
			: (datum.coordinates ?? COUNTRY_COORDINATES[datum.country]);
	if (
		!coordinates ||
		!Number.isFinite(coordinates.lat) ||
		!Number.isFinite(coordinates.lng) ||
		Math.abs(coordinates.lat) > 90 ||
		Math.abs(coordinates.lng) > 180
	) {
		return undefined;
	}
	return coordinates;
}

export function escapeMapText(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

/** Registry links are internal paths; reject schemes and protocol-relative URLs. */
export function locationItemHref(item: LocationMapItem, base: string, basePath: string): string {
	const href = item.href;
	return href?.startsWith('/') && !href.startsWith('//') && !href.includes('\\')
		? `${base}${href}`
		: `${base}${basePath}/${encodeURIComponent(item.id)}`;
}

/** A string from the data as a popup prints it: typeset, then escaped. */
export const popupText = (text: string): string =>
	escapeMapText(typesetQuotes(text).replaceAll(' ·', '\u00a0·'));

/** Titles printed per publisher or venue before the rest fold behind "+N more". */
const GROUP_HEAD = 3;

/**
 * A country's popup: its records, or past six of them one group per subtitle
 * (publisher, venue). A long group folds its tail, so every record the count
 * includes can be opened from the map.
 */
export function countryPopupContent(
	datum: LocationDatum,
	countLabel: string,
	base: string,
	basePath: string
): string {
	const href = (item: LocationMapItem) => escapeMapText(locationItemHref(item, base, basePath));
	let list: string;

	if (datum.items.length <= 6) {
		list = datum.items
			.map(
				(item) => `<li>
				<a href="${href(item)}" class="item-link">
					<span class="item-title">${popupText(item.title)}</span>
					${item.subtitle ? `<span class="item-subtitle">${popupText(item.subtitle)}</span>` : ''}
				</a>
			</li>`
			)
			.join('');
	} else {
		const groups = new Map<string, LocationMapItem[]>();
		for (const item of datum.items) {
			const key = item.subtitle || 'Other';
			groups.set(key, [...(groups.get(key) ?? []), item]);
		}
		const row = (item: LocationMapItem) =>
			`<li><a href="${href(item)}" class="item-link"><span class="item-title">${popupText(item.title)}</span></a></li>`;
		list = [...groups]
			.sort(([, a], [, b]) => b.length - a.length)
			.map(([subtitle, items]) => {
				const rest = items.slice(GROUP_HEAD);
				const more = rest.length
					? `<li><details class="more-items"><summary>+${rest.length} more</summary><ul class="item-sublist">${rest.map(row).join('')}</ul></details></li>`
					: '';
				return `<li class="subtitle-group">
					<span class="item-group"><span class="item-subtitle">${popupText(subtitle)}</span> <span class="item-group-count">${items.length}</span></span>
					<ul class="item-sublist">${items.slice(0, GROUP_HEAD).map(row).join('')}${more}</ul>
				</li>`;
			})
			.join('');
	}

	return `<div class="location-popup">
		<strong>${popupText(datum.country)}</strong>
		<div class="item-count">${countLabel}</div>
		<ul class="item-list">${list}</ul>
	</div>`;
}

/** Popup content uses the same people and linked records as the table below the map. */
export function collaboratorPopupContent(
	datum: LocationDatum,
	base: string,
	basePath: string
): string {
	const collaborators = datum.collaborators ?? [];
	const countLabel = `${datum.count} ${datum.count === 1 ? 'collaborator' : 'collaborators'}`;
	const people = collaborators
		.map((person) => {
			const items = person.items
				.map(
					(item) =>
						`<li><a class="item-link" href="${escapeMapText(locationItemHref(item, base, basePath))}"><span class="item-title">${popupText(item.title)}</span></a></li>`
				)
				.join('');
			return `<li>
				<span class="collaborator-name">${popupText(person.name)}</span>
				${person.confidence === 'uncertain' ? '<span class="affiliation-uncertain">Uncertain affiliation</span>' : ''}
				<ul class="item-sublist">${items}</ul>
			</li>`;
		})
		.join('');

	return `<div class="location-popup">
		<strong>${popupText(datum.label ?? datum.country)}</strong>
		<div class="item-count">${popupText(`${countLabel} · ${datum.country}`)}</div>
		<ul class="item-list">${people}</ul>
	</div>`;
}
