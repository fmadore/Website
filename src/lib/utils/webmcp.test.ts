import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CV_SECTIONS, DH_PROJECT_GROUPS, type ApiItem, type CvPayload } from '#lib/apiContract.ts';
import { author, website } from '#lib/data/siteConfig.ts';
import { citationFor } from '#lib/utils/apiCitation.ts';
import { WEBMCP_TOOL_NAMES, WEBMCP_UI_TOOLS } from '#lib/utils/webmcpToolNames.ts';
import { GET as activitiesApi } from '../../routes/api/activities.json/+server';
import { GET as communicationsApi } from '../../routes/api/communications.json/+server';
import { GET as cvApi } from '../../routes/api/cv.json/+server';
import { GET as dhApi } from '../../routes/api/digital-humanities.json/+server';
import { GET as publicationsApi } from '../../routes/api/publications.json/+server';
import { GET as researchApi } from '../../routes/api/research.json/+server';
import { registerWebMcp, type WebMcpOptions, type WebMcpTool } from './webmcp';

/**
 * The tools run against the real API documents: each `/api/*.json` request is
 * answered by that route's own handler, so a renamed field or a dropped record
 * breaks these tests exactly as it would break an agent.
 */
const ROUTES = {
	publications: publicationsApi,
	communications: communicationsApi,
	activities: activitiesApi,
	research: researchApi,
	'digital-humanities': dhApi,
	cv: cvApi
} as const;
type Document = keyof typeof ROUTES;

const respond = (name: Document) => ROUTES[name]({} as never) as Promise<Response>;

const apiFetch = vi.fn(async (input: RequestInfo | URL) => {
	const name = /^\/api\/([a-z-]+)\.json$/.exec(String(input))?.[1];
	if (!name || !(name in ROUTES)) return new Response('Not found', { status: 404 });
	return respond(name as Document);
}) as unknown as typeof globalThis.fetch;

const docs = {} as Record<Exclude<Document, 'cv'>, ApiItem[]> & { cv: CvPayload };
beforeAll(async () => {
	for (const name of Object.keys(ROUTES) as Document[]) {
		const payload = await (await respond(name)).json();
		(docs as Record<string, unknown>)[name] = name === 'cv' ? payload : payload.items;
	}
});

afterEach(() => {
	vi.unstubAllGlobals();
});

/** Stub a WebMCP runtime and register the site's tools against it. */
function register(
	registerTool: (
		tool: WebMcpTool,
		options: { signal: AbortSignal }
	) => Promise<void> = async () => {},
	options: WebMcpOptions = { fetch: apiFetch, navigate: async () => {} }
) {
	const tools = new Map<string, WebMcpTool>();
	const spy = vi.fn((tool: WebMcpTool, opts: { signal: AbortSignal }) => {
		tools.set(tool.name, tool);
		return registerTool(tool, opts);
	});
	vi.stubGlobal('document', { modelContext: { registerTool: spy } });
	const cleanup = registerWebMcp(options);
	return { tools, spy, cleanup };
}

/** Call a tool and return its result, which the browser would JSON-serialise. */
async function call<T = Record<string, unknown>>(
	tools: Map<string, WebMcpTool>,
	name: string,
	args: unknown = {}
): Promise<T> {
	const tool = tools.get(name);
	expect(tool, name).toBeDefined();
	const result = await tool!.execute(args);
	// What the runtime does with it: a JSON-serialisable value, nothing else.
	expect(JSON.parse(JSON.stringify(result))).toEqual(result);
	return result as T;
}

/** A call expected to succeed: no `error` key. */
async function ok<T = Record<string, unknown>>(
	tools: Map<string, WebMcpTool>,
	name: string,
	args: unknown = {}
): Promise<T> {
	const result = await call<T & { error?: string }>(tools, name, args);
	expect(result.error, `${name} ${JSON.stringify(args)}`).toBeUndefined();
	return result;
}

