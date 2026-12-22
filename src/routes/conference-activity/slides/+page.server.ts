import { communicationSummariesWithSlides } from '#lib/data/communications/summaries.ts';
import { formatShortDateMono } from '#lib/utils/date-formatter.ts';
import { titleLangAttr } from '#lib/utils/languageUtils.ts';
import { resolveSlidePoster } from '#lib/utils/slidePoster.ts';
import { COMMUNICATION_TYPE_LIST_LABELS } from '#lib/utils/typeUtils.ts';
import type { PageServerLoad } from './$types';

/**
 * The ledger key hangs the talk's own date, split day-month over year exactly
 * as the home log's activity ledger does. A date with no day prints as the
 * record words it, with no year under it.
 */
function dateKey(isoDate: string, fallback: string) {
	const mono = formatShortDateMono(isoDate);
	if (!mono) return { dayMonth: fallback, year: '' };
	return { dayMonth: mono.slice(0, -5).padStart(6, '0'), year: mono.slice(-4) };
}

/**
 * Every talk with a deck, newest first, reduced to its row in the gallery: a
 * handful of records, where the page used to import every talk on the site.
 *
 * A deck whose poster has never been mirrored simply has no plate. That is a
 * known absence at build time, not a load failure, so it draws nothing rather
 * than an empty `.plate--missing` box — which is reserved for bytes that were
 * promised and never arrived, and is what `use:plateFallback` still puts up if
 * a mirrored poster 404s at runtime.
 */
export const load: PageServerLoad = () => ({
	decks: communicationSummariesWithSlides.map((talk) => ({
		id: talk.id,
		slidesUrl: talk.slidesUrl,
		title: talk.title,
		titleLang: titleLangAttr(talk.language),
		venue: [talk.conference, talk.location].filter(Boolean).join(' · '),
		typeLabel: COMMUNICATION_TYPE_LIST_LABELS[talk.type ?? 'conference'] ?? 'Academic event',
		...dateKey(talk.dateISO, talk.date),
		poster: resolveSlidePoster(talk.slidesUrl)
	}))
});
