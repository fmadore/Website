/**
 * The Ink + Signal social card: one 1200×630 SVG per page, set in the site's
 * own faces (`outline-text.mjs`), so it renders the same on every machine.
 *
 * The page in miniature: the masthead rule, a mono dateline, the title as large
 * as it can be set in the space, its standfirst at the foot, and the site's ink
 * endpaper with the author's name. An index card carries its year-bars, the one
 * ornament the system allows.
 */
import { fileURLToPath } from 'node:url';
import { balance, loadFace, measure, outline, wrap } from './outline-text.mjs';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** Bound to src/styles/base/variables.css by designTokenParity.test.ts. */
export const OG_COLORS = {
	paper: '#faf7ef',
	ink: '#191509',
	inkMuted: '#5c5442',
	pine: '#1e6a56',
	hairline: '#dcd4be'
};

const FONTS = fileURLToPath(new URL('../../static/fonts/web/', import.meta.url));

/** The roles, at the settings DESIGN.md gives them. */
const FACES = {
	title: loadFace(FONTS, 'archivo-normal', { wght: 830, wdth: 116 }),
	nameplate: loadFace(FONTS, 'archivo-normal', { wght: 850, wdth: 123 }),
	standfirst: loadFace(FONTS, 'newsreader-italic', { wght: 420, opsz: 36 }),
	data: loadFace(FONTS, 'spline-sans-mono-normal', { wght: 600 })
};

const LEFT = 64;
const RIGHT = OG_WIDTH - LEFT;
const MEASURE = RIGHT - LEFT;

const RULE = { y: 48, height: 14 };
const DATELINE_Y = 108;
const TITLE_TOP = 146;
const ENDPAPER_TOP = 548;
/** The last baseline above the endpaper. */
const FOOT = ENDPAPER_TOP - 38;

const TITLE_SIZES = [190, 170, 152, 140, 128, 116, 104, 94, 86, 78, 71, 64, 58, 53, 48];
const TITLE_LEADING = 1.04;
const TITLE_TRACKING = -0.015;
const CAP_HEIGHT = 0.7;
/** Past this many lines a title reads as a paragraph: step down before adding one. */
const TITLE_LINES = 4;

const STANDFIRST = { size: 33, leading: 42, maxLines: 2 };
const BARS = { height: 112, gap: 8, labelSize: 21 };

const rect = (x, y, width, height, fill) =>
	`<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const text = (face, string, fill, options) =>
	`<path fill="${fill}" d="${outline(face, string, options)}"/>`;

/** The largest size at which the title fits its space, and its lines at that size. */
function fitTitle(title, height) {
	const options = { width: MEASURE, tracking: TITLE_TRACKING };
	for (const size of TITLE_SIZES) {
		// Balancing keeps the line count, so only the size that fits is balanced.
		const count = wrap(FACES.title, title, { ...options, size })?.length;
		if (!count || count > TITLE_LINES) continue;
		if (((count - 1) * TITLE_LEADING + CAP_HEIGHT) * size > height) continue;
		return { size, lines: balance(FACES.title, title, { ...options, size }) };
	}
	const size = TITLE_SIZES.at(-1);
	const maxLines = Math.floor((height / size - CAP_HEIGHT) / TITLE_LEADING) + 1;
	const lines = wrap(FACES.title, title, { ...options, size, maxLines });
	if (!lines) throw new Error(`“${title}” has a word too long for a card`);
	return { size, lines };
}

/** Year-bars standing on a hairline, the latest year in pine, as on the index pages. */
function yearBars(counts, baseline) {
	const years = Object.keys(counts).map(Number);
	const [first, last] = [Math.min(...years), Math.max(...years)];
	const span = Array.from({ length: last - first + 1 }, (_, i) => first + i);
	const width = (MEASURE + BARS.gap) / span.length - BARS.gap;
	const tallest = Math.max(...Object.values(counts));
	const label = { y: baseline + 30, size: BARS.labelSize, tracking: 0.03 };
	const lastWidth = measure(FACES.data, String(last), label.size, label.tracking);
	return [
		...span.map((year, i) => {
			const height = Math.round(((counts[year] ?? 0) / tallest) * BARS.height);
			const x = LEFT + i * (width + BARS.gap);
			const fill = year === last ? OG_COLORS.pine : OG_COLORS.ink;
			return rect(x.toFixed(1), baseline - height, width.toFixed(1), height, fill);
		}),
		rect(LEFT, baseline, MEASURE, 2, OG_COLORS.ink),
		text(FACES.data, String(first), OG_COLORS.inkMuted, { ...label, x: LEFT }),
		text(FACES.data, String(last), OG_COLORS.pine, { ...label, x: RIGHT - lastWidth })
	];
}

/**
 * `eyebrow` names the kind of page and `date` its year or range; `subtitle` is
 * the standfirst, or the venue; `years` maps year → count for an index.
 */
export function buildCardSvg({ eyebrow, date, title, subtitle, years, author, host }) {
	const dateline = { y: DATELINE_Y, size: 23, tracking: 0.16 };
	const standfirst = subtitle
		? balance(FACES.standfirst, subtitle, { ...STANDFIRST, width: MEASURE })
		: [];

	// From the foot up: the bars with their labels, then the standfirst.
	const barsBaseline = FOOT - 24;
	const standfirstLast = years ? barsBaseline - BARS.height - 30 : FOOT;
	const standfirstFirst = standfirstLast - (standfirst.length - 1) * STANDFIRST.leading;
	const titleBottom = standfirst.length ? standfirstFirst - 62 : standfirstLast;
	const { size, lines } = fitTitle(title, titleBottom - TITLE_TOP);

	const marks = [
		rect(0, 0, OG_WIDTH, OG_HEIGHT, OG_COLORS.paper),
		rect(LEFT, RULE.y, MEASURE, RULE.height, OG_COLORS.ink),
		text(FACES.data, eyebrow.toUpperCase(), OG_COLORS.pine, { ...dateline, x: LEFT, flush: true }),
		...lines.map((line, i) =>
			text(FACES.title, line, OG_COLORS.ink, {
				x: LEFT,
				y: TITLE_TOP + (CAP_HEIGHT + i * TITLE_LEADING) * size,
				size,
				tracking: TITLE_TRACKING,
				flush: true
			})
		),
		...standfirst.map((line, i) =>
			text(FACES.standfirst, line, OG_COLORS.inkMuted, {
				x: LEFT,
				y: standfirstFirst + i * STANDFIRST.leading,
				size: STANDFIRST.size
			})
		),
		...(years ? yearBars(years, barsBaseline) : []),
		rect(0, ENDPAPER_TOP, OG_WIDTH, OG_HEIGHT - ENDPAPER_TOP, OG_COLORS.ink)
	];
	if (date) {
		const width = measure(FACES.data, date, dateline.size, dateline.tracking);
		marks.push(text(FACES.data, date, OG_COLORS.inkMuted, { ...dateline, x: RIGHT - width }));
	}

	const imprint = ENDPAPER_TOP + 50;
	const hostWidth = measure(FACES.data, host, 21, 0.03);
	marks.push(
		text(FACES.nameplate, author.toUpperCase(), OG_COLORS.paper, {
			x: LEFT,
			y: imprint,
			size: 27,
			flush: true
		}),
		text(FACES.data, host, OG_COLORS.hairline, {
			x: RIGHT - hostWidth,
			y: imprint - 1,
			size: 21,
			tracking: 0.03
		})
	);

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">\n${marks.join('\n')}\n</svg>\n`;
}
