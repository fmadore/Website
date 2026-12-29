<script lang="ts">
	import SEO from '#lib/SEO.svelte';
	import { pageTitle } from '#lib/utils/siteHelpers.ts';
	import { createSectionBreadcrumbs } from '#lib/utils/jsonLdSchemas.ts';
	import { resolve } from '$app/paths';
	import { assetHref } from '#lib/utils/paths.ts';
	import { goto, snapshot } from '$app/navigation';
	import { page } from '$app/state';
	import { browser } from '$app/env';
	import FacetCombobox from '#lib/components/entity-index/FacetCombobox.svelte';
	import Pagination from '#lib/components/molecules/Pagination.svelte';
	import { usePagination } from '#lib/utils/pagination.svelte.ts';
	import { allDhProjectSummaries as allDhProjects } from '#lib/data/digital-humanities/summaries.ts';
	import { buildSrcset, imageDimensions, plateSetWhole } from '#lib/utils/imageVariants.ts';
	import { plateFallback } from '#lib/attachments/plateFallback.ts';
	import { formatProjectPeriod } from '#lib/utils/projectPeriod.ts';
	import { BUILT_AT } from '#lib/utils/buildDate.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';
	import { applicationLine } from '#lib/utils/projectGroups.ts';

	// Breadcrumbs for this section
	const breadcrumbs = createSectionBreadcrumbs(
		'Digital Humanities & Software',
		'/digital-humanities'
	);

	const PER_PAGE = 8;

	/**
	 * Responsive sizes for the flagship archival plate, its paired companion
	 * plates, and the catalogue entry plates (112px on phones, 216px from --md).
	 */
	const DOSSIER_PLATE_SIZES =
		'(max-width: 1023px) calc(100vw - 2rem), (max-width: 1279px) 48vw, 576px';
	const DOSSIER_COMPANION_SIZES =
		'(max-width: 1023px) calc(50vw - 1.25rem), (max-width: 1279px) 24vw, 284px';
	const ENTRY_PLATE_SIZES = '(max-width: 767px) 112px, 216px';

	// Focal positions tuned per screenshot/plate so titles, counts, archival
	// clippings and visualisations stay readable in the 16:9 catalogue frame.
	const ENTRY_PLATE_FOCUS: Readonly<Record<string, string>> = {
		amira: 'center top',
		'burkina-faso-digital-exhibits': 'left top',
		'global-heshmat': '28% 55%',
		'iwac-ai-pipelines': 'left top',
		kalamu: 'left center',
		'live-translation': 'center',
		remoboko: 'center 35%',
		'zmo-visualisations': 'left 60%'
	};

	// Descriptive alt text for archival and visual plates that add primary-source
	// detail beyond the project title; plain interface screenshots stay empty.
	const ENTRY_PLATE_ALT: Readonly<Record<string, string>> = {
		amira:
			'Africa Multiple Interactive Research Atlas (AMIRA) interface listing 3,793 research items, 92 projects, 2,086 people and 686 organisations.',
		'burkina-faso-digital-exhibits':
			'1981 L’Observateur newspaper clipping on hajj pilgrims from Ouagadougou beside the exhibit entry on the National Pilgrimage Commission.',
		'islam-burkina-faso-collection':
			'Banner collage of Burkinabe Islamic periodicals including La Preuve, Le CERFIste and An-Nasr beside the Grand Mosque.',
		'iwac-ai-pipelines':
			'AI-NER-Validator annotating a French Ivorian newspaper article on Ramadan with extracted subjects and periodicals.',
		kalamu:
			'Editorial illustration of a newspaper, handwritten manuscript, cassette recorder and laptop feeding into a highlighted transcript.'
	};

	interface DossierPlate {
		src: string;
		srcset: string | undefined;
		width: number | undefined;
		height: number | undefined;
		alt: string;
		position: string;
	}

	function makeDossierPlate(path: string, alt: string, position = 'left top'): DossierPlate {
		const src = assetHref(path);
		const size = imageDimensions(src);
		return {
			src,
			srcset: buildSrcset(src),
			width: size?.width,
			height: size?.height,
			alt,
			position
		};
	}

	// The active skill filter is carried in the URL (?skill=…) so any filtered
	// view is bookmarkable/shareable. Only read searchParams in the browser.
	let selectedSkill = $derived(browser ? page.url.searchParams.get('skill') : null);

	// Hero apparatus — total project count and the span the record covers. The
	// span is printed by the same formatter the entries and the project masthead
	// use, so the page states a period in one voice rather than three.
	const projectCount = allDhProjects.length;
	const corpusPeriod = (() => {
		const years = allDhProjects
			.map((p) => parseInt(p.years.slice(0, 4), 10))
			.filter((y) => !Number.isNaN(y));
		const earliest = years.length > 0 ? Math.min(...years) : BUILT_AT.getUTCFullYear();
		return formatProjectPeriod(`${earliest}-`);
	})();

	/**
	 * Every project, in the display register, prepared once for both modules.
	 *
	 * `period` is formatted by the shared `formatProjectPeriod`, the same
	 * function the project masthead calls: the page used to print `2026-` raw
	 * here, `2026 —` in the featured module and `2026-` again on the record, so
	 * one field read three ways across two modules of one page.
	 *
	 * Every entry addresses its own record page. A project's live site is a
	 * destination the record states, and states with a label; an index that
	 * sometimes leaves the site instead is the inconsistency the memory note
	 * about IWAC's two entry points already warns about.
	 */
	const projects = allDhProjects.map((project) => {
		const imageUrl = assetHref(project.imageUrl);
		return {
			id: project.id,
			href: resolve('/digital-humanities/[id]', { id: project.id }),
			// Prose fields take the display register; the skill keys stay raw,
			// because they are the values the filter matches.
			title: typesetQuotes(project.title),
			shortDescription: typesetQuotes(project.shortDescription),
			period: formatProjectPeriod(project.years),
			skills: project.skills ?? [],
			featured: Boolean(project.featured),
			// An application's platform, status and licence, set as apparatus in
			// its entry wherever it is printed, so a filtered catalogue that mixes
			// the two groups still says which records are software.
			applicationLine: project.application ? applicationLine(project.application) : undefined,
			imageUrl,
			imageSrcset: buildSrcset(imageUrl),
			imageSize: imageDimensions(imageUrl),
			imageFocus: ENTRY_PLATE_FOCUS[project.id],
			imageAlt: ENTRY_PLATE_ALT[project.id] ?? '',
			plateWhole: plateSetWhole(imageUrl, '16 / 9')
		};
	});

	// Skill facet — frequency of every method across all projects, most used
	// first. Drives the catalogue's chips and the combobox behind them.
	const skillCounts = (() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- build-time tally, not reactive state
		const freq = new Map<string, number>();
		for (const project of allDhProjects) {
			for (const skill of project.skills ?? []) {
				freq.set(skill, (freq.get(skill) ?? 0) + 1);
			}
		}
		return Array.from(freq.entries()).sort((a, b) =>
			b[1] === a[1] ? a[0].localeCompare(b[0]) : b[1] - a[1]
		);
	})();

	const skillOptions = skillCounts.map(([skill]) => skill);
	const skillCountMap: Record<string, number> = Object.fromEntries(skillCounts);

	/**
	 * The printed head of the facet: the seven most-used methods, frequency
	 * ranked, as real data. The tail — sixty more values, half of them used
	 * once — is reached by typing rather than by unfolding ten rows of chips
	 * over the catalogue (the 2.2 finding, same shape).
	 *
	 * A value the cut hides is merged back in whenever it is the active filter,
	 * so a `?skill=Rust` deep link always renders a chip that can switch it off
	 * in place rather than only through the note below.
	 */
	const PRIMARY_SKILLS = 7;
	const visibleSkills = $derived.by(() => {
		const head = skillCounts.slice(0, PRIMARY_SKILLS);
		if (!selectedSkill || head.some(([skill]) => skill === selectedSkill)) return head;
		return [...head, [selectedSkill, skillCountMap[selectedSkill] ?? 0] as [string, number]];
	});

	// Featured projects (flagged in the data), hidden while a skill filter is
	// active so a filtered catalogue is exhaustive. The first is the flagship
	// and takes the broadsheet dossier; any others are ledger entries inside
	// the same section, exactly as on /research.
	const featuredProjects = projects.filter((project) => project.featured);
	const leadProject = featuredProjects[0];
	const otherFeatured = featuredProjects.slice(1);
	const shouldShowFeatured = $derived(!selectedSkill && Boolean(leadProject));

	// When IWAC leads the page, foreground its West African press collage and
	// pair it with two verified IWAC plates — the 1981 L’Observateur hajj
	// exhibit and the live bilingual collection interface — rather than a single
	// homepage screenshot.
	const leadVisual = (() => {
		if (!leadProject) return undefined;
		if (leadProject.id === 'iwac') {
			return {
				primary: makeDossierPlate(
					'/images/research/IWAC.webp',
					'Collage of West African press clippings, Islamic magazine covers and mosques from the Islam West Africa Collection, including the headline ‘L’Union islamique appelle les acteurs politiques au dialogue’.',
					'50% 45%'
				),
				companions: [
					makeDossierPlate(
						'/images/digital-humanities/burkina-faso-digital-exhibits.webp',
						'1981 L’Observateur newspaper clipping on hajj pilgrims from Ouagadougou in the IWAC digital exhibit.',
						'10% top'
					),
					makeDossierPlate(
						'/images/digital-humanities/IWAC.webp',
						'Islam West Africa Collection home interface listing 20,944 items, 5,073 index entries, 86 newspapers and 6 countries.',
						'left top'
					)
				],
				caption:
					'Fig. 1. West African press clippings and Islamic periodicals in IWAC, paired with the 1981 L’Observateur hajj exhibit and the live collection interface.'
			};
		}
		return {
			primary: {
				src: leadProject.imageUrl,
				srcset: leadProject.imageSrcset,
				width: leadProject.imageSize?.width,
				height: leadProject.imageSize?.height,
				alt: leadProject.imageAlt,
				position: leadProject.imageFocus ?? 'left top'
			},
			companions: [] as DossierPlate[],
			caption: undefined
		};
	})();
	const leadSkills = leadProject?.skills.slice(0, 8) ?? [];

	// Software & applications: the standalone apps, given their own section
	// after the flagship so they are not paged away at the end of the
	// catalogue. Hidden while a method filter is active, like the featured
	// block, because the filtered catalogue then lists every match.
	const applications = projects.filter((project) => project.applicationLine);
	const shouldShowSoftware = $derived(!selectedSkill && applications.length > 0);

	// Catalogue list: when filtering by skill, every matching record (featured
	// and applications included) so the filter is complete; otherwise the
	// digital humanities projects the two sections above do not already print.
	const catalogueProjects = $derived(
		selectedSkill
			? projects.filter((project) => project.skills.includes(selectedSkill))
			: projects.filter((project) => !project.featured && !project.applicationLine)
	);

	// The catalogue's own tally. Half the methods on record are used by a single
	// project, so a filtered catalogue really does reach one — and "1 projects"
	// on the page that exists to look precise is not a rounding error.
	const catalogueCount = $derived(
		selectedSkill
			? `${catalogueProjects.length} ${catalogueProjects.length === 1 ? 'entry' : 'entries'}`
			: `${catalogueProjects.length} of ${projectCount} entries`
	);

	// Client-side pagination over the catalogue, back on page 1 whenever the
	// method filter changes the list.
	const pagination = usePagination(() => catalogueProjects, PER_PAGE);

	// The page belongs to the history entry: Back from a project returns to it
	// (see /publications); a shared link never carries one.
	snapshot({
		id: 'dh-catalogue-page',
		capture: () => pagination.page,
		restore: (value: number) => (pagination.page = value)
	});

	function skillHref(skill: string): string {
		return resolve(`/digital-humanities?skill=${encodeURIComponent(skill)}`);
	}

	/** Picking the active value again clears the filter — the chips do the same. */
	function toggleSkill(skill: string) {
		const href = skill === selectedSkill ? resolve('/digital-humanities') : skillHref(skill);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- base-prefixed query string
		void goto(href, { reset: false });
	}

	/** The filter note's way out — the same action the three sibling indexes fire. */
	function clearSkill() {
		void goto(resolve('/digital-humanities'), { reset: false });
	}
