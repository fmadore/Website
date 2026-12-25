<script lang="ts">
	import { basePrefix } from '#lib/utils/paths.ts';
	import type { Communication } from '#lib/types/communication.ts';
	import { page } from '$app/state';
	import {
		type CoinsField,
		type HeadTagEntry,
		buildCoins,
		buildHeadTags,
		creditedPeople,
		getFullUrl,
		parseAuthorName
	} from '#lib/utils/metaTags.ts';
	import BaseMetaTags from '#lib/components/common/BaseMetaTags.svelte';
	import { author, website } from '#lib/data/siteConfig.ts';
	import { stripHtml } from '#lib/utils/textUtils.ts';
	import { languageCodes } from '#lib/utils/languageUtils.ts';

	let { communication }: { communication: Communication } = $props();

	// Abstracts may carry inline markup (`<i>` around transliterated terms);
	// the head tags Zotero and crawlers consume are plain text.
	const plainAbstract = $derived(
		communication.abstract ? stripHtml(communication.abstract) : communication.abstract
	);

	// Everyone credited on the talk, in order, as citation managers file a name
	// ("Madore, Frédérick"), and the first of them in parts for COinS.
	const presenters = $derived(creditedPeople(communication.authors, author.name));
	const firstPresenter = $derived(parseAuthorName(presenters[0]!));

	// Resolve URLs against the canonical site origin — at prerender time
	// page.url.origin is the placeholder http://sveltekit-prerender, which must
	// never reach the baked head tags Zotero and crawlers consume.
	const resolveUrl = (path: string | undefined) => getFullUrl(website.url, basePrefix(), path);

	// Helper to get presentation type for Zotero
	const getPresentationType = (): string => {
		const typeMap: Record<string, string> = {
			conference: 'Conference Paper',
			workshop: 'Workshop Presentation',
			seminar: 'Seminar',
			lecture: 'Lecture',
			panel: 'Panel Discussion',
			poster: 'Poster Presentation',
			event: 'Presentation'
		};
		return typeMap[communication.type || 'conference'] || 'Presentation';
	};

	// Canonical page URL (see resolveUrl note above).
	const currentUrl = $derived(`${website.url}${page.url.pathname}`);

	// BCP 47 codes, one tag per language of a bilingual talk; 'en' when unrecorded.
	const languages = $derived.by(() => {
		const codes = languageCodes(communication.language);
		return codes.length > 0 ? codes : ['en'];
	});

	/**
	 * Highwire `citation_*` tags tell Google Scholar and Zotero the page is a
	 * paper. A talk is not one, so it carries them only when it ships its own
	 * paper-like document on this site: a poster PDF. Every other talk keeps
	 * Dublin Core and COinS, which describe an event without claiming a paper.
	 * (`citation_pdf_url` once pointed at the event's website on 31 talks.)
	 */
	const posterPdfUrl = $derived(
		communication.poster ? resolveUrl(communication.poster.pdf) : undefined
	);

	// COinS field mapping — presentations use the DC format.
	const coinsFields = (): CoinsField[] => [
		['rft_val_fmt', 'info:ofi/fmt:kev:mtx:dc'],
		['rft.type', 'presentation'],
		['rft.title', communication.title],
		// Every presenter, then the first again in parts. Zotero keeps one of the
		// two forms of a name it is given twice.
		...presenters.map((name): CoinsField => ['rft.creator', name]),
		['rft.aufirst', firstPresenter.first],
		['rft.aulast', firstPresenter.last],
		// Meeting/Conference info
		['rft.source', communication.conference],
		['rft.coverage', communication.location],
		['rft.date', communication.dateISO || communication.year?.toString()]
	];

	const highwireEntries = (place: string): HeadTagEntry[] => {
		if (!posterPdfUrl) return [];
		return [
			{ name: 'citation_title', content: communication.title },
			{ name: 'citation_genre', content: 'presentation' },
			...presenters.map((name) => ({ name: 'citation_author', content: name })),
			...presenters.map((name) => ({ name: 'citation_presenter', content: name })),
			// Conference/Meeting info for presentations
			{ name: 'citation_conference_title', content: communication.conference },
			{ name: 'citation_meeting_name', content: communication.conference },
			{ name: 'citation_place', content: place },
			{ name: 'citation_presentation_type', content: getPresentationType() },
			{ name: 'citation_date', content: communication.dateISO },
			{ name: 'citation_publication_date', content: communication.dateISO },
			{ name: 'citation_year', content: communication.year?.toString() },
			...languages.map((code) => ({ name: 'citation_language', content: code })),
			{ name: 'citation_keywords', content: communication.tags?.join('; ') },
			{ name: 'citation_panel_title', content: communication.panelTitle },
			{ name: 'citation_abstract', content: plainAbstract },
			{ name: 'citation_public_url', content: currentUrl },
			{ name: 'citation_abstract_html_url', content: currentUrl },
			// The poster PDF, on this site — the one document Scholar can index.
			{ name: 'citation_pdf_url', content: posterPdfUrl }
		];
	};

	// Head tag field mapping — order here is emission order. No `og:*` or
	// `twitter:*` tags: SEO.svelte owns the social tags, and a second set here
	// once disagreed with it (`og:type`, `og:description`) on every talk page.
	const metaTags = $derived.by(() => {
		const place = [communication.location, communication.country].filter(Boolean).join(', ');

		return buildHeadTags([
			// Highwire Press tags — only for a talk with its own poster PDF.
			highwireEntries(place),
			// Dublin Core tags for presentations
			{ name: 'DC.title', content: communication.title },
			presenters.map((name) => ({ name: 'DC.creator', content: name })),
			{ name: 'DC.type', content: 'Event' },
			{ name: 'DC.publisher', content: communication.conference },
			{ name: 'DC.description', content: plainAbstract },
			{ name: 'DC.date', content: communication.dateISO },
			{ name: 'DC.coverage', content: place },
			languages.map((code) => ({ name: 'DC.language', content: code })),
			// Subject tags from communication tags
			(communication.tags ?? []).map((tag) => ({ name: 'DC.subject', content: tag }))
		]);
	});
</script>

<BaseMetaTags tags={metaTags} coins={buildCoins(coinsFields())} />
