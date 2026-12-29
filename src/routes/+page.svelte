<script lang="ts">
	import Icon from '@iconify/svelte';
	import ContentBody from '#lib/components/common/ContentBody.svelte';
	import ActivityFeed from '#lib/components/home/ActivityFeed.svelte';
	import OutputRecordChart from '#lib/components/home/OutputRecordChart.svelte';
	import SEO from '#lib/SEO.svelte';
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import { author, profile, website } from '#lib/data/siteConfig.ts';
	import { assetHref } from '#lib/utils/paths.ts';
	import { buildSrcset, imageDimensions } from '#lib/utils/imageVariants.ts';
	import { plateFallback } from '#lib/attachments/plateFallback.ts';
	import { formatDayMonth } from '#lib/utils/homeDigest.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// On phones the portrait sits beside the name at 92px (76px below 375px),
	// then opens out to a 15rem column at --md and 18.75rem from --lg.
	const portraitSrc = asset('images/Profile-picture.webp');
	const portraitSrcset = buildSrcset(portraitSrc);
	const PORTRAIT_SIZES = '(max-width: 767px) 92px, (max-width: 1023px) 15rem, 300px';

	// "Upcoming" was fixed when the page was built. Once the page is live, check
	// the date again, so a talk that has passed since the last build is never
	// announced as next. Before hydration (and for the prerender) the build's
	// list stands as it is.
	let today = $state<string | null>(null);
	onMount(() => {
		today = new Date().toISOString().slice(0, 10);
	});
	const nextTalk = $derived(data.upcoming.find((talk) => !today || talk.dateISO >= today));

	const COVER_SIZES = '(max-width: 767px) 30vw, 10rem';
	const DH_SIZES = '(max-width: 767px) 8rem, 13rem';
</script>

<SEO
	title="{author.name} | {author.positionShort}"
	description="Frédérick Madore, historian and digital humanist at the University of Bayreuth, studies Islam in francophone West Africa and develops open digital collections and AI workflows, including IWAC and AMIRA. Data Curator at the Cluster of Excellence &quot;Africa Multiple&quot; and researcher in its Research Section Digitalities, and Co-Principal Investigator of a Volkswagen Foundation project on AI and multilingual Islamic collections."
	keywords="Frédérick Madore, Islam, West Africa, Digital Humanities, Artificial Intelligence, Volkswagen Foundation, Omeka S, Islam West Africa Collection, IWAC, AMIRA, Africa Multiple Interactive Research Atlas, data curation, University of Bayreuth, Cluster of Excellence Africa Multiple, ZMO, Leibniz-Zentrum Moderner Orient, historian"
	canonical={website.url}
	pageType="ProfilePage"
	dateModified={profile.dateModified}
/>

