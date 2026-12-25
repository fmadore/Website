/**
 * The site search's index (`/search.json`): every record the site holds, as
 * plain text, in the order its section lists it. Built on the server from the
 * full datasets, so no page bundles them.
 */
import { activitiesByDate } from '#lib/data/activities/index.ts';
import { awardsByDate } from '#lib/data/awards/index.ts';
import { communicationsByDate } from '#lib/data/communications/index.ts';
import { allDhProjects } from '#lib/data/digital-humanities/index.ts';
import { grantsByDate } from '#lib/data/grants/index.ts';
import { publicationsByDate } from '#lib/data/publications/index.ts';
import { allResearchProjects } from '#lib/data/research/index.ts';
import { researchProse } from '#lib/data/researchProse.generated.ts';
import teaching from '#lib/data/teaching/index.ts';
import { allLectures } from '#lib/server/teachingLectures.ts';
import type { TableOfContentsEntry } from '#lib/types/publication.ts';
import { formatByline } from '#lib/utils/byline.ts';
import { formatCommunicationCitation } from '#lib/utils/citationFormatter.ts';
import { getContributorNames } from '#lib/utils/contributor.ts';
import { sortCoursesByYear } from '#lib/utils/cvSections.ts';
import { titleLangAttr } from '#lib/utils/languageUtils.ts';
import { splitProjectGroups } from '#lib/utils/projectGroups.ts';
import { formatProjectPeriod } from '#lib/utils/projectPeriod.ts';
import { PUBLICATION_TYPE_BADGE_LABELS } from '#lib/utils/publicationTypeLabels.ts';
import { removeNewTabHints } from '#lib/utils/newTabHint.ts';
import type { SearchDocument, SearchEntry } from '#lib/utils/siteSearch.ts';
import { stripHtml } from '#lib/utils/textUtils.ts';
import {
	ACTIVITY_TYPE_BADGE_LABELS,
	COMMUNICATION_TYPE_LIST_LABELS
} from '#lib/utils/typeUtils.ts';
import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';
import { decodeEntities } from './markdown/htmlToMarkdown';

type Field = string | number | readonly string[] | undefined | null;

// Stands where a tag ended until the text around it is known (private use area).
const TAG_END = '\uE000';

/**
 * Markup to one line of text: a block's end is a space, never a joined word, and
 * never a space before the mark that follows it. A space typed before a colon is
 * French's own, and stays.
 */
const plain = (html: string): string =>
	typesetQuotes(
		decodeEntities(
			stripHtml(removeNewTabHints(html).replace(/<(?:\/|br|li|p|h\d)[^>]*>/gi, `${TAG_END}$&`))
		)
			.replace(/\uE000+(?=[.,;:)])/g, '')
			.replace(/[\s\uE000]+/g, ' ')
			.replace(/ ([.,)])/g, '$1')
			.trim()
	).normalize('NFC');

/** The fields present, as plain text; a list is one comma-separated field. */
const texts = (...fields: Field[]): string[] =>
	fields
		.map((field) => (Array.isArray(field) ? field.join(', ') : String(field ?? '')))
		.map(plain)
		.filter(Boolean);

const contents = (entry: string | TableOfContentsEntry): string =>
	typeof entry === 'string' ? entry : [entry.title, ...(entry.authors ?? [])].join(', ');

function publications(): SearchEntry[] {
	return publicationsByDate.map((pub) => {
		const venue = pub.journal ?? pub.book ?? pub.encyclopediaTitle ?? pub.proceedingsTitle;
		return {
			section: 'publications',
			path: `/publications/${pub.id}`,
			title: plain(pub.title),
			lang: titleLangAttr(pub.language),
			when: String(pub.year),
			kind: PUBLICATION_TYPE_BADGE_LABELS[pub.type] ?? pub.type,
			byline: plain(
				[formatByline(pub.authors), venue ?? pub.publisher].filter(Boolean).join(' · ')
			),
			text: texts(
				pub.abstract,
				pub.tags,
				pub.country,
				getContributorNames(pub.authors),
				pub.editors,
				pub.prefacedBy,
				pub.publisher,
				pub.series,
				pub.conferenceName,
				pub.university,
				pub.tableOfContents?.map(contents),
				pub.project,
				pub.doi,
				pub.date
			)
		};
	});
}

