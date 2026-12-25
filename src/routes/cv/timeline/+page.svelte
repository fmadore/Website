<script lang="ts">
	import PageHeader from '#lib/components/common/PageHeader.svelte';
	import PageIntro from '#lib/components/common/PageIntro.svelte';
	import CareerTimeline from '#lib/components/visualisations/CareerTimeline.svelte';
	import SEO from '#lib/SEO.svelte';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import { createSectionBreadcrumbs } from '#lib/utils/jsonLdSchemas.ts';

	// Built at prerender time by the server load: the page receives the rows,
	// never the datasets behind them.
	let { data } = $props();
	const items = $derived(data.items);

	// Breadcrumbs
	const breadcrumbs = createSectionBreadcrumbs('CV', '/cv', {
		name: 'Career Timeline',
		path: '/cv/timeline'
	});
</script>

<SEO
	title={pageTitle('Career Timeline')}
	description="The CV plotted against time: positions, education, grants, awards, fieldwork, publications and presentations, one lane per category."
	keywords="career timeline, academic career, visualisation, digital humanities, Islam, West Africa"
	{breadcrumbs}
/>

<div class="py-8">
	<PageHeader
		title="Career Timeline"
		backLinkHref="cv"
		backLinkLabel="← Back to CV"
		additionalClasses="mb-8"
	/>

	<PageIntro>
		The same record as the CV, plotted against time: positions held, education completed, grants
		received, and key scholarly outputs, one lane per category. Select a record for its details. The
		arrow keys move between records.
	</PageIntro>

	<!-- The chart states its own height from the number of category lanes it
	     draws, and scrolls its own plate where a column is too narrow for it. -->
	<CareerTimeline {items} class="mb-8" />
</div>
