<script lang="ts">
	import { tick } from 'svelte';
	import { browser } from '$app/env';
	import { resolve } from '$app/paths';
	import { basePrefix } from '#lib/utils/paths.ts';
	import {
		buildSrcset,
		imageDimensions,
		isTransparent,
		resolveImagePath
	} from '#lib/utils/imageVariants.ts';
	import { goto } from '$app/navigation';
	import type { ReferenceIndexEntry } from '#lib/types/referenceIndex.ts';
	import { calculateCardPosition, getItemYear } from '#lib/utils/cardPositioning.ts';
	import { author } from '#lib/data/siteConfig.ts';
	import { mastheadFoot } from '#lib/utils/mastheadFoot.ts';
	import { isModifiedClick } from '#lib/utils/modifiedClick.ts';
	import { formatAuthorsWithEtAl } from '#lib/utils/nameUtils.ts';
	import { PUBLICATION_TYPE_BADGE_LABELS } from '#lib/utils/publicationTypeLabels.ts';
	import { COMMUNICATION_TYPE_LIST_LABELS } from '#lib/utils/typeUtils.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	let {
		item,
		itemType,
		referenceElement = null,
		positionClass = '',
		onpointerenter,
		onpointerleave,
		onclose
	}: {
		item: ReferenceIndexEntry;
		itemType: 'publication' | 'communication';
		referenceElement?: HTMLElement | null;
		positionClass?: string;
		onpointerenter?: () => void;
		onpointerleave?: () => void;
		onclose?: () => void;
	} = $props();

	let cardElement = $state<HTMLElement>();
	let isPositioned = $state(false);
	let isClicked = $state(false);

	// Reactive positioning state using Svelte 5 $state
	let shouldPositionBelow = $state(false);
	let cardLeft = $state<string | null>(null);
	let cardTop = $state<string | null>(null);
	let cardBottom = $state<string | null>(null);
	let arrowLeft = $state('50%');
	let cardMaxHeight = $state<string | null>(null);

	const itemUrl = $derived(
		item && itemType
			? itemType === 'publication'
				? resolve('/publications/[id]', { id: item.id })
				: resolve('/communications/[id]', { id: item.id })
			: '#'
	);

	// The picture the lists print beside the same record.
	const imageSrc = $derived(
		resolveImagePath(item.image || item.heroImage?.src, basePrefix()) ?? null
	);
	const imageSize = $derived(imageDimensions(imageSrc));

	const kind = $derived(
		(itemType === 'publication' ? PUBLICATION_TYPE_BADGE_LABELS : COMMUNICATION_TYPE_LIST_LABELS)[
			item.type ?? ''
		]
	);

	// Two dozen names collapse to "et al.", as they do in the lists.
	const byline = $derived(formatAuthorsWithEtAl(item.authors, { mustInclude: author.name }));

	/** Where the work appeared or was given: a title, set in italics, and the rest. */
	const host = $derived.by((): { work?: string; detail?: string } => {
		if (itemType === 'publication') {
			const work = item.journal ?? item.book;
			return work ? { work } : { detail: item.publisher };
		}
		return {
			// An event is filed under its own title: said once.
			work: item.conference === item.title ? undefined : item.conference,
			detail:
				item.type === 'podcast'
					? item.episode
						? `Episode ${item.episode}`
						: undefined
					: [item.location, item.country].filter(Boolean).join(', ')
		};
	});

	// Use $effect to reactively position the card when dependencies change
	$effect(() => {
		if (!browser || !referenceElement || !cardElement) return;

		tick().then(() => {
			setTimeout(() => {
				if (!cardElement || !referenceElement) return;

				requestAnimationFrame(() => {
					if (!cardElement || !referenceElement) return;

					const pos = calculateCardPosition(referenceElement, cardElement, {
						top: mastheadFoot()
					});
					cardLeft = pos.cardLeft;
					cardTop = pos.cardTop;
					cardBottom = pos.cardBottom;
					arrowLeft = pos.arrowLeft;
					shouldPositionBelow = pos.shouldPositionBelow;
					cardMaxHeight = pos.cardMaxHeight;
					isPositioned = true;
				});
			}, 50);
		});
	});

	function handlePointerEnter() {
		onpointerenter?.();
	}

	function handlePointerLeave() {
		onpointerleave?.();
	}

	let navigateTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => clearTimeout(navigateTimer));

	// Handle card click with animation
	async function handleCardClick(event: MouseEvent) {
		// A modified click is the browser's: new tab, new window, download.
		if (isModifiedClick(event)) return;
		event.preventDefault();

		if (isClicked) return;
		isClicked = true;

		// Drop the .positioned class so the card plays its reverse opening
		// animation (opacity 1→0). Without this, the wrapper's display:contents
		// means its out:send fade has no visual effect and the card stays fully
		// visible until the transition tears the node out of the DOM.
		isPositioned = false;

		// Wait for the close animation, then dismiss the parent state and navigate.
		// If the preview is dismissed meanwhile (Escape, outside click), the card
		// unmounts and the effect below cancels the navigation.
		navigateTimer = setTimeout(() => {
			navigateTimer = undefined;
			onclose?.();
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- itemUrl pre-resolved via resolve()
			goto(itemUrl);
		}, 220);
	}
</script>

<div
	bind:this={cardElement}
	class={[
		`preview-card ${positionClass}`,
		{ positioned: isPositioned, 'position-below': shouldPositionBelow, 'card-clicked': isClicked }
	]}
	style:left={cardLeft}
	style:top={cardTop}
	style:bottom={cardBottom}
	style:max-height={cardMaxHeight}
	role="dialog"
	tabindex="-1"
	aria-label="Preview: {item.title}"
	aria-modal="false"
	onpointerenter={handlePointerEnter}
	onpointerleave={handlePointerLeave}
