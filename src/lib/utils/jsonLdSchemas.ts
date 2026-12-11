/**
 * JSON-LD schema types and generic factories (schema.org structured data).
 *
 * Split out of seoUtils.ts: this module owns generic site/page schema
 * construction (WebSite, Person, breadcrumbs, WebPage, grants, @graph
 * combination); seoUtils.ts owns SEO description/keyword generation and does
 * not re-export this module, so each symbol has one import path. Per-entity
 * detail-page builders live in `#lib/utils/entityJsonLd.ts`.
 *
 * `SEO.svelte` imports this module on every page, so it must stay free of
 * datasets: the home page's dataset-derived Person schema lives in
 * `#lib/server/personSchema.ts`.
 */
import type { Grant } from '#lib/types/grant.ts';
import type { JsonLdOrganization, JsonLdOccupation } from '#lib/types/jsonld.ts';
import { author, website, socialLinks, linkedData } from '#lib/data/siteConfig.ts';
import { getDefaultDescription, siteUrl } from '#lib/utils/siteHelpers.ts';

// ============================================================================
// JSON-LD SCHEMA TYPES
// ============================================================================

/**
 * BreadcrumbItem for JSON-LD BreadcrumbList schema
 */
export interface BreadcrumbItem {
	name: string;
	url: string;
}

/**
 * WebSite schema for JSON-LD - helps Google understand site structure
 * and enables potential sitelinks in search results
 */
export interface WebSiteSchema {
	'@context': 'https://schema.org';
	'@type': 'WebSite';
	'@id': string;
	name: string;
	alternateName?: string;
	url: string;
	description?: string;
	publisher?: {
		'@id': string;
	};
	potentialAction?: {
		'@type': 'SearchAction';
		target: {
			'@type': 'EntryPoint';
			urlTemplate: string;
		};
		'query-input': string;
	};
	inLanguage?: string;
}

/**
 * Organization/Person schema for JSON-LD - establishes entity identity
 */
export interface PersonSchema {
	'@context': 'https://schema.org';
	'@type': 'Person';
	'@id': string;
	name: string;
	description?: string;
	url: string;
	image?: string;
	jobTitle?: string | string[];
	hasOccupation?: JsonLdOccupation[];
	worksFor?: JsonLdOrganization;
	sameAs?: string[];
}

/**
 * BreadcrumbList schema for JSON-LD - critical for SEO hierarchy
 */
export interface BreadcrumbListSchema {
	'@context': 'https://schema.org';
	'@type': 'BreadcrumbList';
	itemListElement: Array<{
		'@type': 'ListItem';
		position: number;
		name: string;
		item: string;
	}>;
}

/**
 * WebPage schema for JSON-LD - describes individual pages
 */
export interface WebPageSchema {
	'@context': 'https://schema.org';
	'@type': 'WebPage' | 'CollectionPage' | 'AboutPage' | 'ProfilePage';
	'@id': string;
	name: string;
	description?: string;
	url: string;
	isPartOf?: {
		'@id': string;
	};
	breadcrumb?: {
		'@id': string;
	};
	inLanguage?: string;
	datePublished?: string;
	dateModified?: string;
	/** Required for ProfilePage - references the Person entity being profiled */
	mainEntity?: {
		'@id': string;
	};
}

/**
 * MonetaryGrant schema for JSON-LD - Schema.org structured data for research grants
 * @see https://schema.org/MonetaryGrant
 */
export interface MonetaryGrantSchema {
	'@context'?: 'https://schema.org';
	'@type': 'MonetaryGrant';
	'@id'?: string;
	name: string;
	description?: string;
	funder: JsonLdOrganization;
	startDate?: string;
	endDate?: string;
	amount?: {
		'@type': 'MonetaryAmount';
		value: number;
		currency: string;
	};
	identifier?: string;
	url?: string;
	sameAs?: string[];
}

// ============================================================================
// JSON-LD SCHEMA GENERATORS
// ============================================================================

const SITE_URL = website.url;
const SITE_NAME = author.name;
const SITE_DESCRIPTION = getDefaultDescription();
export const wikidataEntityUrl = (id: string): string => `https://www.wikidata.org/entity/${id}`;
export const wikidataPageUrl = (id: string): string => `https://www.wikidata.org/wiki/${id}`;
export const openAlexUrl = (id: string): string => `https://openalex.org/${id}`;
export const rorUrl = (id: string): string => `https://ror.org/${id}`;

/** `@id` of a page's WebPage node, for the page at this route path. */
export function webPageId(path: string): string {
	return `${siteUrl(path)}#webpage`;
}

/**
 * `@id` of the thing a record page describes — the publication, talk, post or
 * project — as distinct from the page about it (`#webpage`). The record names
 * its page with `mainEntityOfPage` and the page names the record with
 * `mainEntity`, so a consumer can tell the article from the page that lists it.
 */
