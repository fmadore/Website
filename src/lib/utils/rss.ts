import type { Activity } from '#lib/types/activity.ts';
import type { Publication } from '#lib/types/publication.ts';
import { getContributorNames } from '#lib/utils/contributor.ts';
import { LICENSING } from '#lib/data/licensing.ts';
import { author, website } from '#lib/data/siteConfig.ts';
import { getRssDescription, getEmailWithName } from '#lib/utils/siteHelpers.ts';
import { stripHtml } from '#lib/utils/textUtils.ts';
import { BUILT_AT } from '#lib/utils/buildDate.ts';

// ============================================================================
// RSS FEED CONFIGURATION
// ============================================================================

export interface RSSFeedConfig {
	title: string;
	description: string;
	siteUrl: string;
	feedUrl: string;
	language?: string;
	copyright?: string;
	managingEditor?: string;
	webMaster?: string;
	lastBuildDate?: Date;
	ttl?: number; // Time to live in minutes
	imageUrl?: string;
	imageTitle?: string;
	imageLink?: string;
}

export interface RSSItem {
	title: string;
	link: string;
	description: string;
	pubDate: Date;
	guid: string;
	/**
	 * Names of the people who made the item, one `<dc:creator>` each. Not
	 * `<author>`: RSS 2.0 reserves that for an email address, and validators
	 * flag a bare name in it.
	 */
	creators?: string[];
	categories?: string[];
	content?: string; // For content:encoded extension
}

// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

