import { describe, it, expect } from 'vitest';
import {
	serializeFiltersToQuery,
	parseArrayFilterParam,
	parseDimensionParam,
	canonicalizeFacetValues,
	parseSearchParam,
	parseYearRangeParams,
	arrayValuesEqual,
	yearRangesEqual,
	parseSortParam,
	foldedAliasLookup,
	type UrlFilterDimension,
	type UrlSyncableFilters
} from './filterSerialization';

/** The publications index's dimensions, as the URL names them, in its order. */
const DIMS: UrlFilterDimension[] = [
	{ key: 'types', param: 'type' },
	{ key: 'tags', param: 'tag' },
	{ key: 'languages', param: 'language' },
	{ key: 'authors', param: 'author' },
	{ key: 'countries', param: 'country' },
	{ key: 'projects', param: 'project' }
];

const serialize = (filters: UrlSyncableFilters, searchTerm?: string, sort?: string) =>
	serializeFiltersToQuery(filters, DIMS, searchTerm, sort);

/** Parses a serialized query back into the filter shape, as the attachment does. */
function parseQuery(queryString: string): UrlSyncableFilters {
	const params = new URLSearchParams(queryString);
	const filters: UrlSyncableFilters = {};
	for (const dimension of DIMS) {
		const values = parseDimensionParam(params, dimension);
		if (values.length) filters[dimension.key] = values;
	}
	const range = parseYearRangeParams(params.get('year_min'), params.get('year_max'));
	if (range) filters.yearRange = range;
	return filters;
}

describe('serializeFiltersToQuery', () => {
	it('returns an empty string when nothing is active', () => {
		expect(serialize({})).toBe('');
		expect(serialize({ types: [], tags: [], languages: [], yearRange: null })).toBe('');
	});

	it('serializes a single value per dimension', () => {
		expect(serialize({ types: ['book'] })).toBe('type=book');
		expect(serialize({ tags: ['Islam'] })).toBe('tag=Islam');
	});

	it('serializes multiple values as repeated params (one entry per value)', () => {
		expect(serialize({ tags: ['a', 'b', 'c'] })).toBe('tag=a&tag=b&tag=c');
	});

	it('maps every dimension to its param name', () => {
		const query = serialize({
			types: ['book'],
			tags: ['t1'],
			languages: ['French'],
			authors: ['A. Author'],
			countries: ['Benin'],
			projects: ['P1']
		});
		expect(query).toBe(
			'type=book&tag=t1&language=French&author=A.+Author&country=Benin&project=P1'
		);
	});

	it('serializes the year range as year_min/year_max', () => {
		expect(serialize({ yearRange: { min: 2010, max: 2020 } })).toBe('year_min=2010&year_max=2020');
	});

	it('serializes the search term as q, and only when it holds something', () => {
		expect(serialize({}, 'islam')).toBe('q=islam');
		expect(serialize({}, '')).toBe('');
		expect(serialize({}, '   ')).toBe('');
		expect(serialize({ types: ['book'] }, 'islam')).toBe('type=book&q=islam');
	});

	it('never serializes a page number', () => {
		// The page is a position in the list the filters define, not a filter.
		expect(serialize({ types: ['book'] }, 'islam')).not.toContain('page');
	});

	it('URL-encodes values that need it', () => {
		const query = serialize({ tags: ['Côte d’Ivoire & more'] });
		const parsed = new URLSearchParams(query);
		expect(parsed.getAll('tag')).toEqual(['Côte d’Ivoire & more']);
	});
});

describe('parseArrayFilterParam', () => {
	it('returns an empty array when the param is absent', () => {
		expect(parseArrayFilterParam(new URLSearchParams(''), 'tag')).toEqual([]);
	});

	it('reads a single entry verbatim', () => {
		expect(parseArrayFilterParam(new URLSearchParams('tag=Islam'), 'tag')).toEqual(['Islam']);
	});

	it('reads repeated entries in order', () => {
		expect(parseArrayFilterParam(new URLSearchParams('tag=a&tag=b'), 'tag')).toEqual(['a', 'b']);
	});

	it('does not split a single entry containing commas (values may contain commas)', () => {
		const params = new URLSearchParams(
			'project=' + encodeURIComponent("Islam's 'Peripheries': DH, Algorithmic Analysis")
		);
		expect(parseArrayFilterParam(params, 'project')).toEqual([
			"Islam's 'Peripheries': DH, Algorithmic Analysis"
		]);
	});

	it('drops empty entries (malformed ?tag=&tag=a)', () => {
		expect(parseArrayFilterParam(new URLSearchParams('tag=&tag=a&tag='), 'tag')).toEqual(['a']);
	});

	it('drops repeated entries', () => {
		const params = new URLSearchParams('tag=Islam&tag=Togo&tag=Islam');
		expect(parseArrayFilterParam(params, 'tag')).toEqual(['Islam', 'Togo']);
	});
});