function talks(): SearchEntry[] {
	return communicationsByDate.map((talk) => ({
		section: 'talks',
		path: `/communications/${talk.id}`,
		title: plain(talk.title),
		lang: titleLangAttr(talk.language),
		when: String(talk.year),
		kind: COMMUNICATION_TYPE_LIST_LABELS[talk.type ?? 'conference'] ?? 'Academic event',
		byline: plain(formatCommunicationCitation(talk)),
		text: texts(
			talk.abstract,
			talk.panelTitle,
			talk.tags,
			getContributorNames(talk.authors),
			talk.participants?.map((person) => person.name),
			talk.papers?.map((paper) =>
				[paper.title, ...paper.authors.map((person) => person.name)].join(', ')
			),
			talk.country,
			talk.project,
			talk.date
		)
	}));
}

function activities(): SearchEntry[] {
	return activitiesByDate.map((activity) => ({
		section: 'activities',
		path: `/activities/${activity.id}`,
		title: plain(activity.title),
		when: String(activity.year),
		kind: activity.type ? (ACTIVITY_TYPE_BADGE_LABELS[activity.type] ?? activity.type) : 'Activity',
		byline: plain(activity.description),
		text: texts(activity.content, activity.tags, activity.date)
	}));
}

function projects(): SearchEntry[] {
	const { projects: dh, applications } = splitProjectGroups(allDhProjects);
	return [
		...dh.map((project) => ({ project, kind: 'Digital humanities project' })),
		...applications.map((project) => ({ project, kind: 'Application' }))
	].map(({ project, kind }) => ({
		section: 'digital-humanities',
		path: `/digital-humanities/${project.id}`,
		title: plain(project.title),
		when: formatProjectPeriod(project.years),
		kind,
		byline: plain(project.shortDescription),
		text: texts(
			project.description,
			project.skills,
			project.award,
			project.application?.operatingSystem
		)
	}));
}

function research(): SearchEntry[] {
	return allResearchProjects.map((project) => ({
		section: 'research',
		path: `/research/${project.id}`,
		title: plain(project.title),
		when: formatProjectPeriod(project.years),
		kind: project.current ? 'Current project' : 'Earlier project',
		byline: plain(project.shortDescription),
		text: texts(
			researchProse[project.id]?.body,
			project.subtitle,
			project.coDirectors,
			project.funder,
			project.programme,
			project.regions,
			project.sourceLanguages
		)
	}));
}

function courses(): SearchEntry[] {
	return [
		...sortCoursesByYear(teaching).map((course): SearchEntry => ({
			section: 'teaching',
			path: '/teaching',
			title: plain(course.title),
			lang: undefined,
			when: String(course.year),
			kind: 'Course',
			byline: plain(course.institution),
			text: texts(course.description, course.period, course.level)
		})),
		// A lecture that is a talk on record is already a result under its own page.
		...allLectures
			.filter((lecture) => !lecture.talkId)
			.map((lecture): SearchEntry => ({
				section: 'teaching',
				path: '/teaching/guest-lectures',
				title: plain(lecture.title),
				when: String(lecture.year),
				kind: 'Guest lecture',
				byline: plain(`${lecture.course}, ${lecture.institution}`),
				text: texts(lecture.date, lecture.format)
			}))
	];
}

function honours(): SearchEntry[] {
	return [
		...grantsByDate
			.filter((grant) => grant.status !== 'Turned Down')
			.map((grant): SearchEntry => ({
				section: 'cv',
				path: '/cv#cv-grants',
				title: plain(grant.title),
				when: plain(grant.dateRangeString),
				kind: 'Grant',
				byline: plain(grant.funder),
				text: texts(grant.projectTitle, grant.details, grant.project, grant.coApplicants)
			})),
		...awardsByDate.map((award): SearchEntry => ({
			section: 'cv',
			path: '/cv#cv-awards',
			title: plain(award.title),
			when: String(award.year),
			kind: 'Award',
			byline: plain(award.institution),
			text: texts(award.details, award.location)
		}))
	];
}

export function buildSearchDocument(): SearchDocument {
	return {
		entries: [
			...research(),
			...publications(),
			...talks(),
			...activities(),
			...projects(),
			...courses(),
			...honours()
		]
	};
}