{#snippet dhCard(card: (typeof data.collections)[number])}
	{const src = $derived(assetHref(card.imageUrl))}
	{const size = $derived(imageDimensions(src))}
	<li class="dh-card">
		<img
			class="plate dh-plate"
			style:object-position={card.imagePosition}
			{src}
			srcset={buildSrcset(src)}
			sizes={DH_SIZES}
			alt={card.imageAlt}
			width={size?.width}
			height={size?.height}
			loading="lazy"
			decoding="async"
		/>
		<div class="dh-text">
			<h4 class="dh-title">
				<a href={resolve('/digital-humanities/[id]', { id: card.id })}>{card.title}</a>
			</h4>
			<p class="dh-blurb">{card.blurb}</p>
			{#if card.stats}
				<dl class="dh-stats">
					{#each card.stats as [value, label] (label)}
						<div>
							<dt class="dh-stat-label">{label}</dt>
							<dd class="dh-stat-value">{value}</dd>
						</div>
					{/each}
				</dl>
			{/if}
			{#if card.stores.length > 0}
				<p class="dh-meta">
					{#each card.stores as store (store.url)}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
						<a class="dh-store" href={store.url} target="_blank" rel="noopener noreferrer">
							{#if store.icon}
								<Icon icon={store.icon} width="14" height="14" aria-hidden="true" />
							{/if}
							{store.label}<span class="sr-only">&nbsp;(opens in new tab)</span>
						</a>
					{/each}
				</p>
			{/if}
		</div>
	</li>
{/snippet}

<div class="home-shell">
	<!-- The name once, then what the work is, then what is happening now. -->
	<header class="home-lede">
		<p class="lede-dateline dateline">
			<span>{author.positionShort}</span>
			<span>University of Bayreuth</span>
		</p>
		<h1 class="home-name">{author.fullName}</h1>
		<figure class="home-portrait">
			<img
				class="plate"
				src={portraitSrc}
				srcset={portraitSrcset}
				sizes={portraitSrcset ? PORTRAIT_SIZES : undefined}
				alt="Portrait of Frédérick Madore, smiling, wearing glasses and a light striped shirt, in front of a brick wall and a white-framed window."
				width="854"
				height="742"
				loading="eager"
				decoding="async"
				fetchpriority="high"
				{@attach plateFallback}
			/>
		</figure>
		<p class="home-thesis">
			I study Islam in francophone West Africa, and I build open collections, AI workflows and
			interactive dashboards that let me read sources in new ways.
		</p>
		<nav class="lede-shortcuts" aria-label="Key sections">
			<a class="lede-shortcut" href={resolve('/publications')}>
				Publications<span aria-hidden="true">&nbsp;→</span>
			</a>
			<a class="lede-shortcut" href={resolve('/cv')}>
				CV<span aria-hidden="true">&nbsp;→</span>
			</a>
			<a class="lede-shortcut" href={resolve('/research')}>
				Research<span aria-hidden="true">&nbsp;→</span>
			</a>
		</nav>
		<dl class="now-ledger">
			{#if nextTalk}
				<div class="now-row now-row--next">
					<dt>Next talk</dt>
					<dd>
						<a href={resolve('/communications/[id]', { id: nextTalk.id })}>
							{typesetQuotes(nextTalk.title)}
						</a>
					</dd>
					<dd class="now-when">
						<time datetime={nextTalk.dateISO}>{formatDayMonth(nextTalk.dateISO)}</time>
					</dd>
				</div>
			{/if}
			<!-- One key, two entries: the key hangs once, as an author does over
			     their works in a bibliography; each project keeps its own date. -->
			<div class="now-row now-row--group">
				<dt>Projects</dt>
				<dd>
					<a href={resolve('/research/islams-peripheries-dh-ai-west-africa-central-asia')}>
						<em>Islam’s ‘Peripheries’</em>
					</a>, Co-PI, Volkswagen Foundation
				</dd>
				<dd class="now-when">2026–2028</dd>
				<dd class="now-also">
					<a href={resolve('/research/dh-ai-african-studies')}>
						<em>Digital Humanities and Artificial Intelligence in African Studies</em>
					</a>, Volkswagen Foundation and DFG Point Sud
				</dd>
				<dd class="now-when now-also">2025–2027</dd>
			</div>
			<div class="now-row">
				<dt>Role</dt>
				<dd>Researcher and Data Curator, Cluster of Excellence “Africa Multiple”</dd>
				<dd class="now-when">Bayreuth</dd>
			</div>
		</dl>
	</header>

	<section class="section home-about" aria-labelledby="home-about">
		<h2 class="section-title" id="home-about">About</h2>
		<ContentBody variant="default" additionalClasses="home-prose">
			<p>
				My two roles feed each other. At the <a
					href="https://www.africamultiple.uni-bayreuth.de/en/index.html"
					target="_blank"
					rel="noopener noreferrer"
				>
					Cluster of Excellence “Africa Multiple”<span class="sr-only">
						&nbsp;(opens in new tab)
					</span>
				</a>, I am
				<a
					href="https://www.africamultiple.uni-bayreuth.de/en/1_5-Digital-Solutions1/index.html"
					target="_blank"
					rel="noopener noreferrer"
				>
					Data Curator<span class="sr-only">&nbsp;(opens in new tab)</span>
				</a>
				and a researcher in the
				<a
					href="https://www.africamultiple.uni-bayreuth.de/en/1_2-Research/Research-Sections-AM-2_0/Digitalities/index.html"
					target="_blank"
					rel="noopener noreferrer"
				>
					Research Section Digitalities<span class="sr-only">&nbsp;(opens in new tab)</span>
				</a>. As curator, I help design the systems that make research data findable and reusable
				under the FAIR and CARE principles, and I work with colleagues on the digital literacy and
				ethical standards that curation demands. As Co-Principal Investigator of
				<a
					href={resolve('/research/islams-peripheries-dh-ai-west-africa-central-asia')}
					data-sveltekit-preload-data
				>
					<em>Islam’s ‘Peripheries’</em>
				</a>
				(2026–2028), a Volkswagen Foundation project with Aksana Ismailbekova, I use AI to compare Islamic
				discourse in two multilingual collections, from West Africa and Central Asia. The project also
				tests new ways into them, from searching across languages to querying them in plain language through
				an AI assistant, with open-source tools that researchers in both regions can use.
			</p>
			<p>
				My <a href={resolve('/research')} data-sveltekit-preload-data>research</a> draws on fifteen
				years of work on Islam in francophone West Africa and extensive fieldwork in the region. It
				examines how Muslim communities, particularly youth and women, have engaged with politics,
				education, and the public sphere in Benin, Burkina Faso, Côte d’Ivoire, and Togo since the
				1960s. Before Bayreuth, I was a Research Fellow at
				<a href="https://www.zmo.de/en" target="_blank" rel="noopener noreferrer">
					Leibniz-Zentrum Moderner Orient (ZMO)<span class="sr-only">&nbsp;(opens in new tab)</span>
				</a>
				in Berlin, and before that a
				<a
					href="https://banting.fellowships-bourses.gc.ca/en/home-accueil.html"
					target="_blank"
					rel="noopener noreferrer"
				>
					Banting Postdoctoral Fellow<span class="sr-only">&nbsp;(opens in new tab)</span>
				</a>
				at the
				<a href="https://www.ufl.edu/" target="_blank" rel="noopener noreferrer">
					University of Florida<span class="sr-only">&nbsp;(opens in new tab)</span>
				</a>.
			</p>
			<p>
				Beyond academia, I work with <a
					href="https://communitology.co/"
					target="_blank"
					rel="noopener noreferrer"
				>
					Communitology<span class="sr-only">&nbsp;(opens in new tab)</span>
				</a>
				to produce specialised Country of Origin Information (COI) reports for asylum and immigration
				cases involving Benin, Côte d’Ivoire, and Togo.
			</p>
		</ContentBody>
	</section>

	<!-- The two halves of the work, side by side. -->
	<div class="home-columns">
		<section class="section home-col" aria-labelledby="home-publications">
			<h2 class="section-title home-col-title" id="home-publications">Selected publications</h2>
			<ol class="covers">
				{#each data.books as book (book.id)}
					{const src = $derived(assetHref(book.image))}
					{const size = $derived(imageDimensions(src))}
					<li>
						<a class="cover" href={resolve('/publications/[id]', { id: book.id })}>
							<img
								class="plate cover-plate"
								{src}
								srcset={buildSrcset(src)}
								sizes={COVER_SIZES}
								alt=""
								width={size?.width}
								height={size?.height}
								loading="lazy"
								decoding="async"
							/>
							<span class="cover-year">{book.year}{book.edited ? ' · Co-edited' : ''}</span>
							<span class="cover-title">{typesetQuotes(book.title)}</span>
						</a>
					</li>
				{/each}
			</ol>
			<ol
				class={[
					'ledger writing',
					{ 'writing--forthcoming': data.writing.some((work) => work.when !== String(work.year)) }
				]}
			>
				{#each data.writing as work (work.id)}
					<li>
						<a class="ledger-row writing-row" href={resolve('/publications/[id]', { id: work.id })}>
							<span class="ledger-key">{work.when}</span>
							<span class="ledger-content">
								<span class="writing-title">{typesetQuotes(work.title)}</span>
								{#if work.venue}
									<span class="writing-venue">{typesetQuotes(work.venue)}</span>
								{/if}
							</span>
						</a>
					</li>
				{/each}
			</ol>
			<a class="ledger-action ledger-action--standalone" href={resolve('/publications')}>
				View all {data.record.publications} publications<span aria-hidden="true">&nbsp;→</span>
			</a>
		</section>

		<section class="section home-col" aria-labelledby="home-dh">
			<h2 class="section-title home-col-title" id="home-dh">Digital humanities and software</h2>
			<h3 class="rail-label dh-group">Collections</h3>
			<ul class="dh-list">
				{#each data.collections as card (card.id)}
					{@render dhCard(card)}
				{/each}
			</ul>
			<h3 class="rail-label dh-group">Apps</h3>
			<ul class="dh-list dh-list--apps">
				{#each data.apps as card (card.id)}
					{@render dhCard(card)}
				{/each}
			</ul>
			<a class="ledger-action ledger-action--standalone" href={resolve('/digital-humanities')}>
				View all projects and apps<span aria-hidden="true">&nbsp;→</span>
			</a>
		</section>
	</div>

	<ActivityFeed log={data.activityLog} />

	<OutputRecordChart record={data.record} />
</div>

<style>
	/* The width and gutter are the page rail's (the One Rail Rule). */
	.home-shell {
		padding-top: var(--space-md);
		padding-bottom: var(--space-xl);
	}

	/* Raise standalone section actions to 12–13px (--font-size-xs) on the
	 * matching compact caps tracking for comfortable scanning. */
	.home-shell .ledger-action {
		font-size: var(--font-size-xs);
		letter-spacing: var(--tracking-caps);
	}

	/* ---- Lede ---------------------------------------------------------- */

	/* On phones: dateline across, compact portrait (~92px) beside the name,
	 * concise serif thesis, discreet direct links to the three primary sections,
	 * then the Now ledger — keeping Next talk on the first 390×844 screen.
	 * From --md up: the larger desktop portrait spans name and thesis beside it. */
	.home-lede {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 5.75rem;
		grid-template-areas:
			'dateline dateline'
			'name portrait'
			'thesis thesis'
			'shortcuts shortcuts'
			'now now';
		column-gap: var(--space-md);
		row-gap: var(--space-sm);
		padding-bottom: var(--space-xl);
	}

	.lede-dateline {
		grid-area: dateline;
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--space-2xs) var(--space-md);
		margin: 0 0 var(--space-2xs);
		padding-bottom: var(--space-xs);
		border-bottom: var(--rule-hairline) solid var(--color-hairline);
	}

	.home-name {
		grid-area: name;
		align-self: end;
		margin: 0;
		font-family: var(--font-family-display);
		font-variation-settings: var(--font-variation-nameplate);
		font-weight: 850;
		font-size: var(--font-size-xl);
		line-height: 1.05;
		text-transform: uppercase;
		color: var(--color-text-emphasis);
	}

	.home-portrait {
		grid-area: portrait;
		margin: 0;
	}

	.home-portrait .plate {
		width: 100%;
		aspect-ratio: 1 / 1;
		object-fit: cover;
		object-position: 50% 22%;
	}

	.home-thesis {
		grid-area: thesis;
		margin: var(--space-2xs) 0 0;
		font-family: var(--font-family-serif);
		font-size: clamp(var(--font-size-xl), 1.625rem, var(--font-size-2xl));
		line-height: 1.28;
		letter-spacing: var(--tracking-title);
		color: var(--color-text-emphasis);
	}

	/* Discreet phone shortcuts before the current-work rows: on phones the top
	 * navigation lives behind the menu button, so peers get one-tap access to
	 * the three primary sections without adding button chrome. */
	.lede-shortcuts {
		grid-area: shortcuts;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2xs) var(--space-md);
		margin-top: var(--space-2xs);
	}

	.lede-shortcut {
		display: inline-flex;
		align-items: center;
		min-height: var(--space-7);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		color: var(--color-text-soft);
		text-decoration: none;
		transition: color var(--duration-fast) var(--ease-out);
	}

	.lede-shortcut:hover,
	.lede-shortcut:focus-visible {
		color: var(--color-accent);
	}

	.lede-shortcut:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	/* What is happening now, as a ledger: key, entry, date. */
	.now-ledger {
		grid-area: now;
		margin: var(--space-2xs) 0 0;
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	.now-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: var(--space-2xs) var(--space-md);
		align-items: baseline;
		padding: var(--space-sm) 0;
		border-bottom: var(--rule-hairline) solid var(--color-hairline);
	}

	.now-row dt {
		grid-column: 1 / -1;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	.now-row dd {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		line-height: var(--line-height-snug);
	}

	/* Linked talk and project titles carry the pine prose-link underline so
	 * every clickable work in the current-work rows is clear at rest. */
	.now-row dd a {
		color: var(--color-text-emphasis);
		text-decoration: underline;
		text-decoration-color: var(--color-accent);
		text-decoration-thickness: var(--border-width-thin);
		text-underline-offset: 3px;
		transition:
			color var(--duration-fast) var(--ease-out),
			text-decoration-thickness var(--duration-fast) var(--ease-out);
	}

	.now-row dd a:hover,
	.now-row dd a:focus-visible {
		color: var(--color-accent);
		text-decoration-thickness: var(--border-width-medium);
	}

	.now-row dd a:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	.now-row .now-when {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		letter-spacing: var(--tracking-figures);
		color: var(--color-text);
		white-space: nowrap;
	}

	/* A grouped key's later entries sit a step below the first, with no
	 * hairline between: the entries belong to one key. */
	.now-row .now-also {
		padding-top: var(--space-xs);
	}

	/* The next talk is the current thing: its key and date take the accent. */
	.now-row--next dt,
	.now-row--next .now-when {
		color: var(--color-accent);
	}

	@media (--2xs-down) {
		.home-lede {
			grid-template-columns: minmax(0, 1fr) 4.75rem;
			column-gap: var(--space-sm);
		}

		.home-name {
			font-size: var(--font-size-lg);
		}

		.home-thesis {
			font-size: var(--font-size-xl);
		}
	}

	@media (--md) {
		.home-shell {
			padding-top: var(--space-xl);
		}

		.home-lede {
			grid-template-columns: minmax(0, 1fr) 15rem;
			grid-template-areas:
				'dateline dateline'
				'name portrait'
				'thesis portrait'
				'now now';
			column-gap: var(--space-2xl);
			row-gap: var(--space-md);
			padding-top: var(--space-md);
		}

		.lede-dateline {
			margin-bottom: var(--space-xs);
			padding-bottom: var(--space-sm);
		}

		.home-name {
			align-self: start;
			font-size: var(--font-size-2xl);
		}

		.home-thesis {
			margin-top: 0;
			max-width: 30ch;
			font-size: var(--font-size-2xl);
			line-height: var(--line-height-snug);
		}

		.lede-shortcuts {
			display: none;
		}

		/* The portrait stands as tall as the name and thesis beside it, cropped
		 * rather than stretched, and never taller than a portrait plate. */
		.home-portrait {
			--portrait-max: 21rem;
			display: flex;
			align-self: stretch;
			max-height: var(--portrait-max);
		}

		.home-portrait .plate {
			height: 100%;
			aspect-ratio: auto;
			object-position: 50% 25%;
		}

		.now-ledger {
			margin-top: var(--space-sm);
		}

		.now-row {
			grid-template-columns: 7.5rem minmax(0, 1fr) auto;
			column-gap: var(--space-lg);
		}

		.now-row dt {
			grid-column: auto;
		}

		/* The key hangs beside every entry it heads. */
		.now-row--group dt {
			grid-row: span 2;
		}
	}

	@media (--lg) {
		.home-lede {
			grid-template-columns: minmax(0, 1fr) 18.75rem;
			column-gap: var(--space-3xl);
		}

		.home-portrait {
			--portrait-max: 26rem;
		}

		.home-thesis {
			font-size: var(--font-size-3xl);
		}
	}

	/* ---- Publications | Digital humanities ----------------------------- */

	.home-columns {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
	}

	.home-col-title {
		margin-bottom: var(--space-lg);
	}

	/* Side by side from --lg, a hairline down the gutter. Each column keeps the
	 * 3px rule that opens it, so the rule runs the full width across both. */
	@media (--lg) {
		.home-columns {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.home-col + .home-col {
			margin-top: 0;
			padding-left: var(--space-xl);
			border-left: var(--rule-hairline) solid var(--color-hairline);
		}

		.home-col:first-child {
			padding-right: var(--space-xl);
		}
	}

	.covers {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-md);
		list-style: none;
		margin: 0 0 var(--space-lg);
		padding: 0;
	}

	.cover {
		display: flex;
		flex-direction: column;
		gap: var(--space-2xs);
		color: var(--color-text-emphasis);
		text-decoration: none;
	}

	.cover:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	.cover-plate {
		aspect-ratio: 2 / 3;
		margin-bottom: var(--space-2xs);
		border-color: var(--color-primary);
	}

	.cover-year {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	.cover-title {
		font-family: var(--font-family-serif);
		font-style: italic;
		font-size: var(--font-size-sm);
		line-height: var(--line-height-caption);
	}

	.cover:hover .cover-title,
	.writing-row:hover .writing-title,
	.dh-title a:hover {
		text-decoration: underline;
		text-decoration-color: var(--color-accent);
		text-underline-offset: 0.2em;
	}

	/* The ledger rows here are links: no hanging key wider than a year, unless
	 * a forthcoming work is listed, when every key widens to hold the word on
	 * one line and the titles stay aligned. */
	.writing {
		--ledger-key-w: 3.5rem;
		list-style: none;
		margin: 0;
		padding: 0;
		border-bottom: var(--rule-hairline) solid var(--color-hairline);
	}

	.writing--forthcoming {
		--ledger-key-w: 6.5rem;
	}

	.writing-row {
		padding-block: var(--space-sm);
		color: var(--color-text-emphasis);
		text-decoration: none;
	}

	.writing-row:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
	}

	.writing .ledger-key {
		font-size: var(--font-size-xs);
	}

	.writing-title {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		line-height: var(--line-height-snug);
	}

	.writing-venue {
		font-family: var(--font-family-serif);
		font-style: italic;
		font-size: var(--font-size-sm);
		color: var(--color-text-soft);
	}

	.dh-group {
		margin: 0 0 var(--space-md);
		padding-bottom: var(--space-2xs);
		border-bottom: var(--rule-hairline) solid var(--color-hairline);
	}

	.dh-list {
		display: grid;
		gap: var(--space-lg);
		list-style: none;
		margin: 0 0 var(--space-xl);
		padding: 0;
	}

	.dh-card {
		display: grid;
		grid-template-columns: 8rem minmax(0, 1fr);
		gap: var(--space-md);
		align-items: start;
	}

	.dh-list--apps .dh-card {
		grid-template-columns: 7rem minmax(0, 1fr);
	}

	@media (--md) {
		.dh-card {
			grid-template-columns: 13rem minmax(0, 1fr);
		}

		.dh-list--apps .dh-card {
			grid-template-columns: 8.5rem minmax(0, 1fr);
		}
	}

	.dh-plate {
		aspect-ratio: 16 / 9;
		object-position: top left;
		border-color: var(--color-primary);
	}

	.dh-title {
		margin: 0 0 var(--space-2xs);
		font-family: var(--font-family-display);
		font-variation-settings: var(--font-variation-headline);
		font-weight: 750;
		font-size: var(--font-size-lg);
		line-height: 1.1;
		letter-spacing: var(--tracking-display-sm);
	}

	.dh-title a {
		color: var(--color-text-emphasis);
		text-decoration: none;
	}

	.dh-blurb {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-snug);
		color: var(--color-text-soft);
	}

	.dh-stats {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-xs) var(--space-lg);
		margin: var(--space-sm) 0 0;
	}

	/* Value above label, as the eye reads a figure; the markup keeps dt first. */
	.dh-stats div {
		display: flex;
		flex-direction: column-reverse;
	}

	.dh-stat-value {
		margin: 0;
		font-family: var(--font-family-display);
		font-variation-settings: var(--font-variation-display);
		font-weight: 850;
		font-size: var(--font-size-xl);
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--color-text-emphasis);
	}

	.dh-stat-label {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	/* Where to get the app: each store is a real link, with the store's mark,
	 * because installing is what a reader does next. */
	.dh-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 var(--space-md);
		margin: var(--space-2xs) 0 0;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		color: var(--color-text-light);
	}

	/* The links stand alone rather than inside a sentence, so each has a box a
	 * pointer can hit; a coarse one gets the 44px floor (the Touch Floor Rule). */
	.dh-store {
		display: inline-flex;
		align-items: center;
		min-height: var(--space-8);
		gap: var(--space-2xs);
		color: var(--color-text-emphasis);
		text-decoration: underline;
		text-decoration-color: var(--color-accent);
		text-underline-offset: 0.25em;
		transition: color var(--duration-fast) var(--ease-out);
	}

	.dh-store:hover {
		color: var(--color-accent);
	}

	.dh-store:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	@media (--touch) {
		.lede-shortcut {
			min-height: var(--space-11);
			min-width: var(--space-11);
		}

		.dh-store {
			min-height: var(--space-11);
		}
	}

	@media (--reduced-motion) {
		.lede-shortcut,
		.now-row dd a,
		.dh-store {
			transition: none;
		}
	}

	/* ---- About ----------------------------------------------------------- */

	/* The heading sits above the prose, like every other section on the page.
	 * From --md the prose fills the rail in two columns ruled like the
	 * publications and digital-humanities columns above it; a column is never
	 * narrower than 20rem, so a rail too narrow for two sets one, full width.
	 * A paragraph never breaks across the columns. */
	.home-about .section-title {
		margin-bottom: var(--space-lg);
	}

	.home-about :global(.home-prose) {
		padding: 0;
		max-width: var(--measure-prose);
	}

	.home-about :global(.home-prose > p) {
		font-size: var(--font-size-prose);
		line-height: var(--line-height-relaxed);
	}

	@media (--md) {
		.home-about :global(.home-prose) {
			max-width: none;
			columns: 2 20rem;
			column-gap: var(--space-xl);
			column-rule: var(--rule-hairline) solid var(--color-hairline);
		}

		.home-about :global(.home-prose > p) {
			break-inside: avoid-column;
			margin-top: 0;
		}
	}

	@media (--lg) {
		.home-about :global(.home-prose) {
			column-gap: var(--space-2xl);
		}
	}

	@media print {
		.lede-shortcuts {
			display: none;
		}

		.home-portrait {
			max-width: 10rem;
		}
	}
</style>
