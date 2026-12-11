import type { Activity } from '#lib/types/index.ts';
import { formatDisplayDate } from '#lib/utils/date-formatter.ts';

export const activity: Activity = {
	id: 'religious-activism-campuses-review-gbonsou-2026',
	title: "Enock Gbonsou's review of 'Religious Activism on Campuses in Togo and Benin'",
	dateISO: '2026-12-11',
	date: formatDisplayDate('2026-12-11'),
	year: 2026,
	description:
		'Enock Gbonsou reviewed my book Religious Activism on Campuses in Togo and Benin in Africa and points to a paradox the book could have pushed further.',
	content: `
        <p>My book <a href="/publications/religious-activism-campuses"><em>Religious Activism on Campuses in Togo and Benin</em></a> has been reviewed by Enock Gbonsou (Université Paris Cité) in <a href="https://doi.org/10.1017/S0001972026102241" target="_blank" rel="noreferrer noopener"><em>Africa</em></a>. He describes the volume as “a substantial contribution to the historiography of religious life in Francophone sub-Saharan Africa” and recommends it to readers working on religious life, student activism, and university dynamics in the region.</p>

        <p>He also offers a critical reading, and several of his points are well taken. In particular, Gbonsou notes that reading Chapters 6 and 7 together reveals a paradox I could have named and pushed further: “the fruits flourish while the tree withers”, as former activists build an influential religious elite while the campus associations that formed them struggle to recruit. His call for an operational definition of that “new religious elite”, and for closer engagement with the historiography of pre-university Islamic legitimacy in West Africa, points to directions worth pursuing.</p>

        <p>Many thanks to him for engaging with the book so closely.</p>

        <p>The book is in open access: <a href="https://doi.org/10.1515/9783111428895" target="_blank" rel="noreferrer noopener">https://doi.org/10.1515/9783111428895</a>.</p>

        <p>Gbonsou, Enock. “Frédérick Madore, <em>Religious Activism on Campuses in Togo and Benin: Christian and Muslim Students Navigating Authoritarianism and Laïcité, 1970–2023</em>, ZMO-Studien 48. Berlin and Boston MA: De Gruyter and Edition Klaus Schwarz (hb £82 – 978 3 1114 2790 4). 2025, 281 pp.” <em>Africa</em> 96, no. 4 (2026): 692–94. <a href="https://doi.org/10.1017/S0001972026102241" target="_blank" rel="noreferrer noopener">https://doi.org/10.1017/S0001972026102241</a>.</p>
    `,
	tags: [
		'Book Review',
		'Religious Activism',
		'Togo',
		'Benin',
		'Publication',
		'Islam',
		'West Africa'
	],
	panelType: 'publication',
	heroImage: {
		src: 'images/activities/africa-review-hero.webp',
		alt: "Cover of Africa: Journal of the International African Institute, Volume 96, Number 4, November 2026: orange cover with 'AFRICA' in bold black capitals at top, the subtitle in white, and the issue's table of contents ending with 'Reviews of books'."
	},
	type: 'publication',
	url: 'https://doi.org/10.1017/S0001972026102241'
};
