/**
 * Centralised site configuration
 * Single source of truth for contact info, social links, and author details
 */

// Types for social links
export interface SocialLink {
	name: string;
	url: string;
	icon: string;
	username?: string; // For display purposes (e.g., 'fmadore' for GitHub)
}

// Types for address
export interface Address {
	institution: string;
	institutionAbbreviation: string;
	institutionUrl: string;
	department?: string; // Optional department/research center line
	street?: string; // Optional street address
	room?: string; // Optional room number
	postalCode: string;
	city: string;
	country: string;
	mapsUrl: string;
}

// Types for author info
export interface AuthorInfo {
	name: string;
	fullName: string; // With title
	position: string;
	positionShort: string; // Two-word standing epithet: the masthead dateline and the home <title>
	jobTitle: string[]; // Precise current roles for Person JSON-LD (schema.org allows several)
	tagline: string; // Descriptive hero standfirst — subject + affiliation, not a role list
	nationality: string; // Used in Person JSON-LD structured data
}

export const author: AuthorInfo = {
	name: 'Frédérick Madore',
	fullName: 'Frédérick Madore, PhD',
	position:
		'Historian | Digital Humanities & AI | Researcher & Data Curator, University of Bayreuth',
	positionShort: 'Historian & Digital Humanist',
	jobTitle: ['Researcher', 'Data Curator', 'Co-Principal Investigator'],
	tagline:
		'Historian of Islam in francophone West Africa and digital humanist · Researcher and Data Curator, University of Bayreuth',
	nationality: 'Canada'
};

/**
 * Curated research topics for the Person JSON-LD `knowsAbout` field.
 * This list is editorial (it summarises the research profile for search
 * engines), so it lives here rather than being derived from tag data.
 */
export const researchTopics: string[] = [
	'Islam',
	'West Africa',
	'Muslim Societies',
	'History',
	'Religious Activism',
	'Secularism',
	'Muslim Politics',
	'Digital Humanities',
	'Artificial Intelligence',
	'Research Data Management',
	'Benin',
	'Togo',
	"Côte d'Ivoire",
	'Burkina Faso'
];

export const address: Address = {
	institution: 'Universität Bayreuth',
	institutionAbbreviation: 'UBT',
	institutionUrl: 'https://www.africamultiple.uni-bayreuth.de/en/index.html',
	department: 'Forschungszentrum für Afrikastudien',
	street: 'Universitätsstraße 30',
	room: 'Room 1.08',
	postalCode: '95447',
	city: 'Bayreuth',
	country: 'Germany',
	mapsUrl: 'https://maps.app.goo.gl/ZLoe7FJALUqaQ23m6'
};

/**
 * Stable external entities used to reconcile the Person schema with linked
 * data. Keep volatile biography in the local CV datasets; this small list is
 * only for durable identity concepts that benefit from an explicit `@id`.
 */
export const linkedData = {
	person: {
		wikidataId: 'Q55725595',
		openAlexId: 'A5000010243'
	},
	employer: {
		name: address.institution,
		url: 'https://www.uni-bayreuth.de/en/',
		wikidataId: 'Q702482',
		// Research Organization Registry; its own record cross-references Q702482.
		rorId: '0234wmv40'
	},
	nationality: {
		name: author.nationality,
		wikidataId: 'Q16'
	},
	occupations: [
		{ name: 'Historian', wikidataId: 'Q201788' },
		{ name: 'Digital Humanist', wikidataId: 'Q107619185' }
	],
	alumni: {
		'Université Laval': {
			wikidataId: 'Q1067935',
			rorId: '04sjchr03'
		}
	},
	funders: {
		volkswagen: {
			matches: ['Volkswagen Foundation'],
			wikidataId: 'Q1766743',
			rorId: '03bsmfz84',
			openAlexId: 'F4320320882',
			url: 'https://www.volkswagenstiftung.de/en'
		},
		sshrc: {
			matches: ['SSHRC', 'Social Sciences and Humanities Research Council of Canada (SSHRC)'],
			wikidataId: 'Q2993802',
			rorId: '04j5jqy92',
			url: 'https://www.sshrc-crsh.gc.ca'
		},
		frqsc: {
			matches: ['FRQSC', 'Fonds Québécois de la Recherche sur la Société et la Culture (FRQSC)'],
			wikidataId: 'Q30293391',
			rorId: '00shpc021',
			url: 'https://frq.gouv.qc.ca'
		},
		dfg: {
			matches: ['DFG Programme Point Sud'],
			wikidataId: 'Q707283',
			rorId: '018mejw64',
			url: 'https://www.dfg.de/en/'
		},
		thyssen: {
			matches: ['Fritz Thyssen Foundation'],
			wikidataId: 'Q1287572',
			rorId: '00f3sc705',
			url: 'https://www.fritz-thyssen-stiftung.de/en/'
		}
	}
} as const;

