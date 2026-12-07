// sync-teaching-to-vault.mjs
// Generate Obsidian notes for the teaching record from the site's typed data in
// src/lib/data/teaching/: one note per course, one per guest lecture, and a hub
// (`Enseignement.md`) that lists them with the talks given as teaching, whose
// notes the talks sync already writes under Université/Communications/.
// Re-runnable: regenerates only the marked block, preserving anything the user
// adds below it (preparation, materials, feedback), and never overwrites a
// manual note that has no marker.
//
// Notes are matched to records by their `slug` frontmatter key, as the talks
// sync matches them. A course's slug is its site id; a guest lecture has no id,
// so its slug is `guest-lecture-<dateISO>`, which a retitled lecture keeps. A
// note with no `slug` is found by its filename once, and the key is written in.
//
// Field ownership, as in the other syncs:
//   owned  — the marked block, and `title`, `year`, `date`, `slug`, `website_url`
//   seeded — everything else, written once at creation and never again
//
//   node scripts/vault/sync-teaching-to-vault.mjs           # dry run (prints plan)
//   node scripts/vault/sync-teaching-to-vault.mjs --write   # write to the vault
//
// Requires OBSIDIAN_VAULT. There is no default: this file is committed to a
// public repository, and a hardcoded fallback would publish a local path.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SITE_ORIGIN } from '../lib/structured-data.mjs';
import {
	BEGIN,
	END,
	vaultRoot,
	loadModule,
	noteIndexByKey,
	pathTaken,
	createClaims,
	readFrontmatter,
	sanitizeFilename,
	yamlStr,
	setFrontmatterKeys,
	spliceGenerated,
	createNote
} from '../lib/vault-sync-lib.mjs';
import { loadTalks, noteName, planTalkNotes } from '../lib/vault-notes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(SITE_ROOT, 'src/lib/data/teaching');

const VAULT = vaultRoot();
const OUT_DIR = path.join(VAULT, 'Université/Enseignement');
const COURSES = 'Courses';
const LECTURES = 'Guest lectures';
const HUB = path.join(OUT_DIR, 'Enseignement.md');

