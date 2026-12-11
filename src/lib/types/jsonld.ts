/**
 * Shared JSON-LD structured data interfaces.
 * Used across route load functions (publications, activities, communications, etc.)
 * to generate schema.org compliant structured data.
 */
import type { Contributor } from '#lib/types/contributor.ts';
import { getContributorName, isPersonContributor } from '#lib/utils/contributor.ts';

// --- Primitive Schema Types ---

export interface JsonLdPostalAddress {
	'@type': 'PostalAddress';
	addressLocality?: string;
	addressCountry?: string;
}

export interface JsonLdGeoCoordinates {
	'@type': 'GeoCoordinates';
	latitude: number;
	longitude: number;
}

export interface JsonLdPlace {
	'@type': 'Place';
	name: string;
	address?: string | JsonLdPostalAddress;
	geo?: JsonLdGeoCoordinates;
}

export interface JsonLdOrganization {
	'@type': 'Organization' | 'EducationalOrganization';
	'@id'?: string;
	name: string;
	url?: string;
	identifier?: JsonLdPropertyValue;
	sameAs?: string[];
}

/** A typed identifier — a DOI, a ROR id — named by the scheme that issued it. */
export interface JsonLdPropertyValue {
	'@type': 'PropertyValue';
	propertyID: string;
	value: string;
}

export interface JsonLdPerson {
	'@type': 'Person';
	'@id'?: string;
	name: string;
	url?: string;
	sameAs?: string[];
	jobTitle?: string | string[];
	affiliation?: JsonLdOrganization;
}

/** A credited contributor: a person, or an organisation credited as one (e.g. a research centre). */
export type JsonLdAgent = JsonLdPerson | JsonLdOrganization;

export interface JsonLdCountry {
	'@type': 'Country';
	'@id'?: string;
	name: string;
}

export interface JsonLdOccupation {
	'@type': 'Occupation';
	'@id'?: string;
	name: string;
}

export interface JsonLdEducationalCredential {
	'@type': 'EducationalOccupationalCredential';
	credentialCategory?: string;
	educationalLevel?: string;
	name?: string;
}

// --- Base JSON-LD ---

export interface BaseJsonLd {
	'@context': 'https://schema.org';
	'@type': string;
	/** The record's node id: its page URL plus `#record` (see `recordEntityId`). */
	'@id'?: string;
	name: string;
	headline?: string;
	description?: string;
	image?: string;
	keywords?: string;
	url?: string;
	/** The page this record is the main entity of — its `#webpage` node. */
	mainEntityOfPage?: { '@id': string };
	identifier?: string | JsonLdPropertyValue | (string | JsonLdPropertyValue)[];
	copyrightYear?: number;
	/** BCP 47 code(s), from `jsonLdLanguage()` — never a display name like "French". */
	inLanguage?: string | string[];
	/** The same work elsewhere: its DOI, Wikidata item, OpenAlex record. */
	sameAs?: string[];
	spatialCoverage?: JsonLdPlace[];
	/** schema.org's open-access flag. Emitted only when the work is free to read. */
	isAccessibleForFree?: boolean;
	/** MonetaryGrant `@id` references funding the work. */
	funding?: Array<{ '@id': string }>;
	/** Machine-readable file encoding (e.g., an open-access PDF). */
	encoding?: {
		'@type': 'MediaObject';
		encodingFormat: string;
		contentUrl: string;
	};
}

// --- Publication-Specific Types ---

export interface JsonLdPublicationContainer {
	'@type': 'PublicationIssue' | 'PublicationVolume' | 'Periodical' | 'Book';
	name?: string;
	issn?: string;
	volumeNumber?: string;
	issueNumber?: string;
	isbn?: string;
	author?: JsonLdAgent[];
	editor?: JsonLdAgent[];
}

export interface JsonLdScholarlyArticleCitation {
	'@type': 'ScholarlyArticle';
	name: string;
	author?: JsonLdPerson;
	datePublished?: string;
	isPartOf?: {
		'@type': 'Periodical';
		name: string;
	};
	url?: string;
	/** The review's Wikidata item, when one is recorded. */
	sameAs?: string[];
}

export interface BookJsonLd extends BaseJsonLd {
	'@type': 'Book';
	author?: JsonLdAgent[];
	editor?: JsonLdAgent[];
	datePublished?: string;
	isbn?: string;
	numberOfPages?: number;
	publisher?: JsonLdOrganization;
	citation?: JsonLdScholarlyArticleCitation[];
}

export interface ArticleJsonLd extends BaseJsonLd {
	'@type': 'ScholarlyArticle' | 'Article';
	author?: JsonLdAgent[];
	editor?: JsonLdAgent[];
	datePublished?: string;
	isPartOf?: JsonLdPublicationContainer;
	pagination?: string;
	publisher?: JsonLdOrganization;
}

export interface ReportJsonLd extends BaseJsonLd {
	'@type': 'Report';
	author?: JsonLdAgent[];
	datePublished?: string;
	reportNumber?: string;
	publisher?: JsonLdOrganization;
}

export interface BlogPostingJsonLd extends BaseJsonLd {
	'@type': 'BlogPosting';
	author?: JsonLdAgent | JsonLdAgent[];
	datePublished?: string;
	publisher?: JsonLdOrganization;
}

