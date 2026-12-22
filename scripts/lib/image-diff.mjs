/**
 * Compares two screenshots pixel by pixel. Works on raw RGB so it needs no
 * browser and no extra dependency; `sharp` does the decoding in the caller.
 */

/** Per-channel difference below which two pixels read as the same colour. */
const TOLERANCE = 24;

/**
 * @typedef {{ data: Uint8Array, width: number, height: number }} RawImage
 * RGB, three bytes a pixel, row by row.
 */

/**
 * @param {RawImage} base
 * @param {RawImage} head
 * @returns {{ width: number, height: number, changed: number, share: number,
 *   firstRow: number | null, diff: Uint8Array }}
 * `share` is the changed fraction of the larger canvas, and pixels only one
 * image has count as changed. `firstRow` is the topmost changed row: on a page
 * whose content moved, everything below it differs, and this is the place to
 * look. `diff` is the head image faded, with the changed pixels in red.
 */
export function diffImages(base, head) {
	const width = Math.max(base.width, head.width);
	const height = Math.max(base.height, head.height);
	const diff = new Uint8Array(width * height * 3);
	let changed = 0;
	let firstRow = null;

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const inBase = x < base.width && y < base.height;
			const inHead = x < head.width && y < head.height;
			const b = (y * base.width + x) * 3;
			const h = (y * head.width + x) * 3;
			const out = (y * width + x) * 3;
			const same =
				inBase &&
				inHead &&
				Math.abs(base.data[b] - head.data[h]) <= TOLERANCE &&
				Math.abs(base.data[b + 1] - head.data[h + 1]) <= TOLERANCE &&
				Math.abs(base.data[b + 2] - head.data[h + 2]) <= TOLERANCE;
			if (same) {
				const grey = (head.data[h] + head.data[h + 1] + head.data[h + 2]) / 3;
				diff.fill(Math.round(200 + (grey / 255) * 55), out, out + 3);
			} else {
				changed++;
				firstRow ??= y;
				diff[out] = 214;
				diff[out + 1] = 40;
				diff[out + 2] = 40;
			}
		}
	}
	return { width, height, changed, share: changed / (width * height || 1), firstRow, diff };
}