/** A call expected to fail: an `{ error }` result, never a rejection. */
async function fails(tools: Map<string, WebMcpTool>, name: string, args: unknown = {}) {
	const result = await call<{ error?: string }>(tools, name, args);
	expect(typeof result.error, `${name} ${JSON.stringify(args)}`).toBe('string');
	return result.error!;
}

interface SearchPage {
	total: number;
	count: number;
	offset: number;
	items: { id: string; type?: string; year?: number; url?: string }[];
	has_more: boolean;
	next_offset?: number;
	hint?: string;
}

describe('registerWebMcp', () => {
	it('is a no-op without a WebMCP runtime', () => {
		vi.stubGlobal('document', {});
		expect(() => registerWebMcp()()).not.toThrow();
		vi.stubGlobal('document', { modelContext: {} });
		expect(() => registerWebMcp()()).not.toThrow();
	});

	it('registers the published tool list, in order', () => {
		const { spy } = register();
		expect(spy.mock.calls.map(([tool]) => tool.name)).toEqual([...WEBMCP_TOOL_NAMES]);
	});

	it('registers the UI tool only when it can navigate', () => {
		const { tools } = register(undefined, { fetch: apiFetch });
		for (const name of WEBMCP_UI_TOOLS) expect(tools.has(name)).toBe(false);
		expect(tools.size).toBe(WEBMCP_TOOL_NAMES.length - WEBMCP_UI_TOOLS.length);
	});

	it('describes every tool within the WebMCP and Chrome limits', () => {
		const { tools } = register();
		for (const tool of tools.values()) {
			// Spec: 1–128 of [A-Za-z0-9_.-]. Chrome's guidance: at most 30.
			expect(tool.name).toMatch(/^[A-Za-z0-9_.-]{1,30}$/);
			expect(tool.title.length, tool.name).toBeGreaterThan(0);
			expect(tool.description.length, tool.name).toBeLessThanOrEqual(500);
			expect(tool.inputSchema).toMatchObject({ type: 'object', additionalProperties: false });
			for (const [key, property] of Object.entries(tool.inputSchema.properties)) {
				const description = String(property.description ?? '');
				expect(description.length, `${tool.name}.${key}`).toBeGreaterThan(0);
				expect(description.length, `${tool.name}.${key}`).toBeLessThanOrEqual(150);
			}
			for (const key of tool.inputSchema.required ?? []) {
				expect(tool.inputSchema.properties).toHaveProperty(key);
			}
		}
	});

	it('annotates every data tool read-only and the UI tool as not', () => {
		const { tools } = register();
		for (const tool of tools.values()) {
			const ui = WEBMCP_UI_TOOLS.includes(tool.name);
			expect(tool.annotations.readOnlyHint, tool.name).toBe(!ui);
			expect(tool.annotations.consequentialHint ?? false, tool.name).toBe(false);
		}
	});

	it('handles rejected promises and aborts all registrations on cleanup', async () => {
		const aborted = vi.fn();
		const { tools, cleanup } = register(async (tool, { signal }) => {
			signal.addEventListener('abort', () => aborted(), { once: true });
			if (tool.name === 'search_publications') throw new Error('refused');
		});
		await Promise.resolve();
		expect(tools.size).toBe(WEBMCP_TOOL_NAMES.length);
		expect(aborted).not.toHaveBeenCalled();
		cleanup();
		cleanup();
		expect(aborted).toHaveBeenCalledTimes(WEBMCP_TOOL_NAMES.length);
	});

	it('aborts pending registrations when disposed before they settle', async () => {
		let finish!: () => void;
		const pending = new Promise<void>((resolve) => {
			finish = resolve;
		});
		const { spy, cleanup } = register(() => pending);
		cleanup();
		finish();
		await pending;
		for (const [, options] of spy.mock.calls) expect(options.signal.aborted).toBe(true);
	});

	it('continues after a synchronous registration failure', () => {
		const { spy, cleanup } = register(() => {
			throw new Error('unavailable');
		});
		expect(spy).toHaveBeenCalledTimes(WEBMCP_TOOL_NAMES.length);
		expect(cleanup).not.toThrow();
	});
});