export interface ThesisJsonLd extends BaseJsonLd {
	'@type': 'Thesis';
	author?: JsonLdAgent[];
	datePublished?: string;
	publisher?: JsonLdOrganization;
}

/** Union of all publication-related JSON-LD types */
export type PublicationJsonLd =
	BookJsonLd | ArticleJsonLd | ReportJsonLd | BlogPostingJsonLd | ThesisJsonLd;

// --- Communication-Specific Types ---

export interface EventJsonLd extends BaseJsonLd {
	'@type': 'Event';
	startDate?: string;
	endDate?: string;
	location?: JsonLdPlace | { '@type': 'VirtualLocation'; url?: string };
	organizer?: JsonLdOrganization;
	performer?: JsonLdAgent[];
	eventAttendanceMode?: string;
	/** A work exhibited at the event: a poster session's poster. */
	workFeatured?: {
		'@type': 'DigitalDocument';
		name: string;
		genre: 'Poster';
		encodingFormat: 'application/pdf';
		url: string;
		thumbnailUrl?: string;
	};
}

// --- DH Project Types ---

export interface CreativeWorkJsonLd extends BaseJsonLd {
	'@type': 'CreativeWork' | 'WebSite' | 'Dataset' | 'SoftwareApplication';
	author?: JsonLdAgent[];
	datePublished?: string;
	dateModified?: string;
	publisher?: JsonLdOrganization;
	license?: string;
	/** SoftwareApplication only: where it runs, and where it is installed from. */
	operatingSystem?: string;
	applicationCategory?: string;
	installUrl?: string;
	/** A project's repositories and datasets (see `buildDhProjectJsonLd`). */
	hasPart?: JsonLdProjectPart[];
}

/** A repository or dataset a digital-humanities project publishes. */
export type JsonLdProjectPart =
	| {
			'@type': 'SoftwareSourceCode';
			name: string;
			codeRepository: string;
			/** The application the code builds, by its record `@id`. */
			targetProduct?: { '@id': string };
	  }
	| { '@type': 'Dataset'; name: string; description: string; url: string };

// --- Person Page Types ---

export interface PersonPageJsonLd {
	'@context': 'https://schema.org';
	'@type': 'Person';
	'@id': string;
	name: string;
	honorificPrefix?: string;
	description?: string;
	url?: string;
	image?: string;
	email?: string;
	jobTitle?: string | string[];
	hasOccupation?: JsonLdOccupation[];
	worksFor?: JsonLdOrganization;
	workLocation?: JsonLdPlace;
	nationality?: JsonLdCountry;
	alumniOf?: JsonLdOrganization[];
	memberOf?: JsonLdOrganization[];
	hasCredential?: JsonLdEducationalCredential[];
	identifier?: JsonLdPropertyValue[];
	award?: string[];
	knowsLanguage?: string[];
	sameAs?: string[];
	knowsAbout?: string[];
}

// --- Utility Functions ---

export function formatAuthor(contributor: Contributor): JsonLdPerson {
	const authorName = getContributorName(contributor);
	return { '@type': 'Person', name: authorName.trim() };
}

/** Corporate credits (`kind: 'organisation'`) become Organization nodes, never Persons. */
export function formatAuthors(authors: readonly Contributor[]): JsonLdAgent[] {
	return authors.map((contributor) =>
		isPersonContributor(contributor)
			? formatAuthor(contributor)
			: { '@type': 'Organization', name: getContributorName(contributor).trim() }
	);
}

export function formatPlaces(countries: string[]): JsonLdPlace[] {
	return countries.map((country) => ({ '@type': 'Place', name: country.trim() }));
}

/**
 * A record date for JSON-LD, at the precision the data has: `2017`, `2017-05`
 * or `2017-05-12`, each a valid ISO 8601 date.
 *
 * Records dated only by year or month used to be padded with a time, which
 * shipped `2017T00:00:00+01:00` — not a date in any format — and invented a
 * midnight in Berlin for every record that has a day. Anything that is not one
 * of the three shapes is dropped rather than published malformed.
 */
export function formatJsonLdDate(dateISO: string | undefined): string | undefined {
	return dateISO && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(dateISO) ? dateISO : undefined;
}

// --- Research Project Types ---

/** A node named by `@id` alone, with enough to read it out of context. */
export interface JsonLdNodeReference {
	'@type': string;
	'@id': string;
	name: string;
}

/**
 * A research project (schema.org ResearchProject, an Organization): its
 * period, its members, the grants that fund it (MonetaryGrant nodes in the
 * same graph, by `@id`) and the publications and talks it produced (their
 * record nodes, by `@id`).
 */
export interface ResearchProjectJsonLd {
	'@context': 'https://schema.org';
	'@type': 'ResearchProject';
	'@id': string;
	url: string;
	mainEntityOfPage: { '@id': string };
	name: string;
	alternateName?: string;
	description?: string;
	image?: string;
	foundingDate?: string;
	dissolutionDate?: string;
	member: JsonLdPerson[];
	areaServed?: { '@type': 'Place'; name: string }[];
	keywords?: string;
	sameAs?: string[];
	funding?: { '@id': string }[];
	subjectOf?: JsonLdNodeReference[];
}
