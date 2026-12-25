import { describe, it, expect } from 'vitest';
import {
	tallyBy,
	groupByKey,
	buildCrossTab,
	buildProjectTimeline,
	buildProjectYearMatrix,
	buildTagPeriods,
	buildCitationsByWorkYear,
	splitYearPeriods,
	buildLocationData,
	buildStackedByYear,
	yearRange,
	fillYearSeries,
	stackedTableRows
} from './vizAggregation';

describe('tallyBy', () => {
	it('counts single-valued keys and sorts by count descending', () => {
		const items = [{ c: 'FR' }, { c: 'BJ' }, { c: 'FR' }, { c: 'FR' }, { c: 'BJ' }];
		expect(tallyBy(items, (i) => i.c)).toEqual([
			{ key: 'FR', count: 3 },
			{ key: 'BJ', count: 2 }
		]);
	});

	it('lists equal counts by name, accents folded into their letter', () => {
		const items = ['Poland', 'Côte d’Ivoire', 'Mali', 'Cameroon', 'Mali'].map((c) => ({ c }));
		expect(tallyBy(items, (i) => i.c).map(({ key }) => key)).toEqual([
			'Mali',
			'Cameroon',
			'Côte d’Ivoire',
			'Poland'
		]);
	});

	it('flattens array-valued keys (e.g. tags)', () => {
		const items = [{ tags: ['a', 'b'] }, { tags: ['a'] }, { tags: ['c', 'a'] }];
		expect(tallyBy(items, (i) => i.tags)).toEqual([
			{ key: 'a', count: 3 },
			{ key: 'b', count: 1 },
			{ key: 'c', count: 1 }
		]);
	});

	it('trims keys and skips empty / nullish values', () => {
		const items = [{ v: ' x ' }, { v: '' }, { v: undefined }, { v: 'x' }, { v: null }];
		expect(tallyBy(items, (i) => i.v as string | undefined | null)).toEqual([
			{ key: 'x', count: 2 }
		]);
	});

	it('sorts numerically by key ascending when requested', () => {
		const items = [{ y: '2011' }, { y: '2009' }, { y: '2011' }, { y: '2010' }];
		expect(tallyBy(items, (i) => i.y, { sort: 'key-asc' })).toEqual([
			{ key: '2009', count: 1 },
			{ key: '2010', count: 1 },
			{ key: '2011', count: 2 }
		]);
	});
});

describe('groupByKey', () => {
	it('buckets items by a string accessor and skips blank keys', () => {
		const items = [
			{ id: 1, p: 'A' },
			{ id: 2, p: 'B' },
			{ id: 3, p: 'A' },
			{ id: 4, p: '  ' },
			{ id: 5, p: undefined }
		];
		const groups = groupByKey(items, (i) => i.p);
		expect(Object.keys(groups).sort()).toEqual(['A', 'B']);
		expect(groups.A!.map((i) => i.id)).toEqual([1, 3]);
		expect(groups.B!.map((i) => i.id)).toEqual([2]);
	});
});

describe('buildCrossTab', () => {
	const items = [
		{ p: 'Alpha', t: 'lecture' },
		{ p: 'Alpha', t: 'conference' },
		{ p: 'Alpha', t: 'conference' },
		{ p: 'Beta', t: 'workshop' },
		{ p: 'Beta', t: 'conference' },
		{ p: 'Beta', t: 'conference' },
		{ p: 'Beta', t: 'conference' },
		{ p: ' ', t: 'conference' },
		{ p: 'Gamma', t: undefined }
	];
	const tab = buildCrossTab(
		items,
		(i) => i.p,
		(i) => i.t
	);

	it('orders rows and columns by total, largest first', () => {
		expect(tab.rows.map((r) => r.key)).toEqual(['Beta', 'Alpha']);
		expect(tab.columns).toEqual([
			{ key: 'conference', total: 5 },
			{ key: 'lecture', total: 1 },
			{ key: 'workshop', total: 1 }
		]);
	});

	it('lays each row out in column order, zero where nothing falls', () => {
		expect(tab.rows).toEqual([
			{ key: 'Beta', total: 4, cells: [3, 0, 1] },
			{ key: 'Alpha', total: 3, cells: [2, 1, 0] }
		]);
	});

	it('skips items with a blank row or column key', () => {
		expect(tab.total).toBe(7);
		expect(tab.rows.some((r) => r.key === 'Gamma')).toBe(false);
	});

	it('reports the extremes the marks are scaled to', () => {
		expect(tab.maxCell).toBe(3);
		expect(tab.maxRowTotal).toBe(4);
	});

	it('returns an empty table for no items', () => {
		expect(
			buildCrossTab(
				[] as { p: string }[],
				(i) => i.p,
				(i) => i.p
			)
		).toEqual({ rows: [], columns: [], maxCell: 0, maxRowTotal: 0, total: 0 });
	});
});