describe('input handling', () => {
	it('accepts arguments sent as a JSON string, as Chrome did before 155', async () => {
		const { tools } = register();
		const page = await ok<SearchPage>(tools, 'search_publications', '{"limit":2}');
		expect(page.count).toBe(2);
	});

	it('answers a malformed argument with what to send instead', async () => {
		const { tools } = register();
		expect(await fails(tools, 'search_publications', '{not json')).toContain('JSON object');
		expect(await fails(tools, 'search_publications', { type: 'novel' })).toContain('book');
		expect(await fails(tools, 'search_publications', { query: 42 })).toContain('string');
		expect(await fails(tools, 'search_publications', { year_from: 2.5 })).toContain('whole number');
		expect(await fails(tools, 'search_publications', { year_from: 2024, year_to: 2020 })).toContain(
			'on or before'
		);
	});

	it('reports an unreachable API as a result, not a rejection', async () => {
		const down = vi.fn(async () => new Response('down', { status: 503 }));
		const { tools } = register(undefined, { fetch: down as unknown as typeof fetch });
		expect(await fails(tools, 'search_publications')).toContain('HTTP 503');
	});
});

describe('publication tools', () => {
	it('filters by exact type and an inclusive year range, newest first', async () => {
		const { tools } = register();
		const article = docs.publications.find((pub) => pub.type === 'article')!;
		const page = await ok<SearchPage>(tools, 'search_publications', {
			type: 'article',
			year_from: article.year,
			year_to: article.year,
			limit: 50
		});
		const expected = docs.publications.filter(
			(pub) => pub.type === 'article' && pub.year === article.year
		);
		expect(page.items.map((row) => row.id)).toEqual(expected.map((pub) => pub.id));
		for (const row of page.items) {
			expect(row.type).toBe('article');
			expect(row.url).toBe(`${website.url}/publications/${row.id}`);
		}
	});

	it('matches a query against the title', async () => {
		const { tools } = register();
		// The newest work whose title no other work's title contains: an edited
		// volume's title may be shared by, or be the main title of, a special
		// issue, and then either may come first.
		const titles = docs.publications.map((pub) => pub.title!.toLowerCase());
		const target = docs.publications.find((pub, i) => {
			const own = pub.title!.toLowerCase();
			return titles.every((title, j) => j === i || !title.includes(own));
		})!;
		const page = await ok<SearchPage>(tools, 'search_publications', {
			query: `  ${target.title!.toUpperCase()} `
		});
		expect(page.items[0]?.id).toBe(target.id);
	});

	it('pages by limit and offset, clamping the limit to 1–50 and defaulting it to 10', async () => {
		const { tools } = register();
		const total = docs.publications.length;
		const first = await ok<SearchPage>(tools, 'search_publications');
		expect(first).toMatchObject({ total, count: Math.min(10, total), offset: 0 });
		expect(first.next_offset).toBe(10);
		const second = await ok<SearchPage>(tools, 'search_publications', { offset: 10, limit: 5 });
		expect(second.items.map((row) => row.id)).toEqual(
			docs.publications.slice(10, 15).map((pub) => pub.id)
		);
		expect((await ok<SearchPage>(tools, 'search_publications', { limit: -5 })).count).toBe(1);
		expect((await ok<SearchPage>(tools, 'search_publications', { limit: 500 })).count).toBe(
			Math.min(50, total)
		);
	});

	it('says how to widen a search that matches nothing', async () => {
		const { tools } = register();
		const page = await ok<SearchPage>(tools, 'search_publications', { query: 'zzqx-no-such' });
		expect(page.total).toBe(0);
		expect(page.hint).toMatch(/fewer words/);
	});

	it('returns the API record, and a recoverable error for a missing or unknown id', async () => {
		const { tools } = register();
		const pub = docs.publications.find((item) => item.abstract)!;
		expect(await ok(tools, 'get_publication', { id: pub.id })).toEqual(pub);
		expect(await fails(tools, 'get_publication')).toContain('search_publications');
		expect(await fails(tools, 'get_publication', { id: 'no-such-publication' })).toContain(
			'no-such-publication'
		);
		expect(await fails(tools, 'get_publication', { id: pub.id.slice(0, -2) })).toContain(pub.id);
	});

	it('filters by a project under the title the project list shows', async () => {
		const { tools } = register();
		const count = async (project: string) =>
			(await ok<SearchPage>(tools, 'search_publications', { project })).total;
		expect(await count('Digital Humanities and Artificial Intelligence in African Studies')).toBe(
			await count('Digital Humanities and AI in African Studies')
		);
		expect(await count('dh-ai-african-studies')).toBeGreaterThan(0);
	});

	it('finds a tag by its acronym, and not by letters inside another', async () => {
		const { tools } = register();
		const tagged = (tag: string) =>
			docs.publications.filter((pub) => (pub.tags as string[] | undefined)?.includes(tag));
		const expected = tagged('Artificial Intelligence');
		expect(expected.length).toBeGreaterThan(0);
		const page = await ok<SearchPage>(tools, 'search_publications', { tag: 'AI', limit: 50 });
		expect(page.items.map((row) => row.id)).toEqual(expected.map((pub) => pub.id));
	});

	it('cites in both of the site’s formats', async () => {
		const { tools } = register();
		for (const pub of docs.publications) {
			const bibtex = await ok<{ citation: string }>(tools, 'get_citation', { id: pub.id });
			expect(bibtex).toEqual({ id: pub.id, style: 'bibtex', citation: citationFor(pub, 'bibtex') });
			expect(bibtex.citation).toMatch(/^@\w+\{/);
		}
		const pub = docs.publications[0]!;
		const reference = await ok<{ citation: string }>(tools, 'get_citation', {
			id: pub.id,
			style: 'reference'
		});
		expect(reference.citation).toBe(citationFor(pub, 'reference'));
		expect(await fails(tools, 'get_citation', { id: pub.id, style: 'apa' })).toContain(
			'bibtex, reference'
		);
	});
});

describe('talk and activity tools', () => {
	it('searches talks by exact type, with site URLs', async () => {
		const { tools } = register();
		const page = await ok<SearchPage>(tools, 'search_communications', {
			type: 'conference',
			limit: 50
		});
		const expected = docs.communications.filter((comm) => comm.type === 'conference');
		expect(page.total).toBe(expected.length);
		expect(page.items.map((row) => row.id)).toEqual(expected.slice(0, 50).map((c) => c.id));
		for (const row of page.items) {
			expect(row.url).toBe(`${website.url}/communications/${row.id}`);
		}
	});

	it('matches a talk by its venue and returns its record', async () => {
		const { tools } = register();
		const talk = docs.communications.find((comm) => comm.conference)!;
		const page = await ok<SearchPage>(tools, 'search_communications', {
			query: String(talk.conference),
			limit: 50
		});
		expect(page.items.map((row) => row.id)).toContain(talk.id);
		expect(await ok(tools, 'get_communication', { id: talk.id })).toEqual(talk);
		expect(await fails(tools, 'get_communication', { id: 42 })).toContain('string');
	});

	it('filters the activity log by a kind of entry, and names the kinds', async () => {
		const { tools } = register();
		const type = docs.activities.find((item) => item.type)!.type!;
		const expected = docs.activities.filter((item) => item.type === type);
		const page = await ok<SearchPage>(tools, 'search_activities', { type, limit: 50 });
		expect(page.total).toBe(expected.length);
		expect(await fails(tools, 'search_activities', { type: 'talk' })).toContain(String(type));
	});

	it('searches activity bodies and returns the full entry', async () => {
		const { tools } = register();
		const entry = docs.activities.find((item) => typeof item.content === 'string')!;
		const word = String(entry.title)
			.split(/\s+/)
			.find((w) => w.length > 6)!;
		const page = await ok<SearchPage>(tools, 'search_activities', { query: word, limit: 50 });
		expect(page.items.map((row) => row.id)).toContain(entry.id);
		const record = await ok<ApiItem>(tools, 'get_activity', { id: entry.id });
		expect(record.content).toBe(entry.content);
	});
});

describe('project and CV tools', () => {
	it('lists research projects without their narratives, each at a real route', async () => {
		const { tools } = register();
		const list = await ok<{ count: number; items: ApiItem[] }>(tools, 'list_research_projects');
		expect(list.items.map((p) => p.id)).toEqual(docs.research.map((p) => p.id));
		for (const project of list.items) {
			expect(project).not.toHaveProperty('body');
			expect(project.url).toBe(`${website.url}/research/${project.id}`);
			const route = new URL(`../../routes/research/${project.id}/+page.svelte`, import.meta.url);
			expect(existsSync(fileURLToPath(route)), project.id).toBe(true);
		}
		const full = docs.research.find((p) => p.body)!;
		expect(list.items.find((p) => p.id === full.id)?.bodyChars).toBe(String(full.body).length);
		expect(await ok(tools, 'get_research_project', { id: full.id })).toEqual(full);
	});

	it('lists digital humanities projects compactly and returns each in full', async () => {
		const { tools } = register();
		const list = await ok<{ items: ApiItem[] }>(tools, 'list_dh_projects');
		expect(list.items.map((p) => p.id)).toEqual(docs['digital-humanities'].map((p) => p.id));
		for (const project of list.items) {
			expect(project).not.toHaveProperty('description');
			expect(project).not.toHaveProperty('embeddableContent');
		}
		const project = docs['digital-humanities'][0]!;
		expect(await ok(tools, 'get_dh_project', { id: project.id })).toEqual(project);
	});

	it('lists one group of the digital humanities dataset on request', async () => {
		const { tools } = register();
		const all = docs['digital-humanities'];
		for (const group of DH_PROJECT_GROUPS) {
			const list = await ok<{ count: number; items: ApiItem[] }>(tools, 'list_dh_projects', {
				group
			});
			const expected = all.filter((p) => p.group === group).map((p) => p.id);
			expect(expected.length, group).toBeGreaterThan(0);
			expect(list.items.map((p) => p.id)).toEqual(expected);
		}
		for (const app of all.filter((p) => p.group === 'software')) {
			expect(app.application, app.id).toBeDefined();
		}
		expect(await fails(tools, 'list_dh_projects', { group: 'apps' })).toMatch(/project, software/);
	});

	it('gives the person and section sizes by default, and one section on request', async () => {
		const { tools } = register();
		const overview = await ok<{ person: unknown; sections: Record<string, number> }>(
			tools,
			'get_cv'
		);
		expect(overview.person).toEqual(docs.cv.person);
		expect(Object.keys(overview.sections)).toEqual([...CV_SECTIONS]);
		expect(Object.keys(docs.cv.sections)).toEqual([...CV_SECTIONS]);
		const grants = await ok<{ entries: unknown[] }>(tools, 'get_cv', { section: 'grants' });
		expect(grants.entries).toEqual(docs.cv.sections.grants);
		expect(overview.sections.grants).toBe(grants.entries.length);
		// Teaching is the one section grouped into lists of its own.
		const teaching = docs.cv.sections.teaching as Record<string, unknown[]>;
		const taught = Object.values(teaching).reduce((sum, list) => sum + list.length, 0);
		expect(taught).toBeGreaterThan(0);
		expect(overview.sections.teaching).toBe(taught);
		expect(await fails(tools, 'get_cv', { section: 'hobbies' })).toContain('grants');
	});
});

describe('show_publications', () => {
	it('opens the index with the canonical facet values in the URL', async () => {
		const navigate = vi.fn(async () => {});
		const { tools } = register(undefined, { fetch: apiFetch, navigate });
		const pub = docs.publications.find(
			(item) => Array.isArray(item.tags) && item.tags.length > 0 && item.year
		)!;
		const tag = String((pub.tags as string[])[0]);
		const result = await ok<{ shown: string }>(tools, 'show_publications', {
			query: 'islam',
			tag: tag.toLowerCase(),
			type: pub.type,
			year_from: pub.year
		});
		const years = docs.publications.map((item) => item.year!).filter(Boolean);
		const expected = new URLSearchParams({
			type: String(pub.type),
			tag,
			year_min: String(pub.year),
			year_max: String(Math.max(...years)),
			q: 'islam'
		});
		expect(navigate).toHaveBeenCalledWith(`/publications?${expected}`);
		expect(result.shown).toBe(`${website.url}/publications?${expected}`);
	});

	it('opens the unfiltered index when given nothing', async () => {
		const navigate = vi.fn(async () => {});
		const { tools } = register(undefined, { fetch: apiFetch, navigate });
		await ok(tools, 'show_publications');
		expect(navigate).toHaveBeenCalledWith('/publications');
	});

	it('takes a co-author and a sort, as the index does', async () => {
		const navigate = vi.fn(async () => {});
		const { tools } = register(undefined, { fetch: apiFetch, navigate });
		const coAuthored = docs.publications.find(
			(item) =>
				Array.isArray(item.authors) &&
				(item.authors as string[]).some((name) => name !== author.name)
		)!;
		const name = (coAuthored.authors as string[]).find((n) => n !== author.name)!;
		const result = await ok<{ shown: string; filters: Record<string, unknown> }>(
			tools,
			'show_publications',
			{ author: name.toUpperCase(), sort: 'citations' }
		);
		const expected = new URLSearchParams({ author: name, sort: 'citations' });
		expect(navigate).toHaveBeenCalledWith(`/publications?${expected}`);
		expect(result.filters).toMatchObject({ authors: [name], sort: 'citations' });

		await ok(tools, 'show_publications', { sort: 'date' });
		expect(navigate).toHaveBeenLastCalledWith('/publications');
		expect(await fails(tools, 'show_publications', { sort: 'popularity' })).toContain('citations');
		expect(await fails(tools, 'show_publications', { author: author.name })).toContain('co-author');
	});

	it('names the values that exist instead of opening an empty view', async () => {
		const navigate = vi.fn(async () => {});
		const { tools } = register(undefined, { fetch: apiFetch, navigate });
		const error = await fails(tools, 'show_publications', { country: 'Atlantis' });
		expect(error).toContain('Atlantis');
		expect(error).toContain('Benin');
		const years = docs.publications.map((item) => item.year!).filter(Boolean);
		for (const range of [{ year_from: 2150 }, { year_to: 1950 }]) {
			const outside = await fails(tools, 'show_publications', range);
			expect(outside).toContain(String(Math.min(...years)));
			expect(outside).toContain(String(Math.max(...years)));
		}
		expect(navigate).not.toHaveBeenCalled();
	});

	it('takes a project by its title or id, and a tag by its acronym', async () => {
		const navigate = vi.fn(async (_path: string) => {});
		const { tools } = register(undefined, { fetch: apiFetch, navigate });
		const filed = new Set(docs.publications.flatMap((pub) => pub.project as string | string[]));
		const projects = docs.research.filter((project) => filed.has(String(project.projectName)));
		expect(projects.length).toBeGreaterThan(0);
		for (const project of projects) {
			for (const name of [project.id, project.title, project.projectName]) {
				await ok(tools, 'show_publications', { project: name });
				const [path] = navigate.mock.lastCall!;
				expect(new URLSearchParams(path.split('?')[1]).getAll('project'), String(name)).toEqual([
					project.projectName
				]);
			}
		}
		await ok(tools, 'show_publications', { tag: 'ai' });
		expect(navigate).toHaveBeenLastCalledWith('/publications?tag=Artificial+Intelligence');
	});
});

describe('output schemas and cancellation', () => {
	it('gives every tool an output schema that admits its result and an error', () => {
		const { tools } = register();
		for (const tool of tools.values()) {
			const branches = (tool.outputSchema as { anyOf?: Array<Record<string, unknown>> }).anyOf;
			expect(branches, tool.name).toHaveLength(2);
			expect(branches?.[1], tool.name).toMatchObject({ required: ['error'] });
		}
	});

	it('marks the publication record as carrying other authors’ words', () => {
		const { tools } = register();
		expect(tools.get('get_publication')?.annotations.untrustedContentHint).toBe(true);
		expect(tools.get('search_publications')?.annotations.untrustedContentHint).toBeUndefined();
	});

	it('settles a cancelled call at once, by rejecting', async () => {
		const never = vi.fn(() => new Promise<Response>(() => {})) as unknown as typeof fetch;
		const { tools } = register(undefined, { fetch: never });
		const controller = new AbortController();
		const pending = tools.get('search_publications')!.execute({}, { signal: controller.signal });
		controller.abort(new Error('cancelled'));
		await expect(pending).rejects.toThrow('cancelled');
	});

	it('never navigates for a call cancelled before its document arrives', async () => {
		let deliver!: () => void;
		const gate = new Promise<void>((resolve) => {
			deliver = resolve;
		});
		const slow = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
			await gate;
			return apiFetch(input, init);
		}) as unknown as typeof fetch;
		const navigate = vi.fn(async () => {});
		const { tools } = register(undefined, { fetch: slow, navigate });
		const controller = new AbortController();
		const pending = tools.get('show_publications')!.execute({}, { signal: controller.signal });
		controller.abort(new Error('cancelled'));
		await expect(pending).rejects.toThrow('cancelled');
		deliver();
		await vi.waitFor(() => expect(slow).toHaveBeenCalled());
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(navigate).not.toHaveBeenCalled();
	});

	it('does not start a call cancelled before it was made', async () => {
		const navigate = vi.fn(async () => {});
		const { tools } = register(undefined, { fetch: apiFetch, navigate });
		const pending = tools
			.get('show_publications')!
			.execute({}, { signal: AbortSignal.abort(new Error('too late')) });
		await expect(pending).rejects.toThrow('too late');
		expect(navigate).not.toHaveBeenCalled();
	});
});