export function recordEntityId(path: string): string {
	return `${siteUrl(path)}#record`;
}

/**
 * Creates a WebSite schema - add to root layout for sitelinks eligibility
 * This schema helps Google understand your site structure and potentially
 * display sitelinks (sub-pages) in search results
 */
export function createWebSiteSchema(): WebSiteSchema {
	return {
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		'@id': `${SITE_URL}/#website`,
		name: SITE_NAME,
		alternateName: `Dr. ${author.name}`,
		url: SITE_URL,
		description: SITE_DESCRIPTION,
		publisher: {
			'@id': `${SITE_URL}/#person`
		},
		inLanguage: 'en-US'
	};
}

/**
 * Creates a Person schema for the site owner
 * Links the website to the person entity for better knowledge graph integration
 */
export function createPersonSchema(): PersonSchema {
	return {
		'@context': 'https://schema.org',
		'@type': 'Person',
		'@id': `${SITE_URL}/#person`,
		name: author.name,
		description: author.tagline,
		url: SITE_URL,
		image: `${SITE_URL}/images/Profile-picture.webp`,
		jobTitle: author.jobTitle,
		hasOccupation: linkedData.occupations.map((occupation) => ({
			'@type': 'Occupation',
			'@id': wikidataEntityUrl(occupation.wikidataId),
			name: occupation.name
		})),
		worksFor: {
			'@type': 'EducationalOrganization',
			'@id': wikidataEntityUrl(linkedData.employer.wikidataId),
			name: linkedData.employer.name,
			url: linkedData.employer.url,
			// ROR is the identifier scholarly infrastructure (Crossref, ORCID,
			// DataCite, OpenAlex) keys an institution on; Wikidata stays the @id.
			identifier: {
				'@type': 'PropertyValue',
				propertyID: 'ROR',
				value: rorUrl(linkedData.employer.rorId)
			},
			sameAs: [rorUrl(linkedData.employer.rorId)]
		},
		sameAs: [
			socialLinks.linkedIn.url,
			socialLinks.github.url,
			socialLinks.orcid.url,
			openAlexUrl(linkedData.person.openAlexId),
			socialLinks.bluesky.url,
			socialLinks.googleScholar.url,
			socialLinks.researchGate.url,
			'https://hcommons.org/members/fmadore/',
			'https://zmo.academia.edu/FrederickMadore',
			wikidataPageUrl(linkedData.person.wikidataId)
		]
	};
}

/**
 * Creates a BreadcrumbList schema from an array of breadcrumb items
 * Critical for SEO - helps Google understand page hierarchy and display
 * breadcrumb trails in search results
 *
 * @param items - Array of breadcrumb items with name and url
 * @returns BreadcrumbList JSON-LD schema
 *
 * @example
 * createBreadcrumbSchema([
 *   { name: 'Home', url: 'https://www.frederickmadore.com' },
 *   { name: 'Research', url: 'https://www.frederickmadore.com/research' }
 * ])
 */
export function createBreadcrumbSchema(items: BreadcrumbItem[]): BreadcrumbListSchema {
	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: item.name,
			item: item.url
		}))
	};
}

/**
 * Widens a bare `YYYY-MM-DD` to a full ISO 8601 date-time in UTC.
 *
 * schema.org tolerates a plain `Date` for these fields, but Google's Profile
 * page report validates `dateCreated`/`dateModified` as `DateTime` and rejects
 * a date-only value ("Invalid date/time value for dateModified"). Editors
 * should keep writing plain dates — the time is the fiction here, so it is
 * pinned to midnight UTC rather than invented per timezone. Anything already
 * carrying a time (and therefore an offset) is passed through untouched.
 */
function toSchemaDateTime(value: string): string {
	return /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value;
}

/**
 * Creates a WebPage schema for individual pages
 * Links to the website and breadcrumb for complete semantic structure
 * For ProfilePage types, automatically includes mainEntity reference to Person;
 * a record page passes its record's `@id` (`recordEntityId`) as `mainEntity`.
 */
export function createWebPageSchema(options: {
	name: string;
	description?: string;
	path: string;
	type?: 'WebPage' | 'CollectionPage' | 'AboutPage' | 'ProfilePage';
	datePublished?: string;
	dateModified?: string;
	/** `@id` of the thing this page describes. */
	mainEntity?: string;
}): WebPageSchema {
	const {
		name,
		description,
		path,
		type = 'WebPage',
		datePublished,
		dateModified,
		mainEntity
	} = options;
	const url = siteUrl(path);

	const schema: WebPageSchema = {
		'@context': 'https://schema.org',
		'@type': type,
		'@id': webPageId(path),
		name,
		description,
		url,
		isPartOf: {
			'@id': `${SITE_URL}/#website`
		},
		inLanguage: 'en-US',
		...(datePublished && { datePublished: toSchemaDateTime(datePublished) }),
		...(dateModified && { dateModified: toSchemaDateTime(dateModified) })
	};

	// A record page names its record; a ProfilePage requires mainEntity to
	// reference the Person being profiled.
	if (mainEntity) {
		schema.mainEntity = { '@id': mainEntity };
	} else if (type === 'ProfilePage') {
		schema.mainEntity = {
			'@id': `${SITE_URL}/#person`
		};
	}

	return schema;
}

