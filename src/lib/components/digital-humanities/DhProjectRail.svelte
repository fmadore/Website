<!--
DhProjectRail — the apparatus rail of a digital-humanities project record.

Rendered into <RecordLayout>'s `railPrimary` slot, so below --lg it sits with
the masthead, ahead of the narrative: what identifies the project and what
opens it.

Built from the shared rail idioms — `.rail-plate` / `.plate`, `.rail-label` +
`.meta-ledger`, `.rail-cta` + `.btn` — so this rail cannot drift from the ones
on /publications/[id], /communications/[id] and /research/<id>.

Why the addresses *are* the catalogue entry. A bibliographic record has a
journal, a publisher, an ISBN, a DOI; a digital project has none of them. What
it has instead is a period (printed in the masthead eyebrow, as on a research
project) and a set of public addresses — a live site, source repositories,
published datasets. Those are the strings a database would hold for this kind
of record, which is the meta-ledger's own test, so they are set as one, with
the group key hanging in the mono column and its addresses stacked beside it.
<RecordLedger> renders a single value per row and these rows hold up to six,
so the markup is written against the idiom directly, exactly as the publication
rail writes its own `.rail-plate` and `.cite-block`.

The accent marks the live project once, and only once: as the button when the
record has a single front door, and as the ledger's Site row when it has
several and no one of them can be called "the project" without picking. A
record with no site at all — a module, a pipeline, a dataset — carries no
accent, which is correct: a repository is not "the current thing".

An application's front door is where it is installed, not its website: when
the record carries an `application` block, its store install addresses become
the action stack (the first taking the pine accent, any second store an ink
outline under the Scarcity Rule), and an Application ledger (platform, status,
licence, interface languages) sits above the addresses, which is what a
reader checks before installing anything.
-->
<script lang="ts">
	import Icon from '@iconify/svelte';
	import ExternalLink from '#lib/components/atoms/ExternalLink.svelte';
	import { basePrefix } from '#lib/utils/paths.ts';
	import type { DigitalHumanitiesProject, ProjectLink } from '#lib/types/digitalHumanities.ts';
	import {
		groupProjectLinks,
		projectLinkText,
		projectStoreLinks,
		storeLinkIcon
	} from '#lib/utils/projectLinks.ts';
	import { resolveImagePath } from '#lib/utils/imageVariants.ts';
	import RecordPlate from '#lib/components/molecules/RecordPlate.svelte';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';
	import RecordLedger, { type MetaRow } from '#lib/components/molecules/RecordLedger.svelte';
	import { applicationStatusLabel } from '#lib/utils/projectGroups.ts';

	interface Props {
		project: DigitalHumanitiesProject;
	}

	let { project }: Props = $props();

	// Plate — the dedicated hero when the record carries one, else the image the
	// catalogue entry uses. Intrinsic dimensions come from the generated variant
	// manifest, so the box is reserved before the bytes arrive; the sources are
	// not one ratio and there is only one plate per page, so it is printed at
	// its own rather than cropped to a common one.
	const plateSrc = $derived(
		resolveImagePath(project.heroImageUrl ?? project.imageUrl, basePrefix())
	);

	// The project's public addresses, grouped site / code / data.
	const linkGroups = $derived(groupProjectLinks(project));

	/**
	 * The address(es) that serve as the rail's call to action: an application's
	 * store install listings (first in pine accent, any further store outlined),
	 * or a project's single site link. With two or three sites — a bilingual
	 * pair, a set of named exhibits — no single one is the front door, so the
	 * button is withheld rather than picking arbitrarily.
	 */
	const ctaLinks = $derived.by((): ProjectLink[] => {
		if (project.application) {
			const stores = projectStoreLinks(project);
			if (stores.length > 0) return stores;
		}
		const sites = linkGroups.find((group) => group.type === 'site')?.links ?? [];
		return sites.length === 1 ? sites : [];
	});

	// A bare URL is the project's own address, so the button names the errand;
	// an authored label already names the destination, so it is kept. An
	// install address names where the application is installed from.
	function ctaLabel(link: ProjectLink): string {
		if (link.type === 'install')
			return link.label ? `Install from ${typesetQuotes(link.label)}` : 'Install';
		return link.label ? typesetQuotes(link.label) : 'Open project';
	}

	/** An address cut after each slash, where a long one may turn the line. */
	const addressRuns = (link: ProjectLink) => typesetQuotes(projectLinkText(link)).split(/(?<=\/)/);

	// What a reader checks before installing: where it runs, whether it is
	// released, and under what licence.
	const applicationRows = $derived.by((): MetaRow[] => {
		const app = project.application;
		if (!app) return [];
		const rows: MetaRow[] = [
			{ key: 'Platform', value: app.operatingSystem },
			{ key: 'Status', value: applicationStatusLabel(app.status) }
		];
		// The key already says licence, so the value is the bare identifier.
		if (app.licence) rows.push({ key: 'Licence', value: app.licence });
		if (app.interfaceLanguages?.length)
			rows.push({ key: 'Interface', value: app.interfaceLanguages.join(', ') });
		return rows;
	});

	/**
	 * A record whose whole address list *is* the button below it prints no
	 * ledger. Six of the sixteen projects have exactly one public address, and
	 * the rail set it twice — a one-row `Addresses` ledger with a single link,
	 * then the same URL as the accent button under it. A ledger of one row that
	 * restates its own call to action is apparatus about nothing.
	 */
	const ledgerIsTheCta = $derived(
		ctaLinks.length === 1 && linkGroups.length === 1 && (linkGroups[0]?.links.length ?? 0) === 1
	);