</script>

<SEO
	title={pageTitle('Digital Humanities & Software')}
	description="Digital humanities projects and open-source research software by Frédérick Madore, including the Islam West Africa Collection (IWAC), AI-assisted workflows, data visualisation, and the desktop apps Kalamu and Live Translation and Subtitles."
	keywords="digital humanities, research software, IWAC, Islam West Africa Collection, AI, OCR, transcription, data visualisation, Kalamu, Frédérick Madore"
	{breadcrumbs}
	pageType="CollectionPage"
/>

<div class="py-8">
	<!-- HERO — the 4px masthead rule, a mono infrastructure eyebrow, the
		     shared Archivo `.index-title` and a serif standfirst. The head
		     previously carried no rule at all and sat on the wide display axis,
		     so the one index page that is entirely about structured data opened
		     as the least-drawn masthead on the site. -->
	<header class="dh-hero index-masthead">
		<div class="dh-hero-lede">
			<p class="eyebrow dh-hero-eyebrow">
				Infrastructure
				<span class="eyebrow-facts">· {projectCount} entries · {corpusPeriod}</span>
			</p>
			<h1 class="index-title">Digital Humanities &amp; Software</h1>
			<p class="standfirst">
				Not an end in itself, but a response to a concrete problem. After years of fieldwork across
				West Africa, I had accumulated thousands of documents that exceeded what traditional methods
				could process. These projects turn that accumulation into open research infrastructure
				(digital archives, AI-assisted pipelines, interactive visualisations and conversational
				interfaces) so that African historical sources are not only preserved but made usable. The
				applications package the same methods as free, open-source desktop software for colleagues
				who do not write code.
			</p>
		</div>
	</header>

	<!-- FEATURED — one broadsheet dossier for the flagship, ledger entries for
		     any further featured project. The section head is what says this work
		     leads, so no entry carries a badge saying it. -->
	{#if shouldShowFeatured && leadProject && leadVisual}
		<section class="section section--flush" aria-labelledby="dh-featured-heading">
			<div class="section-head">
				<h2 class="section-title" id="dh-featured-heading">Featured</h2>
			</div>

			<article class={['dossier', { 'dossier--paired': leadVisual.companions.length > 0 }]}>
				<figure class="dossier-figure">
					<img
						class="plate dossier-plate"
						style:object-position={leadVisual.primary.position}
						src={leadVisual.primary.src}
						srcset={leadVisual.primary.srcset}
						sizes={leadVisual.primary.srcset ? DOSSIER_PLATE_SIZES : undefined}
						alt={leadVisual.primary.alt}
						width={leadVisual.primary.width}
						height={leadVisual.primary.height}
						loading="eager"
						fetchpriority="high"
						decoding="async"
						{@attach plateFallback}
					/>
					{#if leadVisual.companions.length > 0}
						<div class="dossier-companions">
							{#each leadVisual.companions as companion (companion.src)}
								<img
									class="plate dossier-companion"
									style:object-position={companion.position}
									src={companion.src}
									srcset={companion.srcset}
									sizes={companion.srcset ? DOSSIER_COMPANION_SIZES : undefined}
									alt={companion.alt}
									width={companion.width}
									height={companion.height}
									loading="lazy"
									decoding="async"
								/>
							{/each}
						</div>
					{/if}
					{#if leadVisual.caption}
						<figcaption class="plate-caption">{leadVisual.caption}</figcaption>
					{/if}
				</figure>

				<div class="dossier-body">
					<p class="eyebrow dossier-dateline">{leadProject.period}</p>
					<h3 class="dossier-title">
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pre-resolved route -->
						<a class="link-animated" href={leadProject.href}>{leadProject.title}</a>
					</h3>
					<p class="dossier-desc">{leadProject.shortDescription}</p>
					{#if leadSkills.length > 0}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- skill filter URLs -->
						<p class="apparatus-line dossier-methods">
							{#each leadSkills as skill, i (skill)}
								{#if i > 0}
									<span class="apparatus-line-sep" aria-hidden="true">·</span>
								{/if}
								<a class="no-underline" rel="nofollow" href={skillHref(skill)}>{skill}</a>
							{/each}
						</p>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pre-resolved route -->
					<a class="ledger-action" href={leadProject.href}>
						View project<span aria-hidden="true">&nbsp;→</span>
					</a>
				</div>
			</article>

			{#if otherFeatured.length > 0}
				<div class="ledger ledger--ruled featured-rest">
					{#each otherFeatured as project (project.id)}
						{@render entry(project)}
					{/each}
				</div>
			{/if}
		</section>
	{/if}

	<!-- SOFTWARE & APPLICATIONS — the standalone apps, as ledger entries
		     carrying their platform and status. `#software` is what the
		     navigation's "Software & Applications" item opens. -->
	{#if shouldShowSoftware}
		<section
			class={['section', { 'section--flush': !shouldShowFeatured }]}
			id="software"
			aria-labelledby="dh-software-heading"
		>
			<div class="section-head">
				<h2 class="section-title" id="dh-software-heading">Software &amp; applications</h2>
				<span class="dateline">
					{applications.length}
					{applications.length === 1 ? 'entry' : 'entries'}
				</span>
			</div>
			<div class="ledger ledger--ruled">
				{#each applications as project (project.id)}
					{@render entry(project)}
				{/each}
			</div>
		</section>
	{/if}

	<!-- CATALOGUE — 3px rule, Archivo head with a live count, the methods
		     facet, then ruled ledger entries. Unfiltered, it holds the digital
		     humanities projects the two sections above do not print; filtered by
		     a method, every record that uses it, applications included. -->
	<section
		class={['section', { 'section--flush': !shouldShowFeatured && !shouldShowSoftware }]}
		id="projects"
		aria-labelledby="dh-catalogue-heading"
	>
		<div class="section-head">
			<h2 class="section-title" id="dh-catalogue-heading">
				{selectedSkill ? 'Catalogue' : 'Digital humanities projects'}
			</h2>
			<span class="dateline">{catalogueCount}</span>
		</div>

		<!-- eslint-disable svelte/no-navigation-without-resolve -- skill filter URLs (base-prefixed query strings) -->
		<div class="catalogue-filter">
			<div class="chip-row">
				<!-- "ALL n" — selected (ink fill) when no skill filter is active. -->
				<a
					class={['chip', { 'chip--selected': !selectedSkill }]}
					href={resolve('/digital-humanities')}
					aria-current={!selectedSkill ? 'true' : undefined}
				>
					All <span class="chip-count">{projectCount}</span>
				</a>

				{#each visibleSkills as [skill, count] (skill)}
					<a
						class={['chip', { 'chip--selected': selectedSkill === skill }]}
						href={skillHref(skill)}
						rel="nofollow"
						aria-current={selectedSkill === skill ? 'true' : undefined}
					>
						{skill} <span class="chip-count">{count}</span>
					</a>
				{/each}
			</div>

			<!-- The tail of the facet — sixty more methods — is typed for rather
				     than unfolded over the catalogue. -->
			<div class="catalogue-search">
				<FacetCombobox
					options={skillOptions}
					counts={skillCountMap}
					selected={selectedSkill ? [selectedSkill] : []}
					label="methods"
					ontoggle={toggleSkill}
				/>
			</div>
		</div>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->

		{#if selectedSkill}
			<!-- The same sentence the other three indexes print: what is
				     narrowing, how much of the catalogue survives it, and the way
				     out — one control, `.mono-action`. -->
			<p class="filter-note">
				<span class="filter-note-label">Filtered by method</span>
				<span class="filter-note-value">{selectedSkill}</span>
				<span class="filter-note-count" aria-live="polite">
					{catalogueProjects.length} of {projectCount}
					{projectCount === 1 ? 'entry' : 'entries'}
				</span>
				<button type="button" class="mono-action" onclick={clearSkill}>
					Clear all <span aria-hidden="true">✕</span>
				</button>
			</p>
		{/if}

		{#if catalogueProjects.length === 0}
			<p class="catalogue-empty">No projects are filed under “{selectedSkill}”.</p>
			<p class="catalogue-empty">The catalogue holds {projectCount} entries.</p>
		{:else}
			<div class="ledger ledger--ruled" id="dh-catalogue">
				{#each pagination.items as project (project.id)}
					{@render entry(project)}
				{/each}
			</div>

			<Pagination
				page={pagination.page}
				perPage={PER_PAGE}
				total={catalogueProjects.length}
				scrollTargetId="dh-catalogue"
				onchange={(p) => (pagination.page = p)}
			/>
		{/if}
	</section>
</div>

<!--
One catalogue entry, shared by the featured block and the catalogue so a
flagship's sibling and a concluded project are set identically — the section
head above is the only thing that distinguishes them. The period hangs in the
key column, the plate and the record share the content column, and the project's
own methods close the entry as apparatus.
-->
{#snippet entry(project: (typeof projects)[number])}
	<article class="ledger-row dh-entry">
		<span class="ledger-key">{project.period}</span>
		<div class="dh-entry-body">
			{#if project.imageUrl}
				<img
					class={['plate dh-entry-plate', { 'dh-entry-plate--whole': project.plateWhole }]}
					style:object-position={project.plateWhole ? undefined : project.imageFocus}
					src={project.imageUrl}
					srcset={project.imageSrcset}
					sizes={project.imageSrcset ? ENTRY_PLATE_SIZES : undefined}
					alt={project.imageAlt}
					width={project.imageSize?.width}
					height={project.imageSize?.height}
					loading="lazy"
					decoding="async"
				/>
			{/if}
			<div class="ledger-content">
				<h3 class="ledger-title dh-entry-title">
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pre-resolved route -->
					<a class="link-animated" href={project.href}>{project.title}</a>
				</h3>
				<p class="ledger-desc">{project.shortDescription}</p>
				{#if project.applicationLine}
					<p class="apparatus-line">
						<span class="dh-entry-application-key">Application</span>
						{project.applicationLine}
					</p>
				{/if}
				{#if project.skills.length > 0}
					<!-- The record's own methods, set as apparatus rather than as a row
					     of filter controls — see .apparatus-line in ink-signal.css.
					     Each term still activates the catalogue's method filter. -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -- skill filter URLs -->
					<p class="apparatus-line">
						{#each project.skills as skill, i (skill)}
							{#if i > 0}
								<span class="apparatus-line-sep" aria-hidden="true">·</span>
							{/if}
							<a class="no-underline" rel="nofollow" href={skillHref(skill)}>{skill}</a>
						{/each}
					</p>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/if}
			</div>
		</div>
	</article>
{/snippet}

<style>
	/* ===== HERO =====
	 * The rule, its interval and the masthead type come from `.index-masthead`
	 * and `.index-title` in `ink-signal.css` — the same declaration every other
	 * section index takes. What is local is the two-track lede: the written half
	 * left, the counted half right, the finding-aid indexes' own shape. */
	.dh-hero {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-lg);
		margin-bottom: var(--space-2xl);
	}

	.dh-hero-lede {
		min-width: 0;
	}

	.dh-hero-eyebrow {
		margin-bottom: var(--space-sm);
	}

	/* ===== THE FLAGSHIP DOSSIER — plate + headline, one per page ===== */
	.dossier {
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-lg);
		align-items: start;
	}

	.dossier-figure {
		display: grid;
		gap: var(--space-xs);
		margin: 0;
	}

	.dossier-figure .plate-caption {
		margin-top: 0;
	}

	.dossier-figure:global(.plate--missing) .dossier-companions {
		display: none;
	}

	.dossier-plate {
		width: 100%;
		aspect-ratio: 16 / 9;
		height: auto;
		object-fit: cover;
		object-position: left top;
	}

	.dossier-companions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-xs);
	}

	.dossier-companion {
		width: 100%;
		aspect-ratio: 16 / 9;
		height: auto;
		object-fit: cover;
	}

	.dossier-dateline {
		margin-bottom: var(--space-sm);
	}

	.dossier-title {
		font-family: var(--font-family-display);
		font-variation-settings: var(--font-variation-headline);
		font-size: var(--font-size-3xl);
		font-weight: 780;
		letter-spacing: var(--tracking-display);
		line-height: 1.03;
		color: var(--color-text-emphasis);
		margin: 0 0 var(--space-sm);
		text-wrap: balance;
	}

	.dossier-desc {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-lg);
		line-height: var(--line-height-relaxed);
		color: var(--color-text-soft);
		margin: 0 0 var(--space-md);
		max-width: var(--measure-prose);
	}

	.dossier-methods {
		margin-bottom: var(--space-md);
		max-width: var(--measure-prose);
	}

	/* Raise the dossier and filter-clear actions to 12–13px (--font-size-xs) on
	 * matching compact caps tracking. */
	.dossier-body .ledger-action,
	.filter-note .mono-action {
		font-size: var(--font-size-xs);
		letter-spacing: var(--tracking-caps);
	}

	/* Entries under the dossier open a second block inside the same section, so
	 * they need the interval the section rule gives the dossier above them. */
	.featured-rest {
		margin-top: var(--space-2xl);
	}

	/* ===== CATALOGUE FACET ===== */
	.catalogue-filter {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: var(--space-sm) var(--space-lg);
		margin-bottom: var(--space-lg);
	}

	.catalogue-filter .chip-row {
		flex: 1 1 20rem;
	}

	.catalogue-search {
		flex: 0 1 18rem;
		min-width: 12rem;
	}

	/* Skill-filter note — the row itself only. `.filter-note-label` and
	 * `.filter-note-value` are the shared idiom (ink-signal.css) and the clear
	 * is `.mono-action`; this page used to redeclare all three, which is how its
	 * way out ended up muted, 16px tall and a link rather than a control. */
	.filter-note {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-sm);
		margin: 0 0 var(--space-md);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
	}

	/* How much of the catalogue survived the narrowing — tabular so the figure
	 * holds its column as the reader switches methods. */
	.filter-note-count {
		font-variant-numeric: tabular-nums;
		color: var(--color-text-light);
	}

	.catalogue-empty {
		font-family: var(--font-family-serif);
		font-style: italic;
		font-size: var(--font-size-lg);
		color: var(--color-text-light);
		margin: var(--space-lg) 0;
	}

	/* ===== LEDGER ENTRIES =====
	 * The row, its hairline, its padding, its key column and its narrow-measure
	 * collapse all come from the .ledger-row idiom; what is local is the plate
	 * sharing the content column with the record, which is the same shape the
	 * research index uses for the same kind of thing. */
	.dh-entry {
		--ledger-key-w: 8rem;
	}

	.dh-entry-body {
		display: flex;
		gap: var(--space-md);
		align-items: flex-start;
		min-width: 0;
	}

	/* The title's baseline, not the plate's foot, is the one the period keeps. */
	.dh-entry-body > .ledger-content {
		align-self: baseline;
	}

	.dh-entry-plate {
		flex: none;
		width: 112px;
		/* Echo the dossier plate; sources are not all 16:9, so crop. Most are
		 * screenshots titled at the top left, while ENTRY_PLATE_FOCUS adjusts
		 * framing where counts, clippings or artwork sit elsewhere. */
		aspect-ratio: 16 / 9;
		height: auto;
		object-fit: cover;
		object-position: left top;
	}

	/* A banner lettered from edge to edge has no edge to spare. */
	.dh-entry-plate--whole {
		object-fit: contain;
		object-position: center;
	}

	/* .ledger-title carries the serif cast; the two declarations here replace
	 * what the global h1–h3 rule adds on top of it (a display tracking and a
	 * width axis that belong to Archivo, not to a serif record title) with the
	 * serif title tracking. */
	.dh-entry-title {
		letter-spacing: var(--tracking-title);
		font-variation-settings: normal;
	}

	/* The key of the application line, in the weight the CV's address keys
	 * take: it names what the figures after it describe. */
	.dh-entry-application-key {
		margin-right: var(--space-2);
		font-weight: var(--font-weight-bold);
	}

	/* Tighten the long project index intro on phones via typography so the
	 * featured dossier appears earlier while keeping every word intact. */
	@media (--sm-down) {
		.dh-hero {
			margin-bottom: var(--space-xl);
		}

		.dh-hero-lede .index-title {
			font-size: var(--font-size-3xl);
			margin-bottom: var(--space-sm);
		}

		.dh-hero-lede .standfirst {
			font-size: var(--font-size-base);
			line-height: var(--line-height-snug);
		}
	}

	@media (--md) {
		.dh-entry-plate {
			width: 13.5rem;
		}
	}

	/* Broadsheet: plate left, headline column right. Not before --lg: half a
	 * tablet is narrower than the headline's longest word. */
	@media (--lg) {
		/* The longest introduction of the section pages, and the only hero with no
		 * strip beside it: from --lg it fills the rail in two columns, as the home
		 * page's About does, instead of running ten lines down half of it. */
		.dh-hero-lede .standfirst {
			max-width: none;
			columns: 2;
			column-gap: var(--space-3xl);
		}

		.dossier {
			grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
			gap: var(--space-2xl);
		}

		.dossier--paired {
			grid-template-columns: minmax(0, 0.95fr) minmax(0, 1fr);
		}

		.dossier-title {
			font-size: var(--font-size-4xl);
		}
	}

	@media print {
		.dossier {
			break-inside: avoid;
		}
	}
</style>
