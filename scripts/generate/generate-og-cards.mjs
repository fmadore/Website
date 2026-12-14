/**
 * Generate 1200×630 Ink + Signal social cards (Open Graph / Twitter) as WebP
 * under `static/og/`, plus the manifest `src/lib/data/ogCards.generated.ts`.
 *
 * Cards are generated for:
 *   1. Section landing pages (Publications, Conference activity, CV, …)
 *   2. Every publication, communication, activity and digital-humanities
 *      record whose own image is missing or not a usable raster (e.g. an SVG
 *      programme logo).
 *
 * Placing generated cards in `static/og/` keeps them out of `static/images/`
 * so `generate-image-variants.mjs` does not build responsive `<img>` ladders
 * for metadata-only cards.
 *
 * Pass `--check` in CI to verify the manifest matches the current datasets,
 * every declared card exists at 1200×630, and no orphan files remain in
 * `static/og/`.
 */
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { publicationSummaries } from '../../src/lib/data/publications/summaries.generated.ts';
import { communicationSummaries } from '../../src/lib/data/communications/summaries.generated.ts';
import { activitySummaries } from '../../src/lib/data/activities/summaries.generated.ts';
import { dhProjectSummaries } from '../../src/lib/data/digital-humanities/summaries.generated.ts';
import { imageVariantManifest } from '../../src/lib/data/imageVariants.generated.ts';
import { VARIANT_WIDTHS } from '../../src/lib/utils/imageVariants.ts';
import { author, website } from '../../src/lib/data/siteConfig.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OG_DIR = join(root, 'static', 'og');
const MANIFEST_FILE = join(root, 'src', 'lib', 'data', 'ogCards.generated.ts');
const CHECK_ONLY = process.argv.includes('--check');

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

// Ink + Signal daylight tokens (mirrors src/styles/base/variables.css).
const PAPER = '#FAF7EF';
const INK = '#191509';
const INK_MUTED = '#5C5343';
const PINE = '#185C47';
const HAIRLINE = '#D6CEBC';

const RASTER_EXT = /\.(webp|png|jpe?g)$/i;

const PUBLICATION_LABELS = {
	article: 'Journal article',
	book: 'Book',
	chapter: 'Book chapter',
	'edited-volume': 'Edited volume',
	'special-issue': 'Special issue',
	'bulletin-article': 'Bulletin article',
	blogpost: 'Blog post',
	report: 'Report',
	encyclopedia: 'Encyclopaedia entry',
	'working-paper': 'Working paper',
	conference: 'Conference paper',
	dissertation: 'Dissertation',
	'masters-thesis': "Master's thesis",
	'book-review': 'Book review'
};

const COMMUNICATION_LABELS = {
	conference: 'Conference paper',
	workshop: 'Workshop',
	seminar: 'Seminar',
	lecture: 'Lecture',
	panel: 'Panel',
	event: 'Event',
	podcast: 'Podcast',
	poster: 'Poster'
};

