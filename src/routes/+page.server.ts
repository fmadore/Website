import type { PageServerLoad } from './$types';
import { createFullPersonSchema } from '#lib/server/personSchema.ts';
import { activitiesByDate } from '#lib/data/activities/index.ts';
import { allPublicationSummaries } from '#lib/data/publications/summaries.ts';
import { allCommunicationSummaries } from '#lib/data/communications/summaries.ts';
import { allDhProjectSummaries } from '#lib/data/digital-humanities/summaries.ts';
import { summariseActivityLog } from '#lib/utils/activityLog.ts';
import {
	featuredWriting,
	homeBooks,
	latestWriting,
	outputRecord,
	upcomingTalks
} from '#lib/utils/homeDigest.ts';
import { featuredPublicationIds } from '#lib/data/homeFeatured.ts';
import { projectLinkText, projectStoreLinks, storeLinkIcon } from '#lib/utils/projectLinks.ts';

interface DhCopy {
	blurb: string;
	stats?: [string, string][];
	/** Authentic archival/collection plate override (must exist in static/images). */
	plateImageUrl?: string;
	/** Concise descriptive alt for the plate (non-redundant with the card title). */
	plateAlt?: string;
	/** Focal point for object-fit: cover framing. */
	platePosition?: string;
}

/**
 * What the home page says about each collection and app; the title, image and
 * store links come from the record itself. The id lists below are typed
 * against these keys, so a card cannot exist without its copy, and `dhCards`
 * fails the build if a listed id names no record.
 */
const DH_COPY = {
	iwac: {
		blurb:
			'Newspapers, Islamic publications, documents and audiovisual records, processed with OCR, transcription and entity recognition.',
		stats: [
			['20,944', 'Items'],
			['6', 'Countries']
		],
		plateImageUrl: '/images/research/IWAC.webp',
		plateAlt:
			'Collage of West African press clippings, Islamic magazine covers and mosques from the Islam West Africa Collection, including the headline ‘L’Union islamique appelle les acteurs politiques au dialogue’.',
		platePosition: '50% 45%'
	},
	amira: {
		blurb:
			'The collections of research centres in Burkina Faso, Kenya, Nigeria and South Africa, searchable in one place.',
		stats: [
			['3,800', 'Items'],
			['90+', 'Projects']
		],
		plateAlt:
			'Africa Multiple Interactive Research Atlas (AMIRA) interface listing 3,793 research items, 92 projects, 2,086 people and 686 organisations.',
		platePosition: 'center top'
	},
	kalamu: {
		blurb:
			'Read scans and handwriting, transcribe interviews and analyse texts with AI, then check every result against its source.',
		plateAlt:
			'Editorial illustration of a newspaper, handwritten manuscript, cassette recorder and laptop feeding into a highlighted transcript.',
		platePosition: 'left center'
	},
	'live-translation': {
		blurb: 'Live captions and translations over meetings, video calls and slides.',
		plateAlt:
			'Live Translation and Subtitles interface showing German-to-English captions over slides.',
		platePosition: 'center'
	}
} satisfies Record<string, DhCopy>;

type DhCardId = keyof typeof DH_COPY;

/** The collections and the apps the home page shows, in the order it shows them. */
const COLLECTIONS: DhCardId[] = ['iwac', 'amira'];
const APPS: DhCardId[] = ['kalamu', 'live-translation'];

function dhCards(ids: DhCardId[]) {
	return ids.map((id) => {
		const project = allDhProjectSummaries.find((p) => p.id === id);
		if (!project) throw new Error(`Home page: no digital-humanities record "${id}"`);
		const stores = projectStoreLinks(project).map((link) => ({
			label: projectLinkText(link),
			url: link.url,
			icon: storeLinkIcon(link)
		}));
		const copy: DhCopy = DH_COPY[id];
		return {
			id,
			title: project.title,
			imageUrl: copy.plateImageUrl ?? project.imageUrl,
			imageAlt: copy.plateAlt ?? '',
			imagePosition: copy.platePosition ?? 'top left',
			// Where to install the app.
			stores,
			blurb: copy.blurb,
			stats: copy.stats
		};
	});
}

/**
 * Home page load: the full Person schema for the ProfilePage structured data,
 * and the home page's digest of the datasets — a few rows each, never the
 * datasets themselves. "Upcoming" is fixed at build time; the page re-checks
 * the date in the browser so a talk that has passed since is not announced.
 */
export const load: PageServerLoad = () => {
	const today = new Date().toISOString().slice(0, 10);
	return {
		personSchema: createFullPersonSchema(),
		activityLog: summariseActivityLog(activitiesByDate, 4),
		books: homeBooks(allPublicationSummaries),
		writing:
			featuredPublicationIds.length > 0
				? featuredWriting(allPublicationSummaries, featuredPublicationIds)
				: latestWriting(allPublicationSummaries, 5),
		upcoming: upcomingTalks(allCommunicationSummaries, today, 3),
		record: outputRecord(allPublicationSummaries, allCommunicationSummaries),
		collections: dhCards(COLLECTIONS),
		apps: dhCards(APPS)
	};
};
