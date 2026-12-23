<script lang="ts">
	import { cvCommunicationsByDate as communicationsByDate } from '#lib/data/communications/cv.ts';
	import { formatCVAuthorList, terminalPeriod } from '#lib/utils/cvFormatters.ts';
	import { cvEventDate, splitCvTalks } from '#lib/utils/cvSections.ts';
	import { getYearFromISODate } from '#lib/utils/date-formatter.ts';
	import { resolve } from '$app/paths';
	import { titleLangAttr } from '#lib/utils/languageUtils.ts';
	import { quoteTitle, typesetQuotes } from '#lib/utils/typesetQuotes.ts';
	import CVSection from './CVSection.svelte';

	const { events: organizedEvents } = splitCvTalks(communicationsByDate);
</script>

<CVSection
	title="Organisation of Academic Events"
	items={organizedEvents}
	year={(comm) => getYearFromISODate(comm.dateISO)}
	key={(comm) => comm.id}
	conditional
>
	{#snippet entry(comm)}
		{const formattedAuthors = $derived(formatCVAuthorList(comm.authors))}
		{const dateDisplay = $derived(cvEventDate(comm))}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- Safe: formatCVAuthorList output (bolds site author) over static data files -->
		{#if formattedAuthors}{@html formattedAuthors}{terminalPeriod(formattedAuthors)}
		{/if}
		<a
			href={resolve('/communications/[id]', { id: comm.id })}
			lang={titleLangAttr(comm.language)}
			class="cv-record-link"
		>
			{quoteTitle(comm.title)}
		</a>{#if comm.location}, {typesetQuotes(comm.location)}{/if}, {dateDisplay}.
		{#if comm.url}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- external link -->
			<a
				href={comm.url}
				target="_blank"
				rel="noopener noreferrer"
				aria-label="Link to {comm.title} (opens in new tab)"
				class="cv-detail"
			>
				Link<span aria-hidden="true">&nbsp;↗</span>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	{/snippet}
</CVSection>