describe('buildProjectTimeline', () => {
	const groups = {
		Later: [
			{ title: 'L2', year: 2020, type: 'x' },
			{ title: 'L1', year: 2018, type: 'x' },
			{ title: 'L3', year: 2024, type: 'x' }
		],
		Earlier: [{ title: 'E1', year: 2010, type: 'y' }]
	};
	const toItem = (i: { title: string; year: number; type: string }) => i;

	it('draws the recorded period and keeps each output at its own year', () => {
		const result = buildProjectTimeline(groups, toItem, (name) =>
			name === 'Later' ? { startYear: 2015, endYear: 2019, ongoing: false } : undefined
		);
		const later = result.find((e) => e.name === 'Later')!;
		expect(later.period).toEqual({ startYear: 2015, endYear: 2019, ongoing: false });
		expect(later).toMatchObject({ firstItemYear: 2018, lastItemYear: 2024, outsidePeriod: 2 });
		expect(later.items.map((p) => p.title)).toEqual(['L1', 'L2', 'L3']);
	});

	it('gives a project with no record no period, and counts nothing outside it', () => {
		const result = buildProjectTimeline(groups, toItem);
		expect(result.map((e) => e.period)).toEqual([null, null]);
		expect(result.map((e) => e.outsidePeriod)).toEqual([0, 0]);
	});

	it('orders entries by the period start, else by the first output', () => {
		const result = buildProjectTimeline(groups, toItem, (name) =>
			name === 'Later' ? { startYear: 2005, endYear: 2025, ongoing: true } : undefined
		);
		expect(result.map((e) => e.name)).toEqual(['Later', 'Earlier']);
		expect(buildProjectTimeline(groups, toItem).map((e) => e.name)).toEqual(['Earlier', 'Later']);
	});
});

describe('splitYearPeriods', () => {
	it('cuts an even span into equal periods', () => {
		expect(splitYearPeriods(2013, 2027).map((p) => p.key)).toEqual([
			'2013–2017',
			'2018–2022',
			'2023–2027'
		]);
	});

	it('gives the remainder years to the earliest periods', () => {
		expect(splitYearPeriods(2012, 2027).map((p) => [p.start, p.end])).toEqual([
			[2012, 2017],
			[2018, 2022],
			[2023, 2027]
		]);
	});

	it('falls back to one period per year on a short span, and none on a broken one', () => {
		expect(splitYearPeriods(2020, 2021).map((p) => p.key)).toEqual(['2020', '2021']);
		expect(splitYearPeriods(2021, 2020)).toEqual([]);
		expect(splitYearPeriods(Number.NaN, 2020)).toEqual([]);
	});
});