describe('canonicalizeFacetValues', () => {
	const vocabulary = ['Islam', 'Côte d’Ivoire', 'book', 'Data visualisation', 'Data Visualisation'];

	it('keeps exact matches', () => {
		expect(canonicalizeFacetValues(['Islam', 'book'], vocabulary)).toEqual(['Islam', 'book']);
	});

	it('folds case, accents and apostrophes onto the vocabulary spelling', () => {
		expect(canonicalizeFacetValues(['islam'], vocabulary)).toEqual(['Islam']);
		expect(canonicalizeFacetValues(['Book'], vocabulary)).toEqual(['book']);
		expect(canonicalizeFacetValues(["cote d'ivoire"], vocabulary)).toEqual(['Côte d’Ivoire']);
		expect(canonicalizeFacetValues(['Côte d’Ivoire'], vocabulary)).toEqual(['Côte d’Ivoire']);
	});

	it('drops values the vocabulary does not hold', () => {
		expect(canonicalizeFacetValues(['NONEXISTENT', 'Islam'], vocabulary)).toEqual(['Islam']);
		expect(canonicalizeFacetValues(['Islam'], [])).toEqual([]);
	});

	it('collapses values that fold to the same option', () => {
		expect(canonicalizeFacetValues(['Islam', 'islam', 'ISLAM'], vocabulary)).toEqual(['Islam']);
	});

	it('lets each of two options that fold alike match itself exactly', () => {
		expect(canonicalizeFacetValues(['Data Visualisation'], vocabulary)).toEqual([
			'Data Visualisation'
		]);
		expect(canonicalizeFacetValues(['data visualisation'], vocabulary)).toEqual([
			'Data visualisation'
		]);
	});
});

describe('parseSearchParam', () => {
	it('returns an empty string when q is absent or empty', () => {
		expect(parseSearchParam(new URLSearchParams(''))).toBe('');
		expect(parseSearchParam(new URLSearchParams('q='))).toBe('');
		expect(parseSearchParam(new URLSearchParams('q=%20%20'))).toBe('');
	});

	it('reads the term back, trimmed', () => {
		expect(parseSearchParam(new URLSearchParams('q=islam'))).toBe('islam');
		expect(parseSearchParam(new URLSearchParams('q=+islam+'))).toBe('islam');
	});

	it('round-trips a term with spaces and punctuation', () => {
		const query = serialize({}, 'Côte d’Ivoire & Islam');
		expect(parseSearchParam(new URLSearchParams(query))).toBe('Côte d’Ivoire & Islam');
	});
});

describe('parseYearRangeParams', () => {
	it('parses a valid pair', () => {
		expect(parseYearRangeParams('2010', '2020')).toEqual({ min: 2010, max: 2020 });
	});

	it('returns null when both bounds are missing or empty', () => {
		expect(parseYearRangeParams(null, null)).toBeNull();
		expect(parseYearRangeParams('', '')).toBeNull();
		expect(parseYearRangeParams('abc', 'xyz')).toBeNull();
	});

	it('reads a lone bound as an open-ended range', () => {
		expect(parseYearRangeParams('2010', null)).toEqual({ min: 2010, max: Infinity });
		expect(parseYearRangeParams(null, '2020')).toEqual({ min: -Infinity, max: 2020 });
		expect(parseYearRangeParams('', '2020')).toEqual({ min: -Infinity, max: 2020 });
	});

	it('treats a non-numeric bound as absent', () => {
		expect(parseYearRangeParams('abc', '2020')).toEqual({ min: -Infinity, max: 2020 });
		expect(parseYearRangeParams('2010', 'xyz')).toEqual({ min: 2010, max: Infinity });
	});

	it('tolerates numeric strings with trailing junk like parseInt does', () => {
		// Documents existing behaviour: parseInt('2010abc') === 2010.
		expect(parseYearRangeParams('2010abc', '2020')).toEqual({ min: 2010, max: 2020 });
	});
});

describe('round-trip serialization', () => {
	it('serialize -> parse restores the active filters', () => {
		const filters: UrlSyncableFilters = {
			types: ['book', 'article'],
			tags: ['Islam, politics', 'Benin'],
			languages: ['French'],
			authors: ['Frédérick Madore'],
			countries: ['Côte d’Ivoire'],
			projects: ["Islam's 'Peripheries': DH, Algorithmic Analysis"],
			yearRange: { min: 2005, max: 2024 }
		};
		expect(parseQuery(serialize(filters))).toEqual(filters);
	});

	it('an open-ended range goes back out as its one bound', () => {
		expect(serialize({ yearRange: { min: 2018, max: Infinity } })).toBe('year_min=2018');
		expect(serialize({ yearRange: { min: -Infinity, max: 2015 } })).toBe('year_max=2015');
		expect(parseQuery('year_max=2015')).toEqual({ yearRange: { min: -Infinity, max: 2015 } });
	});

	it('empty filters round-trip to empty filters', () => {
		expect(parseQuery(serialize({}))).toEqual({});
	});
});

