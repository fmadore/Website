import { describe, expect, it } from 'vitest';
import { outputTypes, PANEL_ROWS, panelRows, type ProjectOutputRow } from './projectDossier.ts';

const row = (id: number, type: string): ProjectOutputRow => ({
	id: `r${id}`,
	title: `Record ${id}`,
	date: '2024',
	type,
	typeLabel: type.toUpperCase(),
	byline: ''
});

// Eight articles, then a chapter older than all of them.
const rows = [...Array.from({ length: 8 }, (_, i) => row(i, 'article')), row(8, 'chapter')];

describe('outputTypes', () => {
	it('tallies the whole set, not the rows the panel has room for', () => {
		expect(outputTypes(rows)).toEqual([
			{ type: 'article', label: 'ARTICLE', count: 8 },
			{ type: 'chapter', label: 'CHAPTER', count: 1 }
		]);
	});

	it('puts the commonest type first, whatever order the records come in', () => {
		expect(
			outputTypes([row(9, 'book'), ...rows, row(10, 'chapter')]).map(({ type }) => type)
		).toEqual(['article', 'chapter', 'book']);
	});
});

describe('panelRows', () => {
	it('prints the first rows of the set', () => {
		expect(panelRows(rows)).toEqual(rows.slice(0, PANEL_ROWS));
	});

	it('narrows before it cuts, so a type past the cut is still found', () => {
		expect(panelRows(rows, 'chapter').map(({ id }) => id)).toEqual(['r8']);
	});
});