const SECTION_CARDS = [
	{
		route: '/publications',
		file: 'pages/publications.webp',
		eyebrow: 'INDEX · BIBLIOGRAPHY',
		title: 'Publications',
		subtitle:
			'Books, journal articles, book chapters, edited volumes and reports on Islam in West Africa and digital humanities.'
	},
	{
		route: '/publications/visualisations',
		file: 'pages/publications-visualisations.webp',
		eyebrow: 'VISUALISATIONS · PUBLICATIONS',
		title: 'Publication Visualisations',
		subtitle:
			'The publication record counted by year, type, language, keyword, venue, collaborator and citation.'
	},
	{
		route: '/conference-activity',
		file: 'pages/conference-activity.webp',
		eyebrow: 'INDEX · TALKS & EVENTS',
		title: 'Conference Activity',
		subtitle: 'Conference papers, invited lectures, panels, workshops and seminars.'
	},
	{
		route: '/conference-activity/visualisations',
		file: 'pages/conference-activity-visualisations.webp',
		eyebrow: 'VISUALISATIONS · TALKS',
		title: 'Conference Activity Visualisations',
		subtitle:
			'Talks and events counted by year, type, country, project, co-presenter and host institution.'
	},
	{
		route: '/conference-activity/slides',
		file: 'pages/slides.webp',
		eyebrow: 'GALLERY · SLIDE DECKS',
		title: 'Slide Decks',
		subtitle: 'Published presentation decks from talks, lectures and workshops.'
	},
	{
		route: '/activities',
		file: 'pages/activities.webp',
		eyebrow: 'LOG · NEWS & UPDATES',
		title: 'Activities',
		subtitle: 'Research milestones, publications, fellowships, workshops and project updates.'
	},
	{
		route: '/research',
		file: 'pages/research.webp',
		eyebrow: 'PROGRAMME · RESEARCH',
		title: 'Research Projects',
		subtitle:
			'Islam in West Africa, religious activism on university campuses, and digital humanities.'
	},
	{
		route: '/digital-humanities',
		file: 'pages/digital-humanities.webp',
		eyebrow: 'INDEX · DIGITAL HUMANITIES & SOFTWARE',
		title: 'Digital Humanities & Software',
		subtitle:
			'Open digital archives, research visualisations, MCP servers and desktop applications.'
	},
	{
		route: '/teaching',
		file: 'pages/teaching.webp',
		eyebrow: 'RECORD · TEACHING',
		title: 'Teaching',
		subtitle: 'University courses, seminars and workshops.'
	},
	{
		route: '/cv',
		file: 'pages/cv.webp',
		eyebrow: 'RECORD · CURRICULUM VITAE',
		title: 'Curriculum Vitae',
		subtitle: 'Academic appointments, education, grants, publications, talks and service.'
	}
];