</script>

<!-- No caption: the records carry no authored provenance for these plates,
     and a caption that restates the headline is not a caption. -->
<RecordPlate src={plateSrc} alt="" />

<RecordLedger rows={applicationRows} label="Application" />

<!-- When the one address is the button, the ledger is withheld on screen but
     printed on paper, where the button does not print and the address is the
     only way to the project (the Paper Rule). -->
{#if linkGroups.length > 0}
	<div class={{ 'addresses--print-only': ledgerIsTheCta }}>
		<h2 class="rail-label">Addresses</h2>
		<dl class="meta-ledger">
			{#each linkGroups as group (group.type)}
				<div class="meta-row">
					<dt class="meta-key">{group.key}</dt>
					<dd
						class={[
							'meta-value address-stack',
							{ 'meta-value--accent': group.type === 'site' && ctaLinks.length === 0 }
						]}
					>
						{#each group.links as link (link.url)}
							<ExternalLink class="meta-link" href={link.url} glyph>
								{#each addressRuns(link) as run, index (index)}{#if index > 0}<wbr
										/>{/if}{run}{/each}
							</ExternalLink>
						{/each}
					</dd>
				</div>
			{/each}
		</dl>
	</div>
{/if}

{#if ctaLinks.length > 0}
	<div class="rail-cta">
		{#each ctaLinks as link, i (link.url)}
			{const icon = $derived(storeLinkIcon(link))}
			<ExternalLink
				class="btn {i === 0 ? 'btn-accent' : 'btn-outline-primary'} btn-block"
				href={link.url}
				glyph
			>
				{#if icon}
					<Icon {icon} width="16" height="16" aria-hidden="true" />
				{/if}
				{ctaLabel(link)}
			</ExternalLink>
		{/each}
	</div>
{/if}

<style>
	.addresses--print-only {
		display: none;
	}

	@media print {
		.addresses--print-only {
			display: block;
		}
	}

	/* Several addresses of one kind stack down the value column rather than
	 * running together: each is a whole string a reader may copy, and the mono
	 * value already breaks long words across lines. */
	.address-stack {
		display: flex;
		flex-direction: column;
		/* Sized so that two addresses on successive lines sit one hit box apart:
		 * the 24px target below overhangs its line by half the difference on
		 * each side, and this gap is exactly that difference, so neighbouring
		 * targets touch but never overlap. */
		gap: calc(var(--space-6) - 1lh);
	}

	/* Every address is a 24px-tall target on every pointer (WCAG 2.5.8): the
	 * mono value line is ~15px on its own. The box grows through padding and
	 * gives the growth back through margin, so a single-address row keeps the
	 * ledger's rhythm and the row height is untouched; only a stack of several
	 * opens up, by the gap above. The 44px coarse-pointer floor that
	 * `.ledger-action` takes is deliberately not applied here: these are
	 * addresses that wrap, and 44px boxes on a 24px pitch would overlap each
	 * other and the key beside them. */
	.address-stack :global(a) {
		display: block;
		padding-block: calc((var(--space-6) - 1lh) / 2);
		margin-block: calc((1lh - var(--space-6)) / 2);
	}
</style>