/**
 * Human-edited profile metadata; update only when the biography changes.
 * A plain `YYYY-MM-DD` is the intended form — `createWebPageSchema` widens it
 * to the full ISO 8601 date-time Google's Profile page report demands.
 */
export const profile = {
	dateModified: '2026-10-16'
} as const;

export const contact = {
	email: 'frederick.madore@uni-bayreuth.de'
};

export const website = {
	url: 'https://www.frederickmadore.com',
	domain: 'www.frederickmadore.com',
	rssPath: '/rss.xml'
};

// Social links with icons for Iconify (registered in #lib/icons.ts; academic
// profiles use the Academicons set so the trio shares one optical weight)
export const socialLinks = {
	email: {
		name: 'Email',
		url: `mailto:${contact.email}`,
		icon: 'mdi:email',
		username: contact.email
	} as SocialLink,
	linkedIn: {
		name: 'LinkedIn',
		url: 'https://www.linkedin.com/in/frederickmadore/',
		icon: 'mdi:linkedin',
		username: 'frederickmadore'
	} as SocialLink,
	github: {
		name: 'GitHub',
		url: 'https://github.com/fmadore',
		icon: 'mdi:github',
		username: 'fmadore'
	} as SocialLink,
	orcid: {
		name: 'ORCID',
		url: 'https://orcid.org/0000-0003-0959-2092',
		icon: 'academicons:orcid',
		username: '0000-0003-0959-2092'
	} as SocialLink,
	openAlex: {
		name: 'OpenAlex',
		url: 'https://openalex.org/A5000010243',
		icon: 'local:openalex',
		username: 'A5000010243'
	} as SocialLink,
	googleScholar: {
		name: 'Google Scholar',
		url: 'https://scholar.google.com/citations?user=naUK0RQAAAAJ',
		icon: 'academicons:google-scholar'
	} as SocialLink,
	researchGate: {
		name: 'ResearchGate',
		url: 'https://www.researchgate.net/profile/Frederick-Madore',
		icon: 'academicons:researchgate'
	} as SocialLink,
	bluesky: {
		name: 'Bluesky',
		url: 'https://bsky.app/profile/fmadore.bsky.social',
		icon: 'simple-icons:bluesky',
		username: 'fmadore.bsky.social'
	} as SocialLink
};

// Pre-grouped links for the Footer colophon. Four groups, in reading order:
// how to reach the person, where the scholarly record is indexed, where he
// posts, and how a machine reads this site. `withAddress` marks the one group
// that also prints the postal <address> block (rendered by Footer.svelte from
// `address`, so the street lines stay a record rather than becoming one
// six-line anchor). The Footer is the only consumer.
export interface FooterGroup {
	title: string;
	links: SocialLink[];
	withAddress?: boolean;
}

export const socialGroups: FooterGroup[] = [
	{
		title: 'Contact',
		links: [socialLinks.email],
		withAddress: true
	},
	{
		title: 'Academic',
		links: [
			socialLinks.googleScholar,
			socialLinks.orcid,
			socialLinks.openAlex,
			socialLinks.researchGate
		]
	},
	{
		title: 'Social',
		links: [socialLinks.linkedIn, socialLinks.github, socialLinks.bluesky]
	},
	{
		// The machine-readable exits this site already ships — the colophon of a
		// site that claims to be a structured record should say how to read it
		// without a browser.
		title: 'The record',
		links: [
			{ name: 'RSS feed', url: website.rssPath, icon: 'mdi:rss' },
			{ name: 'Sitemap', url: '/sitemap.xml', icon: 'lucide:map' },
			{ name: 'llms.txt', url: '/llms.txt', icon: 'lucide:file-text' },
			{
				name: 'MCP server',
				url: 'https://github.com/fmadore/Website/tree/main/mcp',
				icon: 'mdi:github'
			},
			{ name: 'Style guide', url: '/style-guide', icon: 'lucide:contrast' }
		]
	}
];
