import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { calculateCardPosition, getItemYear } from './cardPositioning';

const reference = (left: number, top: number) =>
	({
		getBoundingClientRect: () => ({ left, top, width: 100, bottom: top + 20 })
	}) as unknown as HTMLElement;
const card = (height: number) =>
	({ offsetWidth: 380, offsetHeight: height }) as unknown as HTMLElement;

beforeEach(() => vi.stubGlobal('window', { innerWidth: 1000, innerHeight: 800 }));
afterEach(() => vi.unstubAllGlobals());

describe('calculateCardPosition', () => {
	it('stands above its citation, centred on it, where there is room', () => {
		const at = calculateCardPosition(reference(450, 400), card(250));
		expect(at.shouldPositionBelow).toBe(false);
		expect(at.cardLeft).toBe('310px');
		expect(at.cardBottom).toBe('412px');
		expect(at.arrowLeft).toBe('190px');
		expect(at.cardMaxHeight).toBe('372px');
	});

	it('drops below a citation near the top of the window', () => {
		const at = calculateCardPosition(reference(450, 100), card(250));
		expect(at.shouldPositionBelow).toBe(true);
		expect(at.cardTop).toBe('132px');
	});

	it('keeps clear of the masthead, which counts as no room at all', () => {
		// 300px above the citation holds the card; 76 of them are the masthead's.
		expect(calculateCardPosition(reference(450, 300), card(250)).shouldPositionBelow).toBe(false);
		const at = calculateCardPosition(reference(450, 300), card(250), { top: 76 });
		expect(at.shouldPositionBelow).toBe(true);

		const above = calculateCardPosition(reference(450, 700), card(700), { top: 76 });
		expect(above.shouldPositionBelow).toBe(false);
		expect(above.cardMaxHeight).toBe('596px');
	});

	it('counts the gap as well as the margin, so a card that just misses drops below', () => {
		// 270px above: the card and its margin fit, the card, margin and gap do not.
		const at = calculateCardPosition(reference(450, 270), card(250));
		expect(at.shouldPositionBelow).toBe(true);
	});

	it('keeps its margin at either edge while the arrow stays on the citation', () => {
		const left = calculateCardPosition(reference(20, 400), card(250));
		expect([left.cardLeft, left.arrowLeft]).toEqual(['16px', '54px']);
		const right = calculateCardPosition(reference(890, 400), card(250));
		expect([right.cardLeft, right.arrowLeft]).toEqual(['604px', '336px']);
	});
});

describe('getItemYear', () => {
	it('reads the year from the fullest date there is', () => {
		expect(getItemYear({ dateISO: '2025-03-01', date: '1 March 2024', year: 2023 })).toBe('2025');
		expect(getItemYear({ date: '2024' })).toBe('2024');
		expect(getItemYear({ year: 2023 })).toBe('2023');
		expect(getItemYear({})).toBe('N/D');
	});
});
