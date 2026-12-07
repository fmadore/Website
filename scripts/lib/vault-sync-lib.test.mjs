import { expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
	walkData,
	loadModule,
	createClaims,
	createNote,
	pathTaken,
	setFrontmatterKeys,
	htmlToMarkdown,
	splitYears,
	sameDate
} from './vault-sync-lib.mjs';

it('htmlToMarkdown reads an internal link written with resolve() in route prose', () => {
	const html =
		"<p>Validation in <a href={resolve('digital-humanities/kalamu')}>Kalamu</a> and " +
		'<a href="https://example.org" target="_blank">elsewhere<span class="sr-only">&nbsp;(opens in new tab)</span></a>.</p>';
	expect(htmlToMarkdown(html)).toBe(
		'Validation in [Kalamu](/digital-humanities/kalamu) and [elsewhere](https://example.org).'
	);
});

it('setFrontmatterKeys removes a key set to null, continuation lines included', () => {
	const note = [
		'---',
		'title: "A"',
		'authors:',
		'  - "One"',
		'  - "Two"',
		'openalex: W1',
		'year: 2020',
		'---',
		'body',
		''
	].join('\n');
	expect(setFrontmatterKeys(note, { authors: null, openalex: null, wikidata: null })).toBe(
		['---', 'title: "A"', 'year: 2020', '---', 'body', ''].join('\n')
	);
	expect(setFrontmatterKeys('body\n', { openalex: null })).toBe('body\n');
});

it('createNote writes a new note but never replaces an existing one', () => {
	const dir = mkdtempSync(path.join(tmpdir(), 'vault-lib-'));
	try {
		const file = path.join(dir, 'Records', 'note.md');
		expect(pathTaken(file)).toBe(false);
		expect(createNote(file, 'first')).toBe(true);
		expect(createNote(file, 'second')).toBe(false);
		expect(readFileSync(file, 'utf8')).toBe('first');
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

it('createClaims refuses a taken path and a second claim on one path, ignoring case', () => {
	const dir = mkdtempSync(path.join(tmpdir(), 'vault-lib-'));
	try {
		writeFileSync(path.join(dir, 'taken.md'), 'mine');
		const claim = createClaims();
		expect(claim(path.join(dir, 'taken.md'))).toBe(false);
		expect(claim(path.join(dir, 'Free.md'))).toBe(true);
		expect(claim(path.join(dir, 'free.md'))).toBe(false);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

it('loads communication records without importing CV or summary views', async () => {
	const files = walkData(path.resolve('src/lib/data/communications'));
	expect(files.length).toBeGreaterThan(0);
	expect(files.some((file) => path.basename(file) === 'cv.ts')).toBe(false);
	const records = await Promise.all(files.map(loadModule));
	expect(records.every((record) => typeof record.id === 'string')).toBe(true);
	expect(records.some((record) => record.id === 'serveurs-mcp-glam-africains-stias-2026')).toBe(
		true
	);
});

it('splitYears reads an open range, a span and a single year', () => {
	expect(splitYears('2023-')).toEqual(['2023', null]);
	expect(splitYears('2025–2027')).toEqual(['2025', '2027']);
	expect(splitYears('2026')).toEqual(['2026', '2026']);
	expect(splitYears('')).toEqual([null, null]);
});

it('sameDate compares a note date at the precision the site gives', () => {
	expect(sameDate('2026-10-01', '2026')).toBe(true);
	expect(sameDate('2026', '2026')).toBe(true);
	expect(sameDate('', null)).toBe(true);
	expect(sameDate('2024', '2023')).toBe(false);
	expect(sameDate('2026', null)).toBe(false);
	expect(sameDate('', '2026')).toBe(false);
});