describe('buildTagPeriods', () => {
	const items = [
		{ year: 2010, tags: ['Old', 'Both'] },
		{ year: 2011, tags: ['Old', 'Both', 'Rare'] },
		{ year: 2012, tags: ['Old'] },
		{ year: 2013, tags: ['Both'] },
		{ year: 2014, tags: ['New', 'Both'] },
		{ year: 2015, tags: ['New', 'New'] }
	];
	const table = buildTagPeriods(items, {
		getYear: (i) => i.year,
		getTags: (i) => i.tags,
		minCount: 2
	});

	it('keeps the columns in time order, totalled by item rather than by tag', () => {
		expect(table.columns).toEqual([
			{ key: '2010–2011', total: 2 },
			{ key: '2012–2013', total: 2 },
			{ key: '2014–2015', total: 2 }
		]);
		expect(table.total).toBe(6);
	});

	it('drops tags under the threshold and counts a tag once per item', () => {
		expect(table.rows.map((r) => r.key)).not.toContain('Rare');
		expect(table.rows.find((r) => r.key === 'New')).toEqual({
			key: 'New',
			cells: [0, 0, 2],
			total: 2
		});
	});

	it('orders the rows by where their weight sits in time, earliest first', () => {
		expect(table.rows.map((r) => r.key)).toEqual(['Old', 'Both', 'New']);
		expect(table).toMatchObject({ maxCell: 2, maxRowTotal: 4 });
	});
});

describe('buildProjectYearMatrix', () => {
	const timeline = buildProjectTimeline(
		{
			Funded: [
				{ title: 'F1', year: 2016, type: 'x' },
				{ title: 'F2', year: 2016, type: 'y' },
				{ title: 'F3', year: 2020, type: 'x' }
			],
			Unrecorded: [{ title: 'U1', year: 2013, type: 'x' }]
		},
		(i) => i,
		(name) => (name === 'Funded' ? { startYear: 2015, endYear: 2018, ongoing: false } : undefined)
	);
	const matrix = buildProjectYearMatrix(timeline);

	it('gives every year from the first period or output to the last a column', () => {
		expect(matrix.years).toEqual([2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020]);
		expect(matrix.rows.map((row) => row.cells.length)).toEqual([8, 8]);
	});

	it('keeps the entries’ order and puts each output in its own year', () => {
		expect(matrix.rows.map((row) => row.entry.name)).toEqual(['Unrecorded', 'Funded']);
		const funded = matrix.rows[1]!.cells;
		expect(funded.map((cell) => cell.items.length)).toEqual([0, 0, 0, 2, 0, 0, 0, 1]);
		expect(funded[3]!.items.map((item) => item.title)).toEqual(['F1', 'F2']);
	});

	it('marks the years inside the recorded period, and none for a project without one', () => {
		expect(matrix.rows[1]!.cells.filter((c) => c.inPeriod).map((c) => c.year)).toEqual([
			2015, 2016, 2017, 2018
		]);
		expect(matrix.rows[0]!.cells.some((c) => c.inPeriod)).toBe(false);
	});

	it('totals each year and the whole, and keeps the tops of both ramps', () => {
		expect(matrix.columnTotals).toEqual([1, 0, 0, 2, 0, 0, 0, 1]);
		expect(matrix).toMatchObject({ maxCell: 2, maxRowTotal: 3, total: 4 });
	});

	it('is empty for no projects', () => {
		expect(buildProjectYearMatrix([])).toEqual({
			years: [],
			rows: [],
			columnTotals: [],
			maxCell: 0,
			maxRowTotal: 0,
			total: 0
		});
	});
});

describe('yearRange', () => {
	it('runs from the smallest to the largest year without a gap', () => {
		expect(yearRange([2016, 2013, 2014])).toEqual([2013, 2014, 2015, 2016]);
	});

	it('is empty for no years', () => {
		expect(yearRange([])).toEqual([]);
	});
});

describe('fillYearSeries', () => {
	it('puts the empty years back as zeros', () => {
		expect(
			fillYearSeries(
				new Map([
					[2016, 3],
					[2014, 1]
				])
			)
		).toEqual([
			{ year: 2014, value: 1 },
			{ year: 2015, value: 0 },
			{ year: 2016, value: 3 }
		]);
	});
});