describe('published fields the tools reach', () => {
	it('publishes consulting as a CV section', async () => {
		const { tools } = register();
		const consulting = await ok<{ entries: Array<{ organization: string }> }>(tools, 'get_cv', {
			section: 'consulting'
		});
		expect(consulting.entries).toEqual(docs.cv.sections.consulting);
		expect(consulting.entries.length).toBeGreaterThan(0);
	});

	it('orders the courses newest first, as the CV does', () => {
		const { courses } = docs.cv.sections.teaching as { courses: Array<{ year: string }> };
		const starts = courses.map((course) => parseInt(course.year, 10));
		expect(starts).toEqual([...starts].sort((a, b) => b - a));
	});

	it('carries open access, Wikidata and the quoted citation passages on publications', () => {
		expect(docs.publications.some((item) => item.openAccess === true)).toBe(true);
		expect(docs.publications.some((item) => /^Q\d+$/.test(String(item.wikidataId)))).toBe(true);
		const withContexts = docs.publications.filter((item) => item.citationContexts);
		expect(withContexts.length).toBeGreaterThan(0);
		for (const item of withContexts) {
			const cited = item.citedBy as Array<{ context?: { status: string; passages?: unknown[] } }>;
			const read = cited.filter((entry) => entry.context);
			expect(read.length, item.id).toBeGreaterThan(0);
			for (const entry of read) {
				expect(['quoted', 'bibliography-only', 'unread']).toContain(entry.context!.status);
				if (entry.context!.status === 'quoted')
					expect(entry.context!.passages?.length, item.id).toBeGreaterThan(0);
			}
		}
	});

	it('names the host, course and level of a talk given as teaching', () => {
		const taught = docs.communications.filter((item) => item.teaching);
		expect(taught.length).toBeGreaterThan(0);
		for (const talk of taught)
			expect((talk.teaching as { institution?: string }).institution, talk.id).toBeTruthy();
	});
});
