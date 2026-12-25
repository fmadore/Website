/** Responsive-image helpers for the static/images tree. */

import {
	imageVariantManifest,
	type ImageVariantManifestEntry
} from '#lib/data/imageVariants.generated.ts';

/**
 * The derivative ladder, mirrored from `scripts/generate/generate-image-variants.mjs`
 * (the generator cannot be imported here: it pulls in sharp). The two are
 * asserted equal in `imageVariants.test.ts`.
 */
export const VARIANT_WIDTHS = [160, 240, 400, 800, 1600] as const;

const IMAGE_PATH_RE = /^(.*\/images\/)(.+)\.(webp|jpe?g|png|avif|svg)$/i;

/** Intrinsic pixel size of a static/images source, for `<img width height>`. */
export interface ImageDimensions {
	readonly width: number;
	readonly height: number;
}

export function resolveImagePath(src: string | null | undefined, base: string): string | undefined {
	if (!src) return undefined;
	if (src.startsWith('http://') || src.startsWith('https://')) return src;
	const path = src.startsWith('/') ? src.slice(1) : src;
	return `${base}/${path}`.replace(/\/\//g, '/');
}

function decodeManifestKey(path: string): string {
	try {
		return decodeURI(path);
	} catch {
		return path;
	}
}

function manifestEntryFor(
	src: string | null | undefined,
	manifest: Readonly<Record<string, ImageVariantManifestEntry>>
):
	| { entry: ImageVariantManifestEntry; prefix: string; name: string; extension: string }
	| undefined {
	if (!src || src.startsWith('http://') || src.startsWith('https://')) return undefined;
	const match = src.match(IMAGE_PATH_RE);
	if (!match) return undefined;

	const prefix = match[1];
	const name = match[2];
	const extension = match[3];
	if (!prefix || !name || !extension || name.startsWith('_r/')) return undefined;

	const entry = manifest[decodeManifestKey(`${name}.${extension}`)];
	return entry ? { entry, prefix, name, extension } : undefined;
}

/**
 * Intrinsic width/height of a source image, read from the generated manifest,
 * so an `<img>` can reserve its box before the file loads. Vector sources are
 * in the manifest too, at the size their SVG declares. Undefined for external
 * and unknown paths.
 */
export function imageDimensions(
	src: string | null | undefined,
	manifest: Readonly<Record<string, ImageVariantManifestEntry>> = imageVariantManifest
): ImageDimensions | undefined {
	const found = manifestEntryFor(src, manifest);
	return found ? { width: found.entry[0], height: found.entry[1] } : undefined;
}

/**
 * The share of an image left after `object-fit: cover` cuts it to `aspect`, a
 * CSS `aspect-ratio` value ("1 / 1", "104 / 148"): 1 when nothing is lost.
 */
export function cropKeeps({ width, height }: ImageDimensions, aspect: string): number {
	const [across = 1, down = 1] = aspect.split('/').map(Number);
	const plate = across / down;
	const image = width / height;
	return Math.min(plate / image, image / plate);
}

/**
 * Whether an image is saved without a ground of its own, as logos often are. It
 * was drawn for paper, so its plate keeps paper behind it in midnight too
 * (`.plate--on-paper`).
 */
export function isTransparent(
	src: string | null | undefined,
	manifest: Readonly<Record<string, ImageVariantManifestEntry>> = imageVariantManifest
): boolean {
	return manifestEntryFor(src, manifest)?.entry[2] === 'transparent';
}

/** What a cut must leave of an image for a thumbnail to be cut at all. */
const PLATE_MUST_KEEP = 0.85;

/**
 * Whether a thumbnail is set whole on its plate instead of being cut to the
 * plate's shape. A photograph stands the cut; a wordmark, a poster or a title
 * card comes out of it reading "OINT SU". How much is lost tells them apart: in
 * a 3:2 plate a 4:3 photograph loses a ninth, a 16:9 title card a sixth. An
 * image without a ground is a mark, lettered to its edges, whatever its shape.
 */
export function plateSetWhole(
	src: string | null | undefined,
	aspect: string,
	manifest: Readonly<Record<string, ImageVariantManifestEntry>> = imageVariantManifest
): boolean {
	if (isTransparent(src, manifest)) return true;
	const size = imageDimensions(src, manifest);
	return size !== undefined && cropKeeps(size, aspect) < PLATE_MUST_KEEP;
}

/**
 * Build a srcset whose descriptors match the intrinsic width of every file.
 * Small images without a useful downscaled derivative simply use `src`.
 */
export function buildSrcset(
	src: string | null | undefined,
	manifest: Readonly<Record<string, ImageVariantManifestEntry>> = imageVariantManifest
): string | undefined {
	const found = manifestEntryFor(src, manifest);
	// A vector scales itself: it has a size but no derivatives.
	if (!found || found.extension.toLowerCase() === 'svg') return undefined;
	const { entry, prefix, name } = found;
	const [sourceWidth] = entry;
	// The generator writes a derivative at every ladder width narrower than the
	// source (scripts/generate/generate-image-variants.mjs), and nothing else.
	const widths = VARIANT_WIDTHS.filter((width) => width < sourceWidth);
	if (widths.length === 0) return undefined;

	const candidates = widths.map((width) => `${prefix}_r/${name}-${width}.webp ${width}w`);
	candidates.push(`${src} ${sourceWidth}w`);
	return candidates.join(', ');
}