describe('buildLocationData', () => {
	it('groups by country, collects items, and sorts by count', () => {
		const items = [
			{ id: '1', title: 'One', country: 'Benin' },
			{ id: '2', title: 'Two', country: 'Togo' },
			{ id: '3', title: 'Three', country: 'Benin' },
			{ id: '4', title: 'Skip', country: '  ' }
		];
		const result = buildLocationData(
			items,
			(i) => i.country,
			(i) => ({ id: i.id, title: i.title })
		);
		expect(result).toEqual([
			{
				country: 'Benin',
				count: 2,
				items: [
					{ id: '1', title: 'One' },
					{ id: '3', title: 'Three' }
				]
			},
			{ country: 'Togo', count: 1, items: [{ id: '2', title: 'Two' }] }
		]);
	});
});

describe('buildStackedByYear', () => {
	const items = [
		{ year: 2020, type: 'article' },
		{ year: 2020, type: 'article' },
		{ year: 2020, type: 'book' },
		{ year: 2022, type: 'book' }
	];

	it('builds one row per year, empty years included, with a column per type key', () => {
		const rows = buildStackedByYear(items, {
			getYear: (i) => i.year,
			getType: (i) => i.type,
			typeKeys: ['article', 'book']
		});
		expect(rows).toEqual([
			{ year: 2020, article: 2, book: 1 },
			{ year: 2021, article: 0, book: 0 },
			{ year: 2022, article: 0, book: 1 }
		]);
	});

	it('maps column names through labelFor', () => {
		const rows = buildStackedByYear(items, {
			getYear: (i) => i.year,
			getType: (i) => i.type,
			typeKeys: ['article', 'book'],
			labelFor: (t) => t.toUpperCase()
		});
		expect(rows[0]).toEqual({ year: 2020, ARTICLE: 2, BOOK: 1 });
	});

	it('ignores types outside typeKeys and returns [] for no items', () => {
		const rows = buildStackedByYear([{ year: 2021, type: 'stray' }], {
			getYear: (i) => i.year,
			getType: (i) => i.type,
			typeKeys: ['article']
		});
		expect(rows).toEqual([{ year: 2021, article: 0 }]);
		expect(buildStackedByYear([], { getYear: () => 0, getType: () => '', typeKeys: [] })).toEqual(
			[]
		);
	});
});

describe('stackedTableRows', () => {
	it('lays out a cell per key and the year total', () => {
		expect(
			stackedTableRows(
				[
					{ year: 2020, Article: 2, Book: 1 },
					{ year: 2021, Article: 0, Book: 0 }
				],
				['Book', 'Article']
			)
		).toEqual([
			{ label: '2020', value: 3, cells: [1, 2] },
			{ label: '2021', value: 0, cells: [0, 0] }
		]);
	});
});

describe('buildCitationsByWorkYear', () => {
	it('fills empty years, excludes uncited works, and orders by total then publication year', () => {
		const table = buildCitationsByWorkYear([
			{ id: 'uncited', title: 'Uncited', year: 2022, citedBy: [] },
			{
				id: 'older',
				title: 'Older Work',
				year: 2018,
				citedBy: [{ year: 2020 }, { year: 2022 }]
			},
			{
				id: 'newer',
				title: 'Newer Work',
				year: 2020,
				citedBy: [{ year: 2022 }, { year: 2022 }]
			},
			{
				id: 'top',
				title: 'Most Cited',
				year: 2016,
				citedBy: [{ year: 2020 }, { year: 2020 }, { year: 2022 }]
			}
		]);

		expect(table.columns).toEqual([
			{ key: '2020', total: 3 },
			{ key: '2021', total: 0 },
			{ key: '2022', total: 4 }
		]);
		expect(table.rows).toEqual([
			{ key: 'top', total: 3, cells: [2, 0, 1] },
			{ key: 'newer', total: 2, cells: [0, 0, 2] },
			{ key: 'older', total: 2, cells: [1, 0, 1] }
		]);
		expect(table.maxCell).toBe(2);
		expect(table.maxRowTotal).toBe(3);
		expect(table.total).toBe(7);
	});

	it('returns an empty cross-tab when no publication has citations', () => {
		expect(buildCitationsByWorkYear([{ id: 'a', title: 'A', year: 2020 }])).toEqual({
			rows: [],
			columns: [],
			maxCell: 0,
			maxRowTotal: 0,
			total: 0
		});
	});
});
