import type { Activity } from '#lib/types/index.ts';
import { formatDisplayDate } from '#lib/utils/date-formatter.ts';

export const soundscapesDigitalHistoryInterview2026: Activity = {
	id: 'soundscapes-digital-history-interview-2026',
	title: 'Soundscapes of Digital History interview',
	dateISO: '2026-11-30',
	date: formatDisplayDate('2026-11-30'),
	year: 2026,
	description:
		'Interviewed by Aurel Daugs for the Soundscapes of Digital History podcast on H-Soz-Kult, about my path to digital history, digital humanities in research on Francophone West Africa, and the challenges facing the field.',
	content: `
        <p>The latest episode of <em>Soundscapes of Digital History</em>, the podcast series on H-Soz-Kult, features a conversation between me and Aurel Daugs (Humboldt-Universität zu Berlin). We talked about how I came to digital history, about using digital humanities methods to study Francophone West Africa, and about the challenges the field faces.</p>

        <p>We discussed data extractivism and data colonialism in African studies, how AI coding tools let colleagues without a DH centre take up digital methods, the poor performance of current language models for low-resource African languages, and the gap between Anglophone and Francophone Africa in how organised DH is. I ended with a plea to step back, now and then, from the race for speed and productivity that AI and digital methods encourage, and to return to the slow reading of our sources.</p>

        <p>We recorded the interview in June 2026 at the <a href="https://www.uni.lu/c2dh-en/events/ai-through-history-history-through-ai/" target="_blank" rel="noopener noreferrer">"AI through History, History through AI"</a> conference, hosted by the <a href="https://www.uni.lu/c2dh-en/" target="_blank" rel="noopener noreferrer">Luxembourg Centre for Contemporary and Digital History (C²DH)</a>.</p>
    `,
	tags: [
		'Podcast',
		'Digital History',
		'Digital Humanities',
		'Artificial Intelligence',
		'African Studies',
		'Data Colonialism',
		'H-Soz-Kult'
	],
	url: 'https://www.hsozkult.de/debate/id/fddebate-165948',
	urlLabel: 'Listen on H-Soz-Kult',
	image: 'images/communications/soundscapes-digital-history-logo.webp',
	heroImage: {
		src: 'images/communications/soundscapes-digital-history-logo.webp',
		alt: 'Soundscapes of Digital History podcast logo: the series title beneath three radio-wave arcs, over layered blue waves, inside a hexagon.'
	},
	type: 'podcast',
	panelType: 'media'
};