>
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pre-resolved via resolve() -->
	<a href={itemUrl} class="card-link" tabindex="-1" onclick={handleCardClick}>
		<div class={['card-record', { 'card-record--no-plate': !imageSrc }]}>
			{#if imageSrc}
				<!-- The title beside it names the work, so the picture has no name of its own. -->
				<img
					class={['plate card-plate', { 'plate--on-paper': isTransparent(imageSrc) }]}
					src={imageSrc}
					srcset={buildSrcset(imageSrc)}
					sizes="80px"
					alt=""
					width={imageSize?.width}
					height={imageSize?.height}
					decoding="async"
				/>
			{/if}
			<div class="card-content">
				<p class="card-kind">
					{#if kind}<span>{kind}<span aria-hidden="true">&nbsp;·</span></span>{/if}
					<span class="card-date">{typesetQuotes(item.date || getItemYear(item))}</span>
				</p>
				<h4 class="card-title">{typesetQuotes(item.title)}</h4>
				{#if byline}
					<p class="card-byline">{typesetQuotes(byline)}</p>
				{/if}
				{#if host.work}
					<p class="card-byline"><em>{typesetQuotes(host.work)}</em></p>
				{/if}
				{#if host.detail}
					<p class="card-byline">{typesetQuotes(host.detail)}</p>
				{/if}
			</div>
		</div>
		<p class="card-more">View full details<span aria-hidden="true">&nbsp;→</span></p>
	</a>
	<span class="card-arrow" style:left={arrowLeft}></span>
</div>

<style>
	/* A row of the lists, set small: the picture in its gutter, the kind and the
	 * date over the title, then the names and the host. It was a strip of the
	 * picture over a column of text, which cut a cover to a quarter of itself and
	 * made the card taller than the room beside most citations. */
	.preview-card {
		/* Fixed positioning means the popover never affects the surrounding
		 * paragraph text flow and never gets clipped by the reference's inline
		 * box. JS computes top/left from the reference's getBoundingClientRect. */
		position: fixed;
		z-index: var(--z-popover);
		display: flex;
		/* Wide enough for the longest of them to fit above or below its citation
		 * in the 720px of a laptop's window. */
		width: min(440px, calc(100vw - 2rem));
		text-align: left;
		background: var(--color-surface-elevated);
		border: var(--border-width-thin) solid var(--color-border-dark);

		/* Entrance is a plain opacity fade. The `positioned` class drives it, so
		 * the card is never seen before JS has placed it. */
		opacity: 0;
		transition: opacity var(--duration-moderate) var(--ease-out);
	}

	.preview-card.positioned {
		opacity: 1;
	}

	/* The link scrolls, not the card: the arrow stands outside the card's edge
	 * and a card that scrolled would cut it off. */
	.card-link {
		flex: 1;
		min-width: 0;
		overflow-y: auto;
		scrollbar-width: thin;
		padding: var(--space-md);
		color: inherit;
		text-decoration: none;
	}

	.card-record {
		display: grid;
		grid-template-columns: 5rem minmax(0, 1fr);
		gap: var(--space-sm);
		align-items: start;
	}

	.card-record--no-plate {
		grid-template-columns: minmax(0, 1fr);
	}

	/* Whole at any shape, a cover or a wordmark. */
	.card-plate {
		height: auto;
	}

	.card-kind,
	.card-more {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
	}

	.card-kind {
		margin: 0 0 var(--space-1);
		line-height: var(--line-height-snug);
		color: var(--color-text-light);
	}

	/* A date is read whole: one that does not fit goes to the next line. */
	.card-date {
		display: inline-block;
	}

	.card-title {
		margin: 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-medium);
		line-height: var(--line-height-snug);
		letter-spacing: var(--tracking-title);
		color: var(--color-text-emphasis);
	}

	.card-byline {
		margin: var(--space-1) 0 0;
		font-family: var(--font-family-serif);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-snug);
		color: var(--color-text-light);
	}

	.card-more {
		margin: var(--space-sm) 0 0;
		padding-top: var(--space-sm);
		border-top: var(--rule-hairline) solid var(--color-hairline);
		line-height: 1;
		color: var(--color-accent);
	}

	.card-link:hover .card-more,
	.card-link:focus-visible .card-more {
		color: var(--color-accent-dark);
	}

	.card-link:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
	}

	/* Arrow: a small square of the card's own ground turned 45 degrees, two of
	 * its edges drawn, tying the card to its citation. */
	.card-arrow {
		position: absolute;
		bottom: calc(-1 * var(--space-1-5) - var(--border-width-thin));
		left: 50%;
		width: var(--space-3);
		height: var(--space-3);
		background: var(--color-surface-elevated);
		border-right: var(--border-width-thin) solid var(--color-border-dark);
		border-bottom: var(--border-width-thin) solid var(--color-border-dark);
		transform: translateX(-50%) rotate(45deg);
	}

	.position-below .card-arrow {
		bottom: auto;
		top: calc(-1 * var(--space-1-5) - var(--border-width-thin));
		/* Point upward: show the top-left edges instead. */
		border-right: none;
		border-bottom: none;
		border-top: var(--border-width-thin) solid var(--color-border-dark);
		border-left: var(--border-width-thin) solid var(--color-border-dark);
	}

	@media (prefers-reduced-motion: reduce) {
		.preview-card {
			transition: none;
		}
	}

	@media (--high-contrast) {
		.preview-card {
			border-width: var(--border-width-medium);
		}
	}
</style>
