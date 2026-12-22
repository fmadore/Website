import { describe, expect, it } from 'vitest';
import { laneOffsets, markAt, type TimelineMarkBox } from './timelineMarks';
import { getAllTimelineItems } from './timelineData';

const dot = (x: number, y = 0): TimelineMarkBox => ({ x, y, width: 0, duration: false });
const bar = (x: number, width: number, y = 0): TimelineMarkBox => ({ x, y, width, duration: true });

describe('laneOffsets', () => {
	it('keeps marks that stand apart on the centre line', () => {
		expect(laneOffsets([dot(0), dot(10), dot(20), bar(30, 40), bar(65, 40)])).toEqual([
			0, 0, 0, 0, 0
		]);
	});

	it('moves records of one date to rows of their own', () => {
		expect(laneOffsets([dot(5), dot(5), dot(5)])).toEqual([0, -13, 13]);
		expect(laneOffsets([bar(5, 40), bar(5, 40)])).toEqual([0, 14]);
	});
});

describe('markAt', () => {
	it('takes the nearest of several overlapping targets, not the last drawn', () => {
		const marks = [dot(0), dot(5), dot(10)];
		expect(markAt(marks, 1, 0)).toBe(0);
		expect(markAt(marks, 5, 2)).toBe(1);
		expect(markAt(marks, 19, 0)).toBe(2);
	});

	it('prefers a dot to the bar under it, and a bar to a dot beside it', () => {
		const marks = [bar(0, 100), dot(50)];
		expect(markAt(marks, 50, 0)).toBe(1);
		expect(markAt(marks, 60, 0)).toBe(0);
	});

	it('gives a short bar a 24px target and nothing beyond it', () => {
		expect(markAt([bar(0, 6)], 14, 0)).toBe(0);
		expect(markAt([bar(0, 6)], 16, 0)).toBe(-1);
		expect(markAt([dot(0)], 0, 13)).toBe(-1);
	});
});

describe('the real records', () => {
	const items = getAllTimelineItems();
	const now = Date.UTC(2026, 11, 22);
	const first = Math.min(...items.map((item) => item.startDate.getTime()));
	const lanes = [...new Set(items.map((item) => item.category))];

	// The plot at its floor (a phone) and at the desktop rail.
	it.each([620, 1040])('opens its own record from the centre of every mark at %ipx', (plot) => {
		const at = (time: number) => ((time - first) / (now - first)) * plot;
		const marks = lanes.flatMap((lane, laneIndex) => {
			const boxes = items
				.filter((item) => item.category === lane)
				.sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
				.map((item) => {
					const x = at(item.startDate.getTime());
					const duration = Boolean(item.endDate || item.isOngoing);
					const end = at(item.endDate?.getTime() ?? now);
					return { x, duration, width: duration ? Math.max(6, end - x) : 0 };
				});
			const offsets = laneOffsets(boxes);
			return boxes.map((box, i) => ({ ...box, y: laneIndex * 52 + 26 + offsets[i]! }));
		});
		const wrong = marks.filter(
			(mark, index) => markAt(marks, mark.x + mark.width / 2, mark.y) !== index
		);
		expect(marks.length).toBe(items.length);
		expect(wrong).toEqual([]);
	});
});