export const DEFAULT_RSS_CONFIG: RSSFeedConfig = {
	title: `${author.name} - Activities`,
	description: getRssDescription(),
	siteUrl: website.url,
	feedUrl: `${website.url}${website.rssPath}`,
	language: 'en-us',
	copyright:
		`© ${BUILT_AT.getUTCFullYear()} ${author.name}. Text ${LICENSING.text.name}; ` +
		`metadata ${LICENSING.metadata.name}. Abstracts of published works: ` +
		`${LICENSING.thirdParty.name.toLowerCase()}.`,
	managingEditor: getEmailWithName(),
	webMaster: getEmailWithName(),
	ttl: 60, // Cache for 1 hour
	imageUrl: `${website.url}/images/Profile-picture.webp`,
	imageTitle: author.name,
	imageLink: website.url
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Escapes special XML characters in a string
 */
function escapeXml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

/**
 * Wraps content in CDATA section for RSS content:encoded. A `]]>` inside the
 * content would end the section early, so it is split between two of them.
 */
function wrapCDATA(content: string): string {
	return `<![CDATA[${content.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
}

/**
 * Formats a Date object to RFC 822 format required by RSS 2.0
 * Example: "Mon, 06 Sep 2021 00:00:00 GMT"
 */
function formatRFC822Date(date: Date): string {
	return date.toUTCString();
}

/**
 * The date an item is announced with: its own, or the build date when its own
 * is still ahead. A forthcoming work is dated to its expected publication
 * (`2027`), and a future `pubDate` pins it above everything already out in
 * most feed readers, for months. Order is unaffected: items are sorted by
 * their own dates before this is applied.
 */
export function feedDate(date: Date, builtAt: Date = BUILT_AT): Date {
	return date.getTime() > builtAt.getTime() ? builtAt : date;
}

/**
 * Truncates text to a specified length, preserving word boundaries
 */
function truncateText(text: string, maxLength: number = 300): string {
	if (text.length <= maxLength) return text;
	const truncated = text.substring(0, maxLength);
	const lastSpace = truncated.lastIndexOf(' ');
	return lastSpace > 0 ? truncated.substring(0, lastSpace) + '…' : truncated + '…';
}

// ============================================================================
// ACTIVITY TO RSS ITEM CONVERSION
// ============================================================================

/**
 * Makes the site-relative `href` and `src` of an HTML body absolute. The site
 * writes its internal links from the root, and a feed reader has no page to
 * resolve them against. Protocol-relative addresses are left alone.
 */
function absolutiseLinks(html: string, siteUrl: string): string {
	return html.replace(/\b(href|src)=(["'])\/(?!\/)/g, `$1=$2${siteUrl}/`);
}

/**
 * Converts an Activity to an RSS item
 */
export function activityToRSSItem(activity: Activity, siteUrl: string): RSSItem {
	// Parse the date from ISO format or display date
	const pubDate = activity.dateISO ? new Date(activity.dateISO) : new Date(activity.date);

	// Generate description from activity description or content
	let description = activity.description;
	if (!description && activity.content) {
		description = truncateText(stripHtml(activity.content), 300);
	}

	// Build the item
	return {
		title: activity.title,
		link: `${siteUrl}/activities/${activity.id}`,
		description: description || 'No description available',
		pubDate,
		guid: `${siteUrl}/activities/${activity.id}`,
		creators: [author.name],
		categories: activity.tags || [],
		content: activity.content && absolutiseLinks(activity.content, siteUrl)
	};
}

// ============================================================================
// PUBLICATION TO RSS ITEM CONVERSION
// ============================================================================

/**
 * Converts a Publication to an RSS item.
 */
export function publicationToRSSItem(publication: Publication, siteUrl: string): RSSItem {
	const pubDate = publication.dateISO ? new Date(publication.dateISO) : new Date(publication.date);

	// Prefer the abstract; fall back to a citation-ish line so every item has
	// a description.
	const venue = publication.journal || publication.publisher || '';
	const description = publication.abstract
		? truncateText(stripHtml(publication.abstract), 300)
		: [publication.type, venue, publication.year].filter(Boolean).join(' — ');

	return {
		title: publication.title,
		link: `${siteUrl}/publications/${publication.id}`,
		description,
		pubDate,
		guid: `${siteUrl}/publications/${publication.id}`,
		creators: Array.isArray(publication.authors)
			? getContributorNames(publication.authors)
			: [author.name],
		categories: publication.tags || []
	};
}

// ============================================================================
// RSS FEED GENERATION
// ============================================================================

/**
 * Generates an RSS 2.0 compliant XML feed
 */
export function generateRSSFeed(
	items: RSSItem[],
	config: RSSFeedConfig = DEFAULT_RSS_CONFIG
): string {
	const lastBuildDate = config.lastBuildDate || BUILT_AT;

	// Build the channel element
	let channel = `
    <title>${escapeXml(config.title)}</title>
    <link>${escapeXml(config.siteUrl)}</link>
    <description>${escapeXml(config.description)}</description>
    <language>${config.language || 'en-us'}</language>
    <lastBuildDate>${formatRFC822Date(lastBuildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(config.feedUrl)}" rel="self" type="application/rss+xml"/>`;

	// Optional channel elements
	if (config.copyright) {
		channel += `\n    <copyright>${escapeXml(config.copyright)}</copyright>`;
	}
	if (config.managingEditor) {
		channel += `\n    <managingEditor>${escapeXml(config.managingEditor)}</managingEditor>`;
	}
	if (config.webMaster) {
		channel += `\n    <webMaster>${escapeXml(config.webMaster)}</webMaster>`;
	}
	if (config.ttl) {
		channel += `\n    <ttl>${config.ttl}</ttl>`;
	}

	// Channel image
	if (config.imageUrl) {
		channel += `
    <image>
      <url>${escapeXml(config.imageUrl)}</url>
      <title>${escapeXml(config.imageTitle || config.title)}</title>
      <link>${escapeXml(config.imageLink || config.siteUrl)}</link>
    </image>`;
	}

	// Build items
	const itemsXml = items
		.map((item) => {
			let itemXml = `
    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <description>${escapeXml(item.description)}</description>
      <pubDate>${formatRFC822Date(feedDate(item.pubDate, lastBuildDate))}</pubDate>
      <guid isPermaLink="true">${escapeXml(item.guid)}</guid>`;

			for (const creator of item.creators ?? []) {
				itemXml += `\n      <dc:creator>${escapeXml(creator)}</dc:creator>`;
			}

			// Add categories
			if (item.categories && item.categories.length > 0) {
				item.categories.forEach((category) => {
					itemXml += `\n      <category>${escapeXml(category)}</category>`;
				});
			}

			// Add full content using content:encoded extension
			if (item.content) {
				itemXml += `\n      <content:encoded>${wrapCDATA(item.content)}</content:encoded>`;
			}

			itemXml += '\n    </item>';
			return itemXml;
		})
		.join('');

	// Assemble the full RSS feed
	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" 
  xmlns:atom="http://www.w3.org/2005/Atom"
  xmlns:content="http://purl.org/rss/1.0/modules/content/"
  xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>${channel}${itemsXml}
  </channel>
</rss>`;
}

/**
 * Generates an RSS feed from an array of publications
 */
export function generatePublicationsRSSFeed(
	publications: Publication[],
	config: Partial<RSSFeedConfig> = {}
): string {
	const fullConfig: RSSFeedConfig = {
		...DEFAULT_RSS_CONFIG,
		title: `${author.name} - Publications`,
		feedUrl: `${website.url}/publications/rss.xml`,
		...config
	};

	const items = publications.map((pub) => publicationToRSSItem(pub, fullConfig.siteUrl));
	items.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

	// No cap: the feed carries every publication. The corpus grows by a few
	// works a year and each item is a short excerpt, so the whole list stays
	// small, and a cap of 50 once dropped the oldest record silently when the
	// 51st was added.
	return generateRSSFeed(items, fullConfig);
}

/**
 * Generates an RSS feed from an array of activities
 */
export function generateActivitiesRSSFeed(
	activities: Activity[],
	config: Partial<RSSFeedConfig> = {}
): string {
	const fullConfig = { ...DEFAULT_RSS_CONFIG, ...config };

	// Convert activities to RSS items
	const items = activities.map((activity) => activityToRSSItem(activity, fullConfig.siteUrl));

	// Sort by date (most recent first)
	items.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

	// Limit to most recent 50 items for performance
	const limitedItems = items.slice(0, 50);

	return generateRSSFeed(limitedItems, fullConfig);
}
