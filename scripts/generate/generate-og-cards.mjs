/**
 * Generate the 1200×630 social cards (Open Graph, Twitter) under `static/og/`,
 * and the manifest `src/lib/data/ogCards.generated.ts` that maps a page to its
 * card.
 *
 * Cards are drawn for the section pages listed below, and for every
 * publication, talk, activity and digital-humanities record whose own image no
 * platform could render (`hasOwnSocialImage`: missing, an SVG programme logo, a
 * tiny AVIF). The drawing itself is `scripts/lib/og-card.mjs`.
 *
 * They live in `static/og/`, not `static/images/`, so that
 * `generate-image-variants.mjs` builds no responsive ladder for an image no page
 * displays.
 *
 * `og-cards.lock.json` records, for each card, a hash of the SVG it was drawn
 * from and of the WebP it became. The SVG is text drawn as outlines, so it holds
 * everything the card says and how it says it (title, label, colour, face) and
 * comes out the same on every machine; the encoder's bytes do not, and are only
 * ever compared with the file that was committed. A run redraws the cards whose
 * hashes no longer match and leaves the rest alone, which is why `prebuild` can
 * run it. The hashes stay out of the manifest because every page downloads that.
 *
 * `--check` writes nothing and fails on a card that is missing, no longer what
 * its page would get, or not the file its hash was taken from.
 */
import { createHash } from 'node:crypto';
import { globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { activitySummaries } from '../../src/lib/data/activities/summaries.generated.ts';
import { communicationSummaries } from '../../src/lib/data/communications/summaries.generated.ts';
import { dhProjectSummaries } from '../../src/lib/data/digital-humanities/summaries.generated.ts';
import { publicationSummaries } from '../../src/lib/data/publications/summaries.generated.ts';
import { author, website } from '../../src/lib/data/siteConfig.ts';
import { projectGroup } from '../../src/lib/utils/projectGroups.ts';
import { getPublicationTypeBadge } from '../../src/lib/utils/publicationTypeLabels.ts';
import { hasOwnSocialImage } from '../../src/lib/utils/socialImage.ts';
import {
	ACTIVITY_TYPE_BADGE_LABELS,
	getCommunicationTypeBadge
} from '../../src/lib/utils/typeUtils.ts';
import { CHECK_MODE, emitGenerated } from '../lib/generated-file.mjs';
import { buildCardSvg, OG_HEIGHT, OG_WIDTH } from '../lib/og-card.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const OG_DIR = join(root, 'static', 'og');
const MANIFEST_FILE = join(root, 'src/lib/data/ogCards.generated.ts');
const LOCK_FILE = fileURLToPath(new URL('./og-cards.lock.json', import.meta.url));
const TAG = 'gen:og-cards';
const COMMAND = `npm run ${TAG}`;

/** How many records each year holds, for the bars of an index card. */
const yearsOf = (records) => {
	const counts = {};
	for (const { year } of records) counts[year] = (counts[year] ?? 0) + 1;
	return counts;
};
const publicationYears = yearsOf(publicationSummaries);
const talkYears = yearsOf(communicationSummaries);
const activityYears = yearsOf(activitySummaries);

/** The section pages, under the titles they print. */
const SECTION_CARDS = [
	{
		route: '/publications',
		file: 'pages/publications.webp',
		eyebrow: 'Bibliography',
		title: 'Publications',
		subtitle:
			'Books, journal articles, book chapters and reports on Islam in West Africa and digital humanities.',
		years: publicationYears
	},
	{
		route: '/publications/visualisations',
		file: 'pages/publications-visualisations.webp',
		eyebrow: 'Visualisations',
		title: 'Publication Visualisations',
		subtitle: 'Counted by year, type, language, keyword, venue, collaborator and citation.',
		years: publicationYears
	},
	{
		route: '/conference-activity',
		file: 'pages/conference-activity.webp',
		eyebrow: 'Index',
		title: 'Talks & Events',
		subtitle: 'Conference papers, invited lectures, panels, workshops and seminars.',
		years: talkYears
	},
	{
		route: '/conference-activity/visualisations',
		file: 'pages/conference-activity-visualisations.webp',
		eyebrow: 'Visualisations',
		title: 'Talks & Events Visualisations',
		subtitle: 'Counted by year, type, country, project, co-presenter and host institution.',
		years: talkYears
	},
	{
		route: '/conference-activity/slides',
		file: 'pages/slides.webp',
		eyebrow: 'Gallery',
		title: 'Slides',
		subtitle: 'Published presentation decks from talks, lectures and workshops.'
	},
	{
		route: '/activities',
		file: 'pages/activities.webp',
		eyebrow: 'Log',
		title: 'Activities',
		subtitle: 'Research milestones, publications, fellowships, workshops and project updates.',
		years: activityYears
	},
	{
		route: '/research',
		file: 'pages/research.webp',
		eyebrow: 'Programme',
		title: 'Research',
		subtitle:
			'Islam in West Africa, religious activism on university campuses, and digital humanities.'
	},
	{
		route: '/digital-humanities',
		file: 'pages/digital-humanities.webp',
		eyebrow: 'Index',
		title: 'Digital Humanities & Software',
		subtitle:
			'Open digital archives, research visualisations, MCP servers and desktop applications.'
	},
	{
		route: '/teaching',
		file: 'pages/teaching.webp',
		eyebrow: 'Record',
		title: 'Teaching',
		subtitle: 'University courses, seminars and workshops.'
	},
	{
		route: '/cv',
		file: 'pages/cv.webp',
		eyebrow: 'Record',
		title: 'Curriculum Vitae',
		subtitle: 'Academic appointments, education, grants, publications, talks and service.'
	}
];

/** `2013–2027`, or the one year there is. */
const range = (years) => {
	const all = Object.keys(years).map(Number);
	const [first, last] = [Math.min(...all), Math.max(...all)];
	return first === last ? String(first) : `${first}–${last}`;
};

/** One card for each record of `records` that has no usable image of its own. */
const recordCards = (section, records, imageOf, describe) =>
	records
		.filter((record) => !hasOwnSocialImage(imageOf(record)))
		.map((record) => ({
			route: `/${section}/${record.id}`,
			file: `${section}/${record.id}.webp`,
			title: record.title,
			...describe(record)
		}));

function collectCards() {
	return [
		...SECTION_CARDS.map((card) => ({ ...card, date: card.years && range(card.years) })),
		...recordCards(
			'publications',
			publicationSummaries,
			(pub) => pub.image,
			(pub) => ({
				eyebrow: getPublicationTypeBadge(pub.type),
				date: String(pub.year),
				subtitle: pub.journal ?? pub.book ?? pub.publisher
			})
		),
		...recordCards(
			'communications',
			communicationSummaries,
			(talk) => talk.image,
			(talk) => ({
				eyebrow: getCommunicationTypeBadge(talk.type),
				date: String(talk.year),
				subtitle: [talk.conference, talk.location].filter(Boolean).join(' · ')
			})
		),
		...recordCards(
			'activities',
			activitySummaries,
			(activity) => activity.heroImage?.src,
			(activity) => ({
				eyebrow: ACTIVITY_TYPE_BADGE_LABELS[activity.type] ?? 'Activity',
				date: String(activity.year),
				subtitle: activity.description
			})
		),
		...recordCards(
			'digital-humanities',
			dhProjectSummaries,
			(project) => project.heroImageUrl ?? project.imageUrl,
			(project) => ({
				eyebrow: projectGroup(project) === 'software' ? 'Software' : 'Digital humanities',
				date: project.years,
				subtitle: project.shortDescription
			})
		)
	].sort((a, b) => (a.route < b.route ? -1 : 1));
}

function renderManifest(cards) {
	const entries = cards
		.map(({ route, file }) => {
			const line = `\t'${route}': '/og/${file}'`;
			// Prettier's break, at a tab width of two and a trailing comma.
			return line.length + 2 > 100 ? `\t'${route}':\n\t\t'/og/${file}'` : line;
		})
		.join(',\n');

	return `/**
 * Generated by scripts/generate/generate-og-cards.mjs. Do not edit manually.
 */

export const OG_CARD_WIDTH = ${OG_WIDTH};
export const OG_CARD_HEIGHT = ${OG_HEIGHT};

export const ogCardManifest: Readonly<Record<string, string>> = {
${entries}
};
`;
}

const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 16);