/**
 * Creates a MonetaryGrant schema from a Grant data object
 * Only includes awarded grants — turned-down grants are excluded from structured data
 *
 * @param grant - Grant data object
 * @param pageUrl - URL of the page containing the grant (used for @id)
 * @returns MonetaryGrant JSON-LD schema, or null if grant is not awarded
 */
function resolveFunderOrganization(funderName: string): JsonLdOrganization {
	const match = Object.values(linkedData.funders).find((entry) =>
		(entry.matches as readonly string[]).includes(funderName)
	);
	if (!match) {
		return { '@type': 'Organization', name: funderName };
	}
	const sameAs = [rorUrl(match.rorId)];
	if ('openAlexId' in match && match.openAlexId) {
		sameAs.push(openAlexUrl(match.openAlexId));
	}
	return {
		'@type': 'Organization',
		'@id': wikidataEntityUrl(match.wikidataId),
		name: funderName,
		url: match.url,
		identifier: {
			'@type': 'PropertyValue',
			propertyID: 'ROR',
			value: rorUrl(match.rorId)
		},
		sameAs
	};
}

export function createMonetaryGrantSchema(
	grant: Grant,
	pageUrl: string
): MonetaryGrantSchema | null {
	if (grant.status && grant.status !== 'Awarded') return null;

	const schema: MonetaryGrantSchema = {
		'@type': 'MonetaryGrant',
		'@id': `${pageUrl}#grant-${grant.id}`,
		name: grant.title,
		funder: resolveFunderOrganization(grant.funder)
	};

	if (grant.projectTitle) {
		schema.description = grant.projectTitle;
	}

	if (grant.dateISOStart) {
		schema.startDate = grant.dateISOStart;
	}

	if (grant.dateISOEnd) {
		schema.endDate = grant.dateISOEnd;
	}

	if (grant.amount && grant.currency) {
		schema.amount = {
			'@type': 'MonetaryAmount',
			value: grant.amount,
			currency: grant.currency
		};
	}

	if (grant.funderAwardId || grant.id) {
		schema.identifier = grant.funderAwardId ?? grant.id;
	}

	if (grant.url) {
		schema.url = grant.url;
	}

	const sameAs: string[] = [];
	if (grant.openAlexId) sameAs.push(openAlexUrl(grant.openAlexId));
	if (grant.wikidataId) sameAs.push(wikidataPageUrl(grant.wikidataId));
	if (sameAs.length > 0) {
		schema.sameAs = sameAs;
	}

	return schema;
}

/**
 * Creates MonetaryGrant schemas for all awarded grants associated with a project
 *
 * @param grants - Array of Grant data objects
 * @param pageUrl - URL of the page containing the grants
 * @returns Array of MonetaryGrant JSON-LD schemas (only awarded grants)
 */
export function createMonetaryGrantSchemas(
	grants: Grant[],
	pageUrl: string
): MonetaryGrantSchema[] {
	return grants
		.map((grant) => createMonetaryGrantSchema(grant, pageUrl))
		.filter((schema): schema is MonetaryGrantSchema => schema !== null);
}

/**
 * Combines multiple JSON-LD schemas into a single @graph structure
 * This is the recommended approach for multiple schemas on one page
 */
export function combineSchemas(schemas: object[]): string {
	return JSON.stringify({
		'@context': 'https://schema.org',
		'@graph': schemas.map((schema) => {
			// Remove @context from individual schemas when combining
			const { '@context': _, ...rest } = schema as { '@context'?: string };
			return rest;
		})
	});
}

/**
 * Helper to create breadcrumbs for main sections
 * Provides consistent breadcrumb structure across the site
 */
export function createSectionBreadcrumbs(
	sectionName: string,
	sectionPath: string,
	subPage?: { name: string; path: string }
): BreadcrumbItem[] {
	const breadcrumbs: BreadcrumbItem[] = [
		// The home page's canonical address carries its slash.
		{ name: 'Home', url: siteUrl('/') },
		{ name: sectionName, url: siteUrl(sectionPath) }
	];

	if (subPage) {
		breadcrumbs.push({
			name: subPage.name,
			url: siteUrl(subPage.path)
		});
	}

	return breadcrumbs;
}
