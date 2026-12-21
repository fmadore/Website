/**
 * Text as outlines, drawn from the site's own webfonts.
 *
 * An SVG that says `font-family: Archivo` is drawn by whatever the machine
 * rendering it has installed, silently: the social cards shipped in Arial and
 * Georgia for that reason. Here every glyph is read from `static/fonts/web/`
 * and written into the SVG as a path, so the result needs no installed font,
 * and is the same on every machine. A face that is missing, or a character no
 * face holds, throws.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as fontkit from 'fontkit';

/** The files one family is cut into (src/app.html), tried in this order for each character. */
const SUBSETS = ['latin', 'latin-ext', 'vietnamese'];

/**
 * A family at one point of its design space (`{ wght: 830, wdth: 116 }`).
 * `family` is the file name's stem: `archivo-normal`, `newsreader-italic`.
 */
export function loadFace(directory, family, axes) {
	const cuts = [];
	for (const subset of SUBSETS) {
		const file = join(directory, `${family}-${subset}.woff2`);
		let bytes;
		try {
			bytes = readFileSync(file);
		} catch (error) {
			// The mono has no Vietnamese cut. The Latin one is the face itself.
			if (error.code === 'ENOENT' && subset !== 'latin') continue;
			throw new Error(`Cannot set text in ${family}: ${error.message}`, { cause: error });
		}
		cuts.push(fontkit.create(bytes).getVariation(axes));
	}
	return { family, cuts, extents: new Map() };
}

const cutFor = (face, char) => {
	const cut = face.cuts.find((font) => font.hasGlyphForCodePoint(char.codePointAt(0)));
	if (!cut) {
		const code = char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
		throw new Error(`${face.family} has no glyph for “${char}” (U+${code})`);
	}
	return cut;
};

/** Shape `text` cut by cut, keeping each run whole so its kerning survives. */
function shape(face, text) {
	const runs = [];
	for (const char of text.normalize('NFC')) {
		const cut = cutFor(face, char);
		if (runs.at(-1)?.cut === cut) runs.at(-1).text += char;
		else runs.push({ cut, text: char });
	}
	return runs.flatMap(({ cut, text: run }) => {
		const { glyphs, positions } = cut.layout(run);
		return glyphs.map((glyph, i) => ({
			glyph,
			advance: positions[i].xAdvance / cut.unitsPerEm,
			dx: positions[i].xOffset / cut.unitsPerEm,
			unitsPerEm: cut.unitsPerEm
		}));
	});
}

/** Width in pixels. `tracking` is in em, as in CSS, but not added after the last letter. */
export function measure(face, text, size, tracking = 0) {
	const { advance, count } = extent(face, text);
	return (advance + tracking * Math.max(0, count - 1)) * size;
}

/** The unscaled width of a string, kept: fitting a title asks for the same line at every size. */
function extent(face, text) {
	let known = face.extents.get(text);
	if (!known) {
		const glyphs = shape(face, text);
		known = {
			advance: glyphs.reduce((sum, glyph) => sum + glyph.advance, 0),
			count: glyphs.length
		};
		face.extents.set(text, known);
	}
	return known;
}

const COMMANDS = {
	moveTo: 'M',
	lineTo: 'L',
	quadraticCurveTo: 'Q',
	bezierCurveTo: 'C',
	closePath: 'Z'
};

/**
 * One line of text as SVG path data, its baseline starting at `x`, `y`. `flush`
 * puts the first letter's ink at `x` rather than its side bearing, which at
 * display size is enough to stand a title visibly off the margin.
 */
export function outline(face, text, { x, y, size, tracking = 0, flush = false }) {
	const glyphs = shape(face, text);
	let data = '';
	let pen = x;
	if (flush && glyphs.length) {
		pen -= (glyphs[0].glyph.path.bbox.minX / glyphs[0].unitsPerEm) * size;
	}
	for (const { glyph, advance, dx, unitsPerEm } of glyphs) {
		const scale = size / unitsPerEm;
		for (const { command, args } of glyph.path.commands) {
			const points = args.map((value, i) =>
				(i % 2 ? y - value * scale : pen + dx * size + value * scale).toFixed(1)
			);
			data += COMMANDS[command] + points.join(' ');
		}
		pen += (advance + tracking) * size;
	}
	return data;
}

/** No line starts with these or ends on an opening guillemet: French sets a space there. */
const bound = (text) => text.replace(/\s+([:;?!»–])/g, '\u00a0$1').replace(/«\s+/g, '«\u00a0');

/**
 * Break `text` into lines no wider than `width`, cutting to `maxLines` with an
 * ellipsis. Null when a single word is wider than the line.
 */
export function wrap(face, text, { size, width, tracking = 0, maxLines = Infinity }) {
	const fits = (line) => measure(face, line, size, tracking) <= width;
	const words = bound(text.trim())
		.split(/[^\S\u00a0]+/)
		.filter(Boolean);
	const lines = [];
	let line = '';
	for (const word of words) {
		const longer = line ? `${line} ${word}` : word;
		if (fits(longer)) {
			line = longer;
			continue;
		}
		if (!line || !fits(word)) return null;
		lines.push(line);
		line = word;
	}
	if (line) lines.push(line);
	if (lines.length <= maxLines) return lines;

	let last = lines[maxLines - 1];
	while (last && !fits(`${last}…`)) last = last.replace(/\s*\S+$/, '');
	return [...lines.slice(0, maxLines - 1), `${last.replace(/[\s,;:–.]+$/, '')}…`];
}

/** Rebreak to the narrowest measure that keeps the line count, so no line is left short. */
export function balance(face, text, options) {
	const lines = wrap(face, text, options);
	if (!lines || lines.length < 2) return lines;
	let best = lines;
	let low = options.width / 2;
	let high = options.width;
	while (high - low > 4) {
		const width = (low + high) / 2;
		const tried = wrap(face, text, { ...options, width });
		if (tried && tried.length <= lines.length && !tried.at(-1).endsWith('…')) {
			best = tried;
			high = width;
		} else {
			low = width;
		}
	}
	return best;
}