/** A file's contents, or null when it is not there. */
function readIfPresent(file) {
	try {
		return readFileSync(file);
	} catch (error) {
		if (error.code !== 'ENOENT') throw error;
		return null;
	}
}

const host = new URL(website.url).host.replace(/^www\./, '');
const cards = collectCards().map((card) => ({
	...card,
	path: join(OG_DIR, card.file),
	svg: buildCardSvg({ ...card, author: author.name, host })
}));
const lock = JSON.parse(readIfPresent(LOCK_FILE) ?? '{}');

const stale = cards.filter(({ file, path, svg }) => {
	const image = readIfPresent(path);
	return !image || lock[file]?.svg !== hash(svg) || lock[file]?.webp !== hash(image);
});
const expected = new Set(cards.map(({ file }) => file));
const orphans = globSync('**/*.*', { cwd: OG_DIR })
	.map((file) => file.replaceAll('\\', '/'))
	.filter((file) => !expected.has(file));

if (CHECK_MODE) {
	for (const { file } of stale) {
		console.error(
			`[${TAG}] ERROR: static/og/${file} is stale (or missing). Run \`${COMMAND}\` and commit the result.`
		);
	}
	for (const file of orphans) {
		console.error(`[${TAG}] ERROR: static/og/${file} belongs to no page. Run \`${COMMAND}\`.`);
	}
} else {
	for (const { file, path, svg } of stale) {
		const image = await sharp(Buffer.from(svg)).webp({ quality: 88, effort: 6 }).toBuffer();
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, image);
		lock[file] = { svg: hash(svg), webp: hash(image) };
	}
	for (const file of orphans) rmSync(join(OG_DIR, file));
}

const entries = cards.map(({ file }) => [file, lock[file]]);
const current = emitGenerated(
	[
		[MANIFEST_FILE, renderManifest(cards)],
		[LOCK_FILE, `${JSON.stringify(Object.fromEntries(entries), null, '\t')}\n`]
	],
	{ tag: TAG, command: COMMAND }
);
if (CHECK_MODE && (!current || stale.length || orphans.length)) process.exit(1);

console.log(
	CHECK_MODE
		? `[${TAG}] --check OK: ${cards.length} social cards are up to date.`
		: `[${TAG}] ${stale.length} drawn, ${cards.length - stale.length} unchanged, ${orphans.length} removed.`
);