const WRITE = process.argv.includes('--write');
const SITE = SITE_ORIGIN;
const COURSES_URL = `${SITE}/teaching`;
const LECTURES_URL = `${SITE}/teaching/guest-lectures`;
/** A site-relative file (a syllabus) as an absolute address. */
const siteFile = (p) => (/^https?:\/\//.test(p) ? p : `${SITE}/${String(p).replace(/^\/+/, '')}`);
const lectureSlug = (l) => `guest-lecture-${l.dateISO}`;
/** The first year of "2013-2018", for ordering. */
const startYear = (y) => Number.parseInt(String(y), 10) || 0;
/** A wikilink label: brackets would close the link early, a pipe would split it. */
const label = (t) => String(t).replace(/\[/g, '(').replace(/\]/g, ')').replace(/\|/g, '/');

// ---- records ---------------------------------------------------------------

async function loadTeaching() {
	const courses = [];
	for (const name of readdirSync(DATA_DIR)) {
		if (!name.endsWith('.ts') || name === 'index.ts' || name.endsWith('.test.ts')) continue;
		if (name === 'guest-lectures.ts') continue;
		const record = await loadModule(path.join(DATA_DIR, name));
		if (record?.id && record.title) courses.push(record);
	}
	const lectures = (await loadModule(path.join(DATA_DIR, 'guest-lectures.ts'))) || [];
	courses.sort((a, b) => startYear(b.year) - startYear(a.year) || a.title.localeCompare(b.title));
	lectures.sort((a, b) => b.dateISO.localeCompare(a.dateISO));
	return { courses, lectures };
}

// ---- rendering -------------------------------------------------------------

function courseFrontmatter(c) {
	const L = ['---', 'type: teaching', 'teaching_type: course'];
	L.push(`title: ${yamlStr(c.title)}`);
	L.push(`year: ${yamlStr(c.year)}`);
	if (c.period) L.push(`period: ${yamlStr(c.period)}`);
	L.push(`institution: ${yamlStr(c.institution)}`);
	L.push(`level: ${c.level}`);
	if (c.sections) L.push(`sections: ${yamlStr(c.sections)}`);
	if (c.syllabusUrl) L.push(`syllabus: ${siteFile(c.syllabusUrl)}`);
	L.push('tags: [teaching]');
	L.push('source: website');
	L.push(`slug: ${c.id}`);
	L.push(`website_url: ${COURSES_URL}`);
	L.push('---');
	return L.join('\n');
}

function courseGenerated(c) {
	const L = [BEGIN, `# ${c.title}`, ''];
	const meta = [c.period || c.year, c.institution, c.level, c.sections].filter(Boolean);
	L.push(`> [!info] Course · ${meta.join(' · ')}`);
	L.push('> Part of [[Enseignement]]');
	L.push('');
	if (c.description) L.push('## Description', '', c.description.trim(), '');
	const urls = [];
	if (c.syllabusUrl) urls.push(`[Syllabus (PDF)](${siteFile(c.syllabusUrl)})`);
	urls.push(`[Website](${COURSES_URL})`);
	L.push('## Links', urls.join(' · '), '');
	L.push(
		`*Generated from the website record (\`${c.id}\`). Edits below the marker are preserved on re-sync.*`
	);
	L.push(END);
	return L.join('\n');
}

function lectureFrontmatter(l) {
	const L = ['---', 'type: teaching', 'teaching_type: guest-lecture'];
	L.push(`title: ${yamlStr(l.title)}`);
	L.push(`date: ${l.dateISO}`);
	L.push(`year: ${yamlStr(l.year)}`);
	L.push(`course: ${yamlStr(l.course)}`);
	L.push(`institution: ${yamlStr(l.institution)}`);
	L.push(`level: ${l.level}`);
	if (l.format) L.push(`format: ${yamlStr(l.format)}`);
	L.push('tags: [teaching]');
	L.push('source: website');
	L.push(`slug: ${lectureSlug(l)}`);
	L.push(`website_url: ${LECTURES_URL}`);
	L.push('---');
	return L.join('\n');
}

function lectureGenerated(l) {
	const L = [BEGIN, `# ${l.title}`, ''];
	L.push(`> [!info] Guest lecture · ${l.date} · ${l.institution}`);
	L.push(`> Course: ${l.course} (${l.level})`);
	if (l.format) L.push(`> Format: ${l.format}`);
	L.push('> Part of [[Enseignement]]');
	L.push('');
	L.push('## Links', `[Website](${LECTURES_URL})`, '');
	L.push(
		`*Generated from the website record (\`${lectureSlug(l)}\`). Edits below the marker are preserved on re-sync.*`
	);
	L.push(END);
	return L.join('\n');
}

const HUB_FRONTMATTER = ['---', 'type: index', 'tags:', '  - index', '---'].join('\n');

function hubGenerated({ courses, lectures, talks }, names) {
	const L = [BEGIN, '# Enseignement — Teaching', ''];
	L.push(
		"The teaching record from [Frédérick's website](https://www.frederickmadore.com/teaching): courses, guest lectures and talks given as teaching. Generated by `npm run sync:teaching` in the website repo; notes on preparation, materials and feedback go below the marker in each note. Part of [[Université/Université|Université]]."
	);
	L.push('', `## Courses (${courses.length})`, '');
	for (const c of courses) {
		const link = names.get(c.id) ? `[[${names.get(c.id)}|${label(c.title)}]]` : c.title;
		L.push(`- ${link} — ${[c.period || c.year, c.institution, c.level].join(' · ')}`);
	}
	// Guest lectures and talks given as teaching, one chronology, as /teaching prints them.
	const rows = [
		...lectures.map((l) => ({
			date: l.dateISO,
			name: names.get(lectureSlug(l)),
			title: l.title,
			course: l.course,
			institution: l.institution,
			kind: ''
		})),
		...talks.map(({ c, note }) => ({
			date: c.dateISO || String(c.year),
			name: note,
			title: c.title,
			course: c.teaching.course || c.conference,
			institution: c.teaching.institution,
			kind: ' (talk)'
		}))
	].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
	L.push('', `## Guest lectures and teaching talks (${rows.length})`, '');
	for (const r of rows) {
		const link = r.name ? `[[${r.name}|${label(r.title)}]]` : r.title;
		const where = [r.course, r.institution].filter(Boolean).join(', ');
		L.push(`- ${r.date} · ${link}${r.kind} — ${where}`);
	}
	L.push('', '*Generated from the website. Edits below the marker are preserved on re-sync.*');
	L.push(END);
	return L.join('\n');
}

// ---- planning --------------------------------------------------------------

/** slug → { file, status }, as `planTalkNotes` plans talks. */
function planNotes(entries, bySlug) {
	const claim = createClaims();
	const notes = new Map();
	for (const { slug, folder, year, title } of entries) {
		const existing = bySlug.get(slug);
		if (existing) {
			notes.set(slug, { file: existing, status: 'existing' });
			continue;
		}
		const file = path.join(OUT_DIR, folder, `${year} ${sanitizeFilename(title)}`.trim() + '.md');
		if (pathTaken(file)) {
			const raw = readFileSync(file, 'utf8');
			const status = readFrontmatter(raw).slug
				? 'conflict'
				: raw.includes(BEGIN)
					? 'adopted'
					: 'manual';
			notes.set(slug, { file, status });
		} else {
			notes.set(slug, { file, status: claim(file) ? 'new' : 'conflict' });
		}
	}
	return notes;
}

// ---- main ------------------------------------------------------------------

const { courses, lectures } = await loadTeaching();
const entries = [
	...courses.map((c) => ({
		slug: c.id,
		folder: COURSES,
		year: c.year,
		title: c.title,
		frontmatter: () => courseFrontmatter(c),
		generated: () => courseGenerated(c),
		owned: { title: yamlStr(c.title), year: yamlStr(c.year), website_url: COURSES_URL }
	})),
	...lectures.map((l) => ({
		slug: lectureSlug(l),
		folder: LECTURES,
		year: l.year,
		title: l.title,
		frontmatter: () => lectureFrontmatter(l),
		generated: () => lectureGenerated(l),
		owned: {
			title: yamlStr(l.title),
			date: l.dateISO,
			year: yamlStr(l.year),
			website_url: LECTURES_URL
		}
	}))
];

const bySlug = noteIndexByKey(OUT_DIR, 'slug');
const notes = planNotes(entries, bySlug);
const stats = { created: 0, updated: 0, unchanged: 0, skipped: 0, conflict: 0 };
const conflicts = [];
const adopted = [];

/** Write one note's update or creation; returns the action taken. */
function apply(target, status, frontmatter, generated, owned, label) {
	if (status === 'manual') return 'skipped';
	if (status === 'conflict') {
		conflicts.push(`${path.relative(VAULT, target)} ← ${label}`);
		return 'conflict';
	}
	if (status === 'existing' || status === 'adopted') {
		const existing = readFileSync(target, 'utf8');
		const spliced = spliceGenerated(existing, generated);
		if (spliced === null) return 'skipped';
		const content = setFrontmatterKeys(spliced, owned);
		if (status === 'adopted') adopted.push(`${label}  ←  ${path.relative(VAULT, target)}`);
		if (content === existing) return 'unchanged';
		if (WRITE) writeFileSync(target, content, 'utf8');
		return 'updated';
	}
	const content = `${frontmatter}\n\n${generated}\n\n## My notes\n`;
	if (WRITE && !createNote(target, content)) {
		conflicts.push(`${path.relative(VAULT, target)} ← ${label}`);
		return 'conflict';
	}
	return 'created';
}

const names = new Map();
for (const e of entries) {
	const note = notes.get(e.slug);
	const action = apply(
		note.file,
		note.status,
		e.frontmatter(),
		e.generated(),
		{ ...e.owned, slug: e.slug },
		`slug: ${e.slug}`
	);
	stats[action]++;
	if (action === 'created' || action === 'updated' || action === 'unchanged')
		names.set(e.slug, path.basename(note.file, '.md'));
	if (action !== 'unchanged')
		console.log(`${action.padEnd(9)} ${path.relative(OUT_DIR, note.file)}`);
}

// Talks given as teaching keep their notes under Communications/; the hub links them.
const allTalks = await loadTalks(SITE_ROOT);
const talkNotes = planTalkNotes(VAULT, allTalks).notes;
const talks = allTalks
	.filter(({ c }) => c.teaching)
	.map(({ c }) => ({ c, note: noteName(talkNotes.get(c.id)) }));

const hubStatus = pathTaken(HUB)
	? readFileSync(HUB, 'utf8').includes(BEGIN)
		? 'existing'
		: 'manual'
	: 'new';
const hubAction = apply(
	HUB,
	hubStatus,
	HUB_FRONTMATTER,
	hubGenerated({ courses, lectures, talks }, names),
	{},
	'hub'
);
stats[hubAction]++;
if (hubAction !== 'unchanged') console.log(`${hubAction.padEnd(9)} ${path.relative(OUT_DIR, HUB)}`);

// Notes that claim a record the site no longer has: a retitled course id or a redated lecture.
const known = new Set(entries.map((e) => e.slug));
const orphans = [...bySlug.entries()]
	.filter(
		([slug, file]) =>
			!known.has(slug) && readFrontmatter(readFileSync(file, 'utf8')).source === 'website'
	)
	.map(([slug, file]) => `${path.relative(VAULT, file)} → slug: ${slug}`);

console.log('\n--- summary ---');
console.log(
	`courses: ${courses.length}  guest lectures: ${lectures.length}  talks given as teaching: ${talks.length}`
);
console.log(
	`created: ${stats.created}  updated: ${stats.updated}  unchanged: ${stats.unchanged}  skipped(manual): ${stats.skipped}  conflict: ${stats.conflict}`
);
if (conflicts.length) {
	console.log('\nnot written, the path is taken (left untouched):');
	for (const c of conflicts) console.log(`  ${c}`);
}
if (adopted.length) {
	console.log('\nmatched by filename (slug written in), review these:');
	for (const a of adopted) console.log(`  ${a}`);
}
if (orphans.length) {
	console.log('\nvault notes pointing at a teaching record the site no longer has:');
	for (const o of orphans) console.log(`  ${o}`);
}
console.log(WRITE ? '\nWROTE to vault.' : '\nDRY RUN — re-run with --write to apply.');
