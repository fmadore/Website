export interface IframeEmbed {
	type: 'iframe'; // Discriminating property
	id: string; // Unique ID for the iframe embed, e.g., 'exhibit1-timeline'
	title?: string;
	src: string;
	description?: string; // HTML content allowed
	height?: string;
	variant?: 'fixed' | 'responsive' | 'document';
	allowfullscreen?: boolean;
	/** External embeds are sandboxed by default; null explicitly opts out. */
	sandbox?: string | null;
	showTitle?: boolean; // Whether to display the iframe title above the embed
}

export interface ImageEmbed {
	type: 'image'; // Discriminating property
	id: string; // Unique ID for the image embed
	title?: string;
	src: string; // URL of the image
	alt: string; // Alt text for the image
	description?: string; // HTML content allowed, displayed below the image
	containerClass?: string; // For styling the container of the image + description
	showTitle?: boolean; // Whether to display the title above the image
	linkUrl?: string; // Optional URL to link the image to
}

export type EmbeddableContentItem = IframeEmbed | ImageEmbed;

export interface Review {
	text: string;
	url: string;
	quote?: string; // Optional field for an excerpt from the review
}

export interface ProjectPublication {
	text: string;
	url: string;
}

/**
 * What a project link points at. Drives the mono key printed before the
 * addresses on the CV ("Site", "Install", "Code", "Data"). Defaults to 'site'.
 * `install` is where an application is obtained: a store listing, a releases
 * page.
 */
export type ProjectLinkType = 'site' | 'install' | 'code' | 'data';

/**
 * Where an application stands: `released` has a public stable release anyone
 * can install, `beta` has public test builds only, `in-development` has no
 * public build yet.
 */
export type ApplicationStatus = 'released' | 'beta' | 'in-development';

/**
 * A standalone application: software a reader installs and runs, rather than
 * a site, a dataset or a pipeline. Its presence files the record under
 * "Software & applications" (`projectGroup`), and nothing else about the
 * record changes: it keeps its address, its methods and its research context,
 * so an application that serves digital humanities research is still found by
 * its methods alongside the projects.
 */
export interface SoftwareApplication {
	status: ApplicationStatus;
	/**
	 * The operating systems as printed, each with the processors it ships for:
	 * 'Windows 11 (x64, ARM64), Linux (x64)'. One string, because a list of
	 * architectures beside it could not say which system each belongs to.
	 */
	operatingSystem: string;
	/** SPDX licence identifier, e.g. 'MIT'. */
	licence?: string;
	/** The interface languages, as printed, e.g. ['English', 'French']. */
	interfaceLanguages?: string[];
	/**
	 * schema.org `applicationCategory`, from the values Google recognises.
	 * Defaults to `DesktopApplication` (`DEFAULT_APPLICATION_CATEGORY`), which
	 * every application on file was until a server template joined them.
	 */
	category?: ApplicationCategory;
}

/** The `applicationCategory` values Google's software-app rich result recognises. */
export type ApplicationCategory =
	| 'BusinessApplication'
	| 'CommunicationApplication'
	| 'DesignApplication'
	| 'DesktopApplication'
	| 'DesktopEnhancementApplication'
	| 'DeveloperApplication'
	| 'EducationalApplication'
	| 'MultimediaApplication'
	| 'ReferenceApplication'
	| 'SecurityApplication'
	| 'UtilitiesApplication';

export const DEFAULT_APPLICATION_CATEGORY: ApplicationCategory = 'DesktopApplication';

/** A public address for the project: its live site, a source repository, a published dataset. */
export interface ProjectLink {
	url: string;
	/**
	 * Display text. Defaults to the URL minus scheme/www/trailing slash, which
	 * is what a CV should print. Set it where the bare URL reads badly (a repo
	 * listed among siblings, a long dataset path).
	 */
	label?: string;
	type?: ProjectLinkType;
}

export interface DigitalHumanitiesProject {
	id: string; // kebab-case identifier, used for URL and internal linking
	title: string;
	years: string; // e.g., "2023-", "2021", "2018-2023"
	shortDescription: string; // For card view, plain text
	description: string; // Main description for detail page, HTML content allowed
	imageUrl: string; // Main image for card and fallback hero
	heroImageUrl?: string; // Optional dedicated hero image for detail page

	/**
	 * Public addresses for the project — live site, source repositories,
	 * datasets. Printed as apparatus under the CV entry and the record rail, and
	 * carried into the structured data (`buildDhProjectJsonLd`). A project's
	 * card always points at its own page here.
	 */
	links?: ProjectLink[];

	/**
	 * Set on a standalone application; files the record under "Software &
	 * applications" and carries what a reader needs before installing it.
	 */
	application?: SoftwareApplication;

	award?: string;
	reviews?: Review[];
	publication?: ProjectPublication;
	skills?: string[];
	order?: number; // For sorting projects in a defined order
	featured?: boolean; // Flag to mark projects as featured/pinned

	embeddableContent?: EmbeddableContentItem[]; // Replaces iframes, for embedding content like timelines, visualizations, or images

	// SEO related, can be auto-generated or specified
	seoTitle?: string;
	seoDescription?: string;
	seoKeywords?: string[];
}

/**
 * The fields a `DigitalHumanitiesSummary` drops: the long HTML `description`
 * (72% of the dataset) and the embedded content, both printed only on the
 * project's own page.
 */
export type HeavyDhField = 'description' | 'embeddableContent';

/** A project as the /digital-humanities index and the CV read it. */
export type DigitalHumanitiesSummary = Omit<DigitalHumanitiesProject, HeavyDhField>;
