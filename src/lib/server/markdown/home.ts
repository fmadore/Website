/**
 * `/index.md`: the home page's Markdown twin — the nameplate, the prose read
 * from the page's own markup, the latest entries in the log, and a way into
 * every other twin.
 */
import { author, address, contact, socialLinks } from '#lib/data/siteConfig.ts';
import { activitiesByDate } from '#lib/data/activities/index.ts';
import { allPublications } from '#lib/data/publications/index.ts';
import { allCommunications } from '#lib/data/communications/index.ts';
import { bullets, document, entries, fields, inline, link, section } from './markdown';
import { markdownUrl, SITE } from './site';
import { pageProseMarkdown } from './svelteProse';

/** How many log entries the twin lists (the HTML rail shows four). */
const LATEST_ACTIVITIES = 5;

export function homeMarkdown(): string {
	const latest = activitiesByDate.slice(0, LATEST_ACTIVITIES);

	return document(
		`# ${inline(author.fullName)}`,
		`*${inline(author.tagline)}*`,
		pageProseMarkdown('/src/routes/+page.svelte', 'ContentBody'),
		section(
			'Latest activities',
			bullets(
				latest.map(
					(activity) =>
						`${link(activity.title, markdownUrl(`/activities/${activity.id}`))} · ${inline(activity.date)}`
				)
			),
			`${link(`All ${entries(activitiesByDate.length)} in the log`, markdownUrl('/activities'))}`
		),
		section(
			'Sections',
			bullets([
				`${link('Publications', markdownUrl('/publications'))}: the complete list, ${entries(allPublications.length)}, each with its reference and BibTeX.`,
				`${link('Talks and events', markdownUrl('/conference-activity'))}: every talk, panel, workshop and podcast, ${entries(allCommunications.length)}.`,
				`${link('Activities', markdownUrl('/activities'))}: news and notes, ${entries(activitiesByDate.length)}.`,
				`${link('Research', markdownUrl('/research'))}: research projects and their narratives.`,
				`${link('Digital humanities and software', markdownUrl('/digital-humanities'))}: archives, datasets, tools, AI workflows and research applications.`,
				`${link('CV', markdownUrl('/cv'))}: the full curriculum vitae.`,
				`${link('Teaching', markdownUrl('/teaching'))}: courses taught, guest lectures and workshops.`,
				`${link('llms.txt', `${SITE}/llms.txt`)}: a map of the site for language models, with the JSON API and the MCP server.`
			])
		),
		section(
			'Contact',
			fields([
				['Email', `<${contact.email}>`],
				[
					'Affiliation',
					inline(
						[address.department, address.institution, address.city, address.country]
							.filter(Boolean)
							.join(', ')
					)
				],
				[
					'Profiles',
					[
						socialLinks.orcid,
						socialLinks.openAlex,
						socialLinks.googleScholar,
						socialLinks.github,
						socialLinks.bluesky,
						socialLinks.linkedIn
					]
						.map((profile) => link(profile.name, profile.url))
						.join(', ')
				]
			])
		)
	);
}
