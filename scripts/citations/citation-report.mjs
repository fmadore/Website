/**
 * The citation watcher's report: everything `check-citations.mjs` found, as the
 * Markdown document the workflow posts as a GitHub issue body.
 *
 * Pure (findings in, text out), so the wording, the escaping and above all the
 * verdict on the first line can be tested without reaching any of the services.
 *
 * Every string that reaches it from one of those services goes through
 * `flatten` first (see `citation-text.mjs` for why) and then through one of the
 * escapers here, chosen by where in the document it lands: a TypeScript
 * literal, Markdown prose, or a link target.
 */
import { cleanTitle, flatten } from '../lib/citation-text.mjs';
import { markdownHref } from './citation-discovery.mjs';
import { normWorkId } from './openalex-coverage.mjs';

/**
 * Escape a string for a single-quoted TypeScript literal.
 *
 * The backslash has to be doubled *first*. Escaping only the quote turns a
 * title ending in a backslash into `'…\'`, whose closing quote is now itself
 * escaped — the literal runs on into the following line and the pasted block
 * no longer parses.
 */
export const esc = (s) => flatten(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** Defuse the Markdown actives, for text rendered as prose rather than code. */
export const md = (s) => flatten(s).replace(/[\\`*_[\]<>#|]/g, (ch) => `\\${ch}`);

/**
 * Only what genuinely looks like a DOI URL reaches a data file. OpenAlex
 * always spells this `https://doi.org/10.…`; anything else is dropped rather
 * than pasted into the repository on trust.
 */
export const safeDoiUrl = (raw) => {
	const s = String(raw ?? '').trim();
	return /^https:\/\/doi\.org\/10\.\d{4,9}\/[^\s"'<>\\]+$/i.test(s) ? s : undefined;
};

/** `[text](url)` when the URL survives validation, plain text when it does not. */
const link = (text, url) => {
	const href = markdownHref(url);
	return href ? `[${md(text)}](${href})` : md(text);
};

/** `[W123](https://openalex.org/W123)`: the record a finding is about, one click away. */
const workLink = (work) => {
	const id = normWorkId(work.id);
	return id ? `[${id}](https://openalex.org/${id})` : 'an OpenAlex record with no id';
};

const fileOf = (publication) => `\`${publication.file.replace(/\\/g, '/')}\``;

/** Whom OpenAlex files a work under: the names, and the author records behind them. */
const filedUnder = (work) => {
	const names = (work.authorships ?? [])
		.map(({ author }) => {
			if (!author?.display_name) return null;
			const id = String(author.id ?? '')
				.split('/')
				.pop();
			return id ? `${author.display_name} (${id})` : author.display_name;
		})
		.filter(Boolean);
	if (names.length === 0) return 'no author';
	const shown = names.slice(0, 6).join(', ');
	return names.length > 6 ? `${shown} and ${names.length - 6} more` : shown;
};

const citations = (work) => {
	const n = Number(work.cited_by_count) || 0;
	return `${n} citation${n === 1 ? '' : 's'}`;
};

const SOURCE_LABELS = { books: 'Google Books', hal: 'HAL' };

/**
 * Whether anything here needs the author: what opens the issue, and what keeps
 * it open.
 *
 * A failed lookup counts, of every kind: "nothing found" from a source that did
 * not answer is not a clean result. Two lists do not, because nothing done in
 * this repository can empty them: the publications OpenAlex does not index, and
 * those it files under someone else, which only OpenAlex can correct. Both are
 * printed all the same.
 */
export function hasFindings({
	newCitations,
	missing,
	toRecord,
	stale,
	freshWorks,
	freshMentions,
	wikidataUnknown,
	wikidataUnlinked,
	lookupErrors,
	discoveryErrors,
	wikidataErrors
}) {
	return [
		newCitations,
		missing,
		toRecord,
		stale,
		freshWorks,
		freshMentions,
		wikidataUnknown,
		wikidataUnlinked,
		lookupErrors,
		discoveryErrors,
		wikidataErrors
	].some((list) => list.length > 0);
}

/**
 * Render the whole report. `findings` are the lists `hasFindings` reads plus
 * `unattributed` and `unindexed` (null when a failed lookup makes that list a
 * guess); `totals` is what the closing section counts.
 */
export function renderCitationReport({ orcid, openAlexAuthor, findings, totals }) {
	const {
		newCitations,
		missing,
		unattributed,
		toRecord,
		stale,
		freshWorks,
		freshMentions,
		wikidataUnknown,
		wikidataUnlinked,
		lookupErrors,
		discoveryErrors,
		wikidataErrors,
		unindexed
	} = findings;

	const lines = [];
	const totalNew = newCitations.reduce((n, e) => n + e.citing.length, 0);

	if (totalNew) {
		lines.push(
			`## ${totalNew} new citation${totalNew === 1 ? '' : 's'}`,
			'',
			'Present in OpenAlex, absent from the `citedBy` array of the matching data file. Each block is ready to paste.',
			''
		);
		for (const { publication, citing } of newCitations) {
			lines.push(`### ${publication.record.title}`, '', fileOf(publication), '');
			lines.push('```ts');
			for (const c of citing) {
				lines.push('{');
				lines.push(`\tauthors: [${c.authors.map((a) => `'${esc(a)}'`).join(', ')}],`);
				lines.push(`\tyear: ${Number(c.year) || 'undefined'},`);
				lines.push(`\ttitle: '${esc(c.title)}',`);
				if (c.source) lines.push(`\tsource: '${esc(c.source)}',`);
				const url = safeDoiUrl(c.url);
				if (url) lines.push(`\turl: '${esc(url)}'`);
				lines.push('},');
			}
			lines.push('```', '');
		}
	}

	if (missing.length) {
		lines.push(
			`## ${missing.length} work${missing.length === 1 ? '' : 's'} not on the site`,
			'',
			'Filed under the ORCID or the OpenAlex author record but with no matching file in `src/lib/data/publications/`. Some will be duplicates or records of reviews rather than new work — verify before adding.',
			''
		);
		for (const w of missing) {
			const url = safeDoiUrl(w.doi);
			const doi = url ? ` — ${md(url)}` : '';
			const year = Number(w.publication_year) || 'n.d.';
			lines.push(`- **${year}** · ${md(cleanTitle(w.title))}${doi} _(${md(w.type)})_`);
		}
		lines.push('');
	}

	if (unattributed.length) {
		lines.push(
			`## ${unattributed.length} publication${unattributed.length === 1 ? '' : 's'} OpenAlex does not file under the author`,
			'',
			`For reference; these do not keep this issue open. Found through the site's own DOI or \`openAlexId\`, but under neither ORCID ${orcid} nor author record ${openAlexAuthor}. Their citations are still followed above; what is wrong is the attribution, which only OpenAlex can correct. Until it does, these works are missing from the author's OpenAlex profile and from everything built on it.`,
			''
		);
		for (const { publication, works } of unattributed) {
			lines.push(`- **${md(publication.record.title)}** — ${fileOf(publication)}`);
			for (const work of works) {
				lines.push(`  · ${workLink(work)}, filed under ${md(filedUnder(work))}`);
			}
		}
		lines.push('');
	}

	if (toRecord.length) {
		lines.push(
			`## ${toRecord.length} OpenAlex id${toRecord.length === 1 ? '' : 's'} to record`,
			'',
			"Publications with no DOI of their own — none at all, or one they share with other publications on the site (a volume's on its chapters, an issue's on the pieces in it) — so OpenAlex could only be matched to them by title. A title is the weakest key there is: edit one here and the match is gone. Add the line to the data file and the work is matched on its id from then on.",
			''
		);
		for (const { publication, works } of toRecord) {
			const [best, ...others] = works;
			lines.push(`### ${md(publication.record.title)}`, '', fileOf(publication), '');
			lines.push('```ts', `openAlexId: '${normWorkId(best.id)}',`, '```', '');
			if (others.length) {
				const listed = others.map((w) => `${workLink(w)} (${citations(w)})`).join(', ');
				lines.push(
					`OpenAlex also matches ${listed}: a duplicate record, or a work of the same title. The id above, ${workLink(best)}, carries the most citations (${citations(best)}); the others are still followed while their titles match.`,
					''
				);
			}
		}
	}

	if (stale.length) {
		lines.push(
			`## ${stale.length} recorded OpenAlex id${stale.length === 1 ? '' : 's'} that no longer resolve${stale.length === 1 ? 's' : ''}`,
			'',
			'OpenAlex retires an id when it merges a duplicate record into another. Find the work on openalex.org again and replace the `openAlexId` in the data file.',
			''
		);
		for (const { publication, id, malformed } of stale) {
			const why = malformed ? 'is not an OpenAlex work id' : 'was not returned';
			lines.push(
				`- **${md(publication.record.title)}** — ${fileOf(publication)} · ${md(id)} ${why}`
			);
		}
		lines.push('');
	}

	if (freshWorks.length) {
		lines.push(
			`## ${freshWorks.length} lead${freshWorks.length === 1 ? '' : 's'} from full-text search`,
			'',
			'Works whose text names the author, found by searching Google Books and HAL rather than by following the citation graph — so this is where monographs, theses and francophone grey literature turn up, and also where bibliography name-checks and false positives do. **Verify before recording.** Unlike the blocks above these are not ready to paste: a full-text hit does not say which publication it cites, and that is the one thing a `citedBy` entry has to get right.',
			'',
			'Record a real citation in the `citedBy` array of the work it cites and it stops appearing here. For anything that is not a citation, paste its key into `scripts/citations/citation-discovery-ack.json`.',
			''
		);
		for (const hit of freshWorks) {
			const year = hit.year ?? 'n.d.';
			const authors = hit.authors.length ? ` — ${md(hit.authors.slice(0, 4).join(', '))}` : '';
			const where = hit.container ? ` _(${md(hit.container)})_` : '';
			lines.push(`- **${year}** · ${link(hit.title, hit.url)}${authors}${where}`);
			lines.push(`  · ${SOURCE_LABELS[hit.source] ?? hit.source}`);
			if (hit.doi) lines.push(`  · \`${md(hit.doi)}\``);
			if (hit.snippet) lines.push(`  > ${md(hit.snippet)}`);
			lines.push(`  · dismiss with \`"${md(hit.key)}": "not a citation"\``);
		}
		lines.push('');
	}

	if (freshMentions.length) {
		lines.push(
			`## ${freshMentions.length} Wikipedia article${freshMentions.length === 1 ? '' : 's'} naming the author`,
			'',
			'Found with CirrusSearch `insource:`, which matches the wikitext, so these are usually citation templates in a reference list. Verify what is actually being cited, then record it in the `citedBy` array of that work — with the article URL as `url`, which is what marks it as recorded — and it stops appearing here. An article that names the author without citing him is not a citation: dismiss it in `scripts/citations/citation-discovery-ack.json`.',
			''
		);
		for (const hit of freshMentions) {
			lines.push(`- \`${hit.lang}\` · ${link(hit.title, hit.url)}`);
			if (hit.snippet) lines.push(`  > ${md(hit.snippet)}`);
			lines.push(
				`  · not a citation? dismiss with \`"${md(hit.key)}": "names but does not cite"\``
			);
		}
		lines.push('');
	}

	if (wikidataUnknown.length) {
		lines.push(
			`## ${wikidataUnknown.length} citation${wikidataUnknown.length === 1 ? '' : 's'} on Wikidata not on the site`,
			'',
			'Items that cite a publication (`cites work`, P2860) and that no `citedBy` entry records by its `wikidataId`. Verify the citation, then add the entry with `wikidataId` set to the item and it stops appearing here. A link that is wrong belongs on Wikidata, not here; anything else that should not be listed can be dismissed in `scripts/citations/citation-discovery-ack.json`.',
			''
		);
		for (const hit of wikidataUnknown) {
			const year = hit.year ?? 'n.d.';
			const title = hit.title ? md(hit.title) : '_untitled item_';
			lines.push(
				`- **${year}** · ${title} — [${hit.qid}](https://www.wikidata.org/wiki/${hit.qid}), citing ${hit.cites.map((r) => md(r.title)).join('; ')}`
			);
			lines.push(`  · not to be listed? dismiss with \`"${hit.key}": "…"\``);
		}
		lines.push('');
	}

	if (wikidataUnlinked.length) {
		lines.push(
			`## ${wikidataUnlinked.length} recorded citation${wikidataUnlinked.length === 1 ? '' : 's'} Wikidata lacks`,
			'',
			'`citedBy` entries whose `wikidataId` item does not cite the publication. Add the `cites work` (P2860) link with the wikicite skill, or correct the QID.',
			''
		);
		for (const { record, file, citing } of wikidataUnlinked)
			lines.push(
				`- ${md(citing.title)} ([${citing.wikidataId}](https://www.wikidata.org/wiki/${citing.wikidataId})) → ${md(record.title)} ([${record.wikidataId}](https://www.wikidata.org/wiki/${record.wikidataId})) — ${fileOf({ file })}`
			);
		lines.push('');
	}

	if (lookupErrors.length || discoveryErrors.length || wikidataErrors.length) {
		lines.push('## Incomplete run', '');
		if (lookupErrors.length) {
			// The list of unindexed publications is withheld only when a route that
			// could have found one failed, not when a citation query did.
			const withheld = unindexed
				? ''
				: ', and the list of publications not in OpenAlex is withheld rather than guessed at';
			lines.push(
				`These OpenAlex lookups failed, so the sections above lack whatever only they would have found${withheld}.`,
				''
			);
			for (const e of lookupErrors) lines.push(`- **${md(e.label)}** — ${md(e.message)}`);
			lines.push('');
		}
		if (discoveryErrors.length) {
			lines.push(
				'These sources could not be reached, so the discovery sections above are missing whatever they would have contributed. Nothing else in this report is affected.',
				''
			);
			for (const e of discoveryErrors) lines.push(`- **${md(e.label)}** — ${md(e.message)}`);
			lines.push('');
		}
		if (wikidataErrors.length) {
			lines.push(
				'These Wikidata endpoints could not be reached, so the Wikidata sections above lack what they hold, and recorded citations are not checked against them.',
				''
			);
			for (const e of wikidataErrors) lines.push(`- **${md(e.label)}** — ${md(e.message)}`);
			lines.push('');
		}
	}

	const found = hasFindings(findings);
	if (!found) {
		const attribution = unattributed.length ? '' : ' and filed under the author';
		lines.push(
			`Nothing new. Every OpenAlex citation is recorded, every indexed work is on the site${attribution}, and no full-text source turned up an unacknowledged lead.`,
			''
		);
	}

	// Reference, not a finding: most of these will never be indexed, and a list
	// that can never empty must not hold the issue open.
	if (unindexed?.length) {
		lines.push(
			`## ${unindexed.length} publication${unindexed.length === 1 ? '' : 's'} not in OpenAlex`,
			'',
			'For reference; these do not keep this issue open. No route found them: not the author, not a DOI, not a recorded id, not a title. Blog posts, special issues and much francophone work are often never indexed. If one is in OpenAlex under another title, record its `openAlexId` and it is followed from then on.',
			''
		);
		const byYear = (a, b) => (Number(b.record.year) || 0) - (Number(a.record.year) || 0);
		for (const publication of [...unindexed].sort(byYear)) {
			const year = Number(publication.record.year) || 'n.d.';
			lines.push(`- **${year}** · ${md(publication.record.title)} — ${fileOf(publication)}`);
		}
		lines.push('');
	}

	// A count is null when its lookup failed or was not asked for.
	const { works, publications, matched, routes, wikidata } = totals;
	const totalCitations = works.reduce((n, w) => n + (Number(w.cited_by_count) || 0), 0);
	const routeCounts = [
		`${routes.orcid} under the ORCID`,
		`${routes.author ?? 'n/a'} under author record ${openAlexAuthor}`,
		`${routes.dois ?? 'n/a'} of the site's ${routes.siteDois} DOIs`,
		`${routes.ids ?? 'n/a'} of its ${routes.siteIds} recorded ids`
	];
	lines.push(
		'## Totals',
		'',
		`- ${works.length} works found in OpenAlex, cited ${totalCitations} times: ${routeCounts.join(', ')}`,
		`- ${publications} publications on the site, ${matched} of them found in OpenAlex`,
		`- ${wikidata.withQid} of the ${wikidata.entries} recorded citations name their Wikidata item${wikidata.links === null ? '' : `; Wikidata holds ${wikidata.links} citation links to the site's publications`}`,
		'',
		'_OpenAlex indexes fewer citations than Google Scholar, so these counts are a floor — which is what the full-text sources are there to raise._',
		''
	);

	// A machine-readable verdict for the workflow's triage step, which otherwise
	// has to guess at the shape of the headings above and silently stops opening
	// issues the day one of them is reworded.
	return `<!-- citation-watch: ${found ? 'findings' : 'clean'} -->\n${lines.join('\n')}`;
}