function stripImagesPrefix(img) {
	if (!img) return undefined;
	return img.replace(/^\/?images\//, '');
}

/**
 * Matches socialImage.ts: a raster WebP/PNG/JPEG is usable as is, and an AVIF
 * is usable when the variant ladder produces a WebP derivative for it.
 */
function hasUsableRaster(img) {
	if (!img) return false;
	if (/^https?:\/\//i.test(img)) return RASTER_EXT.test(new URL(img).pathname);
	const key = stripImagesPrefix(img);
	if (!key) return false;
	if (RASTER_EXT.test(key)) return true;
	if (/\.avif$/i.test(key)) {
		const entry = imageVariantManifest[key];
		if (!entry) return false;
		const [sourceWidth] = entry;
		return VARIANT_WIDTHS.some((w) => w < sourceWidth);
	}
	return false;
}

function escapeXml(value) {
	return String(value)
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

function wrapText(text, maxChars, maxLines) {
	const words = String(text).trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) return [];
	const lines = [];
	let current = '';

	for (const word of words) {
		const candidate = current ? `${current} ${word}` : word;
		if (candidate.length <= maxChars || !current) {
			current = candidate;
		} else {
			lines.push(current);
			current = word;
			if (lines.length === maxLines - 1) break;
		}
	}

	const consumed = lines.join(' ').split(/\s+/).filter(Boolean).length;
	const remaining = words.slice(consumed).join(' ');
	if (remaining) {
		if (remaining.length <= maxChars) {
			lines.push(remaining);
		} else {
			const cut = remaining.slice(0, Math.max(1, maxChars - 1)).replace(/\s+\S*$/, '');
			lines.push(`${cut || remaining.slice(0, maxChars - 1)}…`);
		}
	}

	return lines.slice(0, maxLines);
}

export function buildCardSvg({ eyebrow, title, subtitle }) {
	const titleLength = title.length;
	const titleFontSize = titleLength > 105 ? 42 : titleLength > 70 ? 48 : 56;
	const titleLineHeight = Math.round(titleFontSize * 1.18);
	const maxCharsPerLine = titleFontSize === 56 ? 32 : titleFontSize === 48 ? 38 : 44;
	const titleLines = wrapText(title, maxCharsPerLine, 4);
	const subtitleLines = subtitle ? wrapText(subtitle, 66, 2) : [];

	const titleStartY = 178;
	const subtitleStartY = titleStartY + titleLines.length * titleLineHeight + 28;
	const host = new URL(website.url).host.replace(/^www\./, '');

	const titleSpans = titleLines
		.map(
			(line, i) =>
				`<text x="72" y="${titleStartY + i * titleLineHeight}" fill="${INK}" font-family="'Archivo', 'Liberation Sans', 'Helvetica Neue', Arial, sans-serif" font-size="${titleFontSize}" font-weight="700">${escapeXml(line)}</text>`
		)
		.join('\n\t');

	const subtitleSpans = subtitleLines
		.map(
			(line, i) =>
				`<text x="72" y="${subtitleStartY + i * 34}" fill="${INK_MUTED}" font-family="'Newsreader', Georgia, 'Times New Roman', serif" font-size="25" font-weight="400">${escapeXml(line)}</text>`
		)
		.join('\n\t');

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
	<rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="${PAPER}" />
	<rect x="0" y="0" width="${OG_WIDTH}" height="10" fill="${INK}" />
	<rect x="72" y="54" width="${OG_WIDTH - 144}" height="3" fill="${INK}" />
	<text x="72" y="102" fill="${PINE}" font-family="'Spline Sans Mono', 'Liberation Mono', Consolas, monospace" font-size="20" font-weight="600" letter-spacing="2.4">${escapeXml(eyebrow.toUpperCase())}</text>
	${titleSpans}
	${subtitleSpans}
	<rect x="72" y="534" width="${OG_WIDTH - 144}" height="1" fill="${HAIRLINE}" />
	<text x="72" y="578" fill="${INK}" font-family="'Archivo', 'Liberation Sans', 'Helvetica Neue', Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="1.2">${escapeXml(author.name.toUpperCase())}</text>
	<text x="${OG_WIDTH - 72}" y="578" text-anchor="end" fill="${INK_MUTED}" font-family="'Spline Sans Mono', 'Liberation Mono', Consolas, monospace" font-size="19">${escapeXml(host)}</text>
</svg>`;
}

function collectCards() {
	const cards = [...SECTION_CARDS];

	for (const pub of publicationSummaries) {
		if (hasUsableRaster(pub.image)) continue;
		const typeLabel = PUBLICATION_LABELS[pub.type] ?? pub.type;
		const venue = pub.journal ?? pub.book ?? pub.publisher ?? '';
		cards.push({
			route: `/publications/${pub.id}`,
			file: `publications/${pub.id}.webp`,
			eyebrow: `${typeLabel} · ${pub.year}`,
			title: pub.title,
			subtitle: venue
		});
	}

	for (const comm of communicationSummaries) {
		if (hasUsableRaster(comm.image)) continue;
		const typeLabel = COMMUNICATION_LABELS[comm.type] ?? comm.type;
		const venue = [comm.conference, comm.location].filter(Boolean).join(' · ');
		cards.push({
			route: `/communications/${comm.id}`,
			file: `communications/${comm.id}.webp`,
			eyebrow: `${typeLabel} · ${comm.year}`,
			title: comm.title,
			subtitle: venue
		});
	}

	for (const act of activitySummaries) {
		if (hasUsableRaster(act.heroImage?.src)) continue;
		const typeLabel = act.type ? act.type : 'Activity';
		cards.push({
			route: `/activities/${act.id}`,
			file: `activities/${act.id}.webp`,
			eyebrow: `${typeLabel} · ${act.year}`,
			title: act.title,
			subtitle: act.description ?? ''
		});
	}

	for (const proj of dhProjectSummaries) {
		if (hasUsableRaster(proj.heroImageUrl ?? proj.imageUrl)) continue;
		cards.push({
			route: `/digital-humanities/${proj.id}`,
			file: `digital-humanities/${proj.id}.webp`,
			eyebrow: proj.years ? `Digital Humanities · ${proj.years}` : 'Digital Humanities',
			title: proj.title,
			subtitle: proj.shortDescription ?? ''
		});
	}

	return cards.sort((a, b) => a.route.localeCompare(b.route));
}

function renderManifest(cards) {
	const entries = cards
		.map((c, i) => {
			const comma = i < cards.length - 1 ? ',' : '';
			const single = `\t'${c.route}': '/og/${c.file}'${comma}`;
			const visualLength = single.replaceAll('\t', '  ').length;
			return visualLength > 100 ? `\t'${c.route}':\n\t\t'/og/${c.file}'${comma}` : single;
		})
		.join('\n');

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

async function* walk(dir) {
	let entries;
	try {
		entries = await readdir(dir, { withFileTypes: true });
	} catch {
		return;
	}
	for (const entry of entries) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) yield* walk(full);
		else yield full;
	}
}

async function fileExists(path) {
	try {
		await stat(path);
		return true;
	} catch {
		return false;
	}
}

async function main() {
	const cards = collectCards();
	const manifestContent = renderManifest(cards);
	const expectedFiles = new Set(cards.map((c) => join(OG_DIR, ...c.file.split('/'))));

	if (CHECK_ONLY) {
		const problems = [];
		let currentManifest = '';
		try {
			currentManifest = await readFile(MANIFEST_FILE, 'utf8');
		} catch {
			problems.push('src/lib/data/ogCards.generated.ts is missing');
		}
		if (currentManifest && currentManifest.replaceAll('\r\n', '\n') !== manifestContent) {
			problems.push('src/lib/data/ogCards.generated.ts is out of date');
		}

		for (const card of cards) {
			const outFile = join(OG_DIR, ...card.file.split('/'));
			if (!(await fileExists(outFile))) {
				problems.push(`missing static/og/${card.file}`);
				continue;
			}
			const meta = await sharp(outFile).metadata();
			if (meta.width !== OG_WIDTH || meta.height !== OG_HEIGHT) {
				problems.push(
					`static/og/${card.file} is ${meta.width}x${meta.height} (expected ${OG_WIDTH}x${OG_HEIGHT})`
				);
			}
		}

		for await (const file of walk(OG_DIR)) {
			if (!expectedFiles.has(file)) {
				problems.push(`orphan file static/og/${relative(OG_DIR, file).split(sep).join('/')}`);
			}
		}

		if (problems.length > 0) {
			console.error(
				`[og-cards] FAIL — ${problems.length} problem(s):\n  - ${problems.slice(0, 15).join('\n  - ')}\nRun \`npm run gen:og-cards\` to regenerate.`
			);
			process.exit(1);
		}
		console.log(`[og-cards] OK — ${cards.length} social cards verified (${OG_WIDTH}x${OG_HEIGHT})`);
		return;
	}

	await mkdir(OG_DIR, { recursive: true });
	for (const card of cards) {
		const outFile = join(OG_DIR, ...card.file.split('/'));
		await mkdir(dirname(outFile), { recursive: true });
		const svg = buildCardSvg(card);
		await sharp(Buffer.from(svg)).webp({ quality: 85 }).toFile(outFile);
	}

	// Remove any orphaned cards from previous runs.
	let removed = 0;
	for await (const file of walk(OG_DIR)) {
		if (!expectedFiles.has(file)) {
			await rm(file, { force: true });
			removed++;
		}
	}

	await writeFile(MANIFEST_FILE, manifestContent, 'utf8');
	console.log(
		`[og-cards] Generated ${cards.length} social cards in static/og/ (${OG_WIDTH}x${OG_HEIGHT})${removed ? `, removed ${removed} stale` : ''}`
	);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	main().catch((err) => {
		console.error('[og-cards] Failed:', err);
		process.exit(1);
	});
}
