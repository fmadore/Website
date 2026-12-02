import { describe, it, expect } from 'vitest';
import { niceTickInterval, niceAxisMax, valueAxis } from './chartAxis';

describe('niceTickInterval', () => {
	it('steps through the ladder at a budget of ten intervals', () => {
		expect(niceTickInterval(10, 10)).toBe(1);
		expect(niceTickInterval(20, 10)).toBe(2);
		expect(niceTickInterval(50, 10)).toBe(5);
		expect(niceTickInterval(100, 10)).toBe(10);
		expect(niceTickInterval(200, 10)).toBe(20);
	});

	it('only ever returns a 1â€“2â€“5 step', () => {
		for (let max = 1; max <= 400; max++) {
			for (const budget of [4, 6, 10]) {
				const interval = niceTickInterval(max, budget);
				const mantissa = interval / 10 ** Math.floor(Math.log10(interval));
				expect([1, 2, 5]).toContain(Math.round(mantissa));
			}
		}
	});

	it('keeps the axis inside its budget', () => {
		for (let max = 1; max <= 400; max++) {
			for (const budget of [4, 6, 10]) {
				expect(max / niceTickInterval(max, budget)).toBeLessThanOrEqual(budget);
			}
		}
	});

	it('spends a narrow budget on a coarser interval', () => {
		expect(niceTickInterval(40, 10)).toBe(5);
		expect(niceTickInterval(40, 4)).toBe(10);
		expect(niceTickInterval(12, 4)).toBe(5);
	});

	it('never returns an interval below 1, whatever it is handed', () => {
		expect(niceTickInterval(0, 10)).toBe(1);
		expect(niceTickInterval(1, 10)).toBe(1);
		expect(niceTickInterval(0.4, 10)).toBe(1);
		expect(niceTickInterval(Number.NaN, 10)).toBe(1);
		expect(niceTickInterval(10, 0)).toBeGreaterThanOrEqual(1);
	});
});

describe('niceAxisMax', () => {
	it('rounds an off-ladder maximum up to the next tick', () => {
		expect(niceAxisMax(210, 50)).toBe(250);
		expect(niceAxisMax(7, 2)).toBe(8);
	});

	it('keeps a maximum that is already on the ladder', () => {
		expect(niceAxisMax(200, 50)).toBe(200);
	});

	it('gives an empty or broken axis one interval', () => {
		expect(niceAxisMax(0, 5)).toBe(5);
		expect(niceAxisMax(Number.NaN, 0)).toBe(1);
	});
});

describe('valueAxis', () => {
	it('lists every tick from zero to a maximum on the ladder', () => {
		expect(valueAxis(13, 4)).toEqual({ interval: 5, max: 15, ticks: [0, 5, 10, 15] });
	});

	it('gives an empty axis one interval', () => {
		expect(valueAxis(0, 5)).toEqual({ interval: 1, max: 1, ticks: [0, 1] });
	});
});
