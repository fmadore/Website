import { describe, expect, it } from 'vitest';
import { allGrants } from '#lib/data/grants/index.ts';
import { allPublications } from '#lib/data/publications/index.ts';
import type { Grant } from '#lib/types/grant.ts';
import { formatGrantAmount, projectFunder, projectGrants, publicationGrants } from './grants';

const grant = (id: string, dateISOStart: string, extra: Partial<Grant> = {}): Grant => ({
	id,
	title: id,
	funder: 'A Foundation',
	project: 'P',
	startYear: Number(dateISOStart.slice(0, 4)),
	dateRangeString: dateISOStart.slice(0, 4),
	dateISOStart,
	...extra
});

const fundedBy = (
	publication: { project?: string; date?: string; dateISO?: string },
	grants: Grant[]
) =>
	publicationGrants({ date: '', dateISO: '', ...publication }, grants).map((record) => record.id);

describe('formatGrantAmount', () => {
	it('prints the figure in its own currency, without decimals', () => {
		expect(formatGrantAmount({ amount: 317690, currency: 'EUR' })).toBe('€317,690');
		expect(formatGrantAmount({ amount: 140000, currency: 'CAD' })).toBe('CA$140,000');
	});

	it('assumes euros, and prints nothing for a grant without an amount', () => {
		expect(formatGrantAmount({ amount: 5000 })).toBe('€5,000');
		expect(formatGrantAmount({ currency: 'EUR' })).toBeUndefined();
		expect(formatGrantAmount(undefined)).toBeUndefined();
	});
});

describe('projectGrants and projectFunder', () => {
	const grants = [
		grant('older', '2018-01-01', { funder: 'Older' }),
		grant('newer', '2023-01-01', { funder: 'Newer' }),
		grant('other', '2025-01-01', { project: 'Q' })
	];

	it('takes the project’s own grants, newest first', () => {
		expect(projectGrants({ projectName: 'P' }, grants).map(({ id }) => id)).toEqual([
			'newer',
			'older'
		]);
	});

	it('names the recorded funder before the headline grant’s', () => {
		expect(projectFunder({ projectName: 'P' }, grants)).toBe('Newer');
		expect(projectFunder({ projectName: 'P', funder: 'Stated' }, grants)).toBe('Stated');
		expect(projectFunder({ projectName: 'None' }, grants)).toBeUndefined();
	});
});

describe('publicationGrants', () => {
	const autumn = grant('autumn-2025', '2025-09-01');

	it('drops a grant that began after the work appeared', () => {
		expect(fundedBy({ project: 'P', dateISO: '2025-08-31' }, [autumn])).toEqual([]);
		expect(fundedBy({ project: 'P', dateISO: '2025-09-01' }, [autumn])).toEqual(['autumn-2025']);
	});

	it('compares at the coarser precision of the two dates', () => {
		expect(fundedBy({ project: 'P', dateISO: '2025' }, [autumn])).toEqual(['autumn-2025']);
		expect(fundedBy({ project: 'P', dateISO: '2025-09' }, [autumn])).toEqual(['autumn-2025']);
		expect(fundedBy({ project: 'P', dateISO: '2025-08' }, [autumn])).toEqual([]);
		expect(fundedBy({ project: 'P', dateISO: '2024' }, [autumn])).toEqual([]);
		expect(fundedBy({ project: 'P', dateISO: '2025-03-01' }, [grant('year', '2025')])).toEqual([
			'year'
		]);
	});

	it('reads only the year of a forthcoming work', () => {
		const forthcoming = { project: 'P', date: 'Forthcoming', dateISO: '2025-01-01' };
		expect(fundedBy(forthcoming, [autumn])).toEqual(['autumn-2025']);
		expect(fundedBy(forthcoming, [grant('later', '2026-01-01')])).toEqual([]);
	});

	it('keeps to awarded grants of the same project', () => {
		const work = { project: 'P', dateISO: '2026' };
		expect(fundedBy(work, [grant('other', '2020-01-01', { project: 'Q' })])).toEqual([]);
		expect(fundedBy(work, [grant('refused', '2020-01-01', { status: 'Turned Down' })])).toEqual([]);
		expect(fundedBy(work, [grant('won', '2020-01-01', { status: 'Awarded' })])).toEqual(['won']);
		expect(fundedBy({ dateISO: '2026' }, [autumn])).toEqual([]);
	});

	it('credits no record on the site to a grant that began in a later year', () => {
		for (const publication of allPublications) {
			for (const funding of publicationGrants(publication, allGrants)) {
				expect(funding.startYear, publication.id).toBeLessThanOrEqual(publication.year);
			}
		}
	});

	it('names no later grant on the IWAC collection article and launch report', () => {
		for (const id of ['islam-burkina-faso-collection-2021', 'madore-2024-launch-iwac']) {
			const publication = allPublications.find((record) => record.id === id)!;
			const ids = publicationGrants(publication, allGrants).map((funding) => funding.id);
			expect(ids).not.toContain('volkswagen-2025');
			expect(ids).not.toContain('point-sud-2026');
		}
	});
});