describe('arrayValuesEqual', () => {
	it('is order-insensitive', () => {
		expect(arrayValuesEqual(['a', 'b'], ['b', 'a'])).toBe(true);
	});

	it('treats undefined as empty', () => {
		expect(arrayValuesEqual(undefined, [])).toBe(true);
		expect(arrayValuesEqual(undefined, undefined)).toBe(true);
		expect(arrayValuesEqual(undefined, ['a'])).toBe(false);
	});

	it('detects differing values and lengths', () => {
		expect(arrayValuesEqual(['a'], ['b'])).toBe(false);
		expect(arrayValuesEqual(['a'], ['a', 'a'])).toBe(false);
	});

	it('does not mutate its inputs', () => {
		const a = ['b', 'a'];
		const b = ['a', 'b'];
		arrayValuesEqual(a, b);
		expect(a).toEqual(['b', 'a']);
		expect(b).toEqual(['a', 'b']);
	});
});

describe('yearRangesEqual', () => {
	it('compares by value', () => {
		expect(yearRangesEqual({ min: 1, max: 2 }, { min: 1, max: 2 })).toBe(true);
		expect(yearRangesEqual({ min: 1, max: 2 }, { min: 1, max: 3 })).toBe(false);
	});

	it('treats null and undefined as the same absent range', () => {
		expect(yearRangesEqual(null, undefined)).toBe(true);
		expect(yearRangesEqual(null, null)).toBe(true);
		expect(yearRangesEqual({ min: 1, max: 2 }, null)).toBe(false);
	});

	it('tells an open lower bound from an open upper one', () => {
		expect(yearRangesEqual({ min: 1, max: Infinity }, { min: 1, max: Infinity })).toBe(true);
		expect(yearRangesEqual({ min: -Infinity, max: 1 }, { min: 1, max: Infinity })).toBe(false);
		expect(yearRangesEqual({ min: 1, max: Infinity }, { min: 1, max: 2 })).toBe(false);
	});
});

describe('sort in the URL', () => {
	it('serializes a non-default sort after the filters and the search', () => {
		expect(serialize({ types: ['book'] }, 'islam', 'citations')).toBe(
			'type=book&q=islam&sort=citations'
		);
		expect(serialize({}, '', 'title')).toBe('sort=title');
		expect(serialize({}, '', '')).toBe('');
	});

	it('reads a known sort, folding case, and falls back on anything else', () => {
		const options = ['date', 'title', 'citations'] as const;
		const read = (query: string) => parseSortParam(new URLSearchParams(query), options, 'date');
		expect(read('sort=citations')).toBe('citations');
		expect(read('sort=Title')).toBe('title');
		expect(read('sort=popularity')).toBe('date');
		expect(read('sort=')).toBe('date');
		expect(read('')).toBe('date');
	});
});

describe('retired spellings in shared links', () => {
	const alias = foldedAliasLookup({
		AI: 'Artificial Intelligence',
		OCR: 'Optical Character Recognition'
	});
	const vocabulary = ['Artificial Intelligence', 'Islam'];

	it('maps an alias exactly and fold-insensitively, passing anything else through', () => {
		expect(alias('AI')).toBe('Artificial Intelligence');
		expect(alias('ai')).toBe('Artificial Intelligence');
		expect(alias(' Ocr ')).toBe('Optical Character Recognition');
		expect(alias('Islam')).toBe('Islam');
		expect(alias('toString')).toBe('toString');
	});

	it('lets an old ?tag=AI link select the renamed value', () => {
		expect(canonicalizeFacetValues(['AI', 'islam'], vocabulary, alias)).toEqual([
			'Artificial Intelligence',
			'Islam'
		]);
		expect(canonicalizeFacetValues(['ai', 'Artificial intelligence'], vocabulary, alias)).toEqual([
			'Artificial Intelligence'
		]);
		expect(canonicalizeFacetValues(['AI'], vocabulary)).toEqual([]);
	});
});

describe('parseDimensionParam', () => {
	it('reads a dimension under its parameter and any legacy one, once each', () => {
		const params = new URLSearchParams('cited=A&project=B&project=A');
		expect(
			parseDimensionParam(params, { key: 'cited', param: 'cited', legacyParams: ['project'] })
		).toEqual(['A', 'B']);
	});

	it('writes only the current parameter back', () => {
		expect(
			serializeFiltersToQuery({ cited: ['A'] }, [
				{ key: 'cited', param: 'cited', legacyParams: ['project'] }
			])
		).toBe('cited=A');
	});

	it('keeps the order the page declares its dimensions in', () => {
		expect(
			serializeFiltersToQuery({ access: ['Open access'], types: ['book'] }, [
				{ key: 'types', param: 'type' },
				{ key: 'access', param: 'access' }
			])
		).toBe('type=book&access=Open+access');
	});
});
