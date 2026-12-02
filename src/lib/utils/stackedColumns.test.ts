import { describe, it, expect } from 'vitest';
import {
	OTHER_SERIES,
	planStackSeries,
	seriesTotals,
	stackColumns,
	yearLabelStep
} from './stackedColumns';

describe('planStackSeries', () => {
	it('gives each mapped key its own hue, in the map’s order', () => {
		const series = planStackSeries(['Book', 'Article'], {
			Article: 'var(--sys-viz-1)',
			Book: 'var(--sys-viz-2)'
		});
		expect(series).toEqual([
			{ key: 'Article', color: 'var(--sys-viz-1)', members: ['Article'] },
			{ key: 'Book', color: 'var(--sys-viz-2)', members: ['Book'] }
		]);
	});

	it('folds unmapped keys and keys past the cap into one Other, last', () => {
		const series = planStackSeries(
			['A', 'B', 'C', 'Z'],
			{ A: 'var(--a)', B: 'var(--b)', C: 'var(--c)' },
			2
		);
		expect(series.map((s) => s.key)).toEqual(['A', 'B', OTHER_SERIES]);
		expect(series[2]).toEqual({ key: OTHER_SERIES, color: null, members: ['C', 'Z'] });
	});

	it('skips mapped keys the data does not carry', () => {
		expect(planStackSeries(['B'], { A: 'var(--a)', B: 'var(--b)' }).map((s) => s.key)).toEqual([
			'B'
		]);
	});

	it('falls back to the viz ramp in sorted order without a map', () => {
		expect(planStackSeries(['b', 'a']).map((s) => [s.key, s.color])).toEqual([
			['a', 'var(--sys-viz-1)'],
			['b', 'var(--sys-viz-2)']
		]);
	});
});

describe('stackColumns', () => {
	const series = planStackSeries(['A', 'B', 'C'], { A: 'var(--a)', B: 'var(--b)' });
	const rows = [
		{ year: 2019, A: 2, B: 0, C: 1 },
		{ year: 2020, A: 0, B: 0, C: 0 },
		{ year: 2021, A: 1, B: 3, C: 0 }
	];

	it('stacks the non-empty segments bottom up, in series order', () => {
		const [first, , third] = stackColumns(rows, series);
		expect(first!.segments).toEqual([
			{ key: 'A', value: 2, start: 0, end: 2 },
			{ key: OTHER_SERIES, value: 1, start: 2, end: 3 }
		]);
		expect(third!.segments.map((s) => [s.key, s.start, s.end])).toEqual([
			['A', 0, 1],
			['B', 1, 4]
		]);
		expect(third!.total).toBe(4);
	});

	it('keeps an empty year as an empty column', () => {
		expect(stackColumns(rows, series)[1]).toEqual({
			year: 2020,
			total: 0,
			forthcoming: false,
			segments: []
		});
	});

	it('marks the years after the last one that has happened', () => {
		expect(stackColumns(rows, series, 2020).map((c) => c.forthcoming)).toEqual([
			false,
			false,
			true
		]);
	});

	it('totals each series across the columns', () => {
		expect(seriesTotals(stackColumns(rows, series), series)).toEqual([
			{ label: 'A', value: 3 },
			{ label: 'B', value: 3 },
			{ label: OTHER_SERIES, value: 1 }
		]);
	});
});

describe('yearLabelStep', () => {
	it('labels every year when a column is wide enough for one', () => {
		expect(yearLabelStep(40, 36)).toBe(1);
	});

	it('climbs the 1–2–5 ladder as the columns narrow', () => {
		expect(yearLabelStep(20, 36)).toBe(2);
		expect(yearLabelStep(10, 36)).toBe(5);
		expect(yearLabelStep(3, 36)).toBe(20);
		expect(yearLabelStep(0.5, 36)).toBe(50);
	});
});
