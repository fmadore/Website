<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		children,
		variant = 'default',
		additionalClasses = ''
	}: {
		children: Snippet;
		variant?: 'default' | 'compact' | 'emphasized' | 'featured';
		additionalClasses?: string;
	} = $props();

	// Combine classes based on variant and additional classes
	const baseClasses = 'page-intro ';
	const variantClasses = {
		default: 'page-intro--default',
		compact: 'page-intro--compact',
		emphasized: 'page-intro--emphasized',
		featured: 'page-intro--featured'
	};

	const combinedClasses = $derived(
		`${baseClasses} ${variantClasses[variant]} ${additionalClasses}`.trim()
	);
</script>

<div class={combinedClasses}>
	{@render children()}
</div>

<style>
	/*
	 * PageIntro — editorial standfirst, not a tinted callout box.
	 * Magazine convention: the deck below the headline is set larger than
	 * body copy, in the serif, in a softer ink — no background, no border,
	 * no shadow. The previous primary-tinted rounded tile made every list
	 * page open with "a sentence in a box"; this lets the type do the work
	 * (brief principle 1) and keeps content on paper (principle 3).
	 */
	.page-intro {
		font-family: var(--font-family-serif);
		font-style: italic;
		/* The Standfirst step and pitch, as `.standfirst` sets them on the index
		 * mastheads: this deck ran a size and a leading of its own. */
		font-size: var(--font-size-lg);
		line-height: var(--line-height-normal);
		color: var(--color-text-soft);
		margin-bottom: var(--space-xl);
		max-width: var(--measure-standfirst);
	}

	.page-intro--compact {
		font-size: var(--font-size-lg);
		margin-bottom: var(--space-lg);
	}

	/* Emphasized / featured — same standfirst voice, one step louder.
	 * Differentiation through scale and ink, not through tinted boxes. */
	.page-intro--emphasized,
	.page-intro--featured {
		font-size: var(--font-size-xl);
		color: var(--color-text);
		margin-bottom: var(--space-2xl);
	}

	/* Typography enhancements */
	.page-intro :global(p) {
		margin: 0;
		line-height: inherit;
	}

	.page-intro :global(p + p) {
		margin-top: var(--space-md);
	}

	/* Prose links: `.page-intro` opts into the prose-link idiom in
	 * `base/typography.css` (ink text, 1px pine underline, pine + 2px on
	 * hover/focus), which owns it alone. This block was a third verbatim copy
	 * of that idiom — the kind that drifts one declaration at a time. The
	 * focus outline below is this component's own and stays. */

	.page-intro :global(a:focus-visible) {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
		border-radius: 0;
	}

	.page-intro :global(em) {
		font-style: italic;
	}

	.page-intro :global(strong) {
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-emphasis);
	}

	/* Dark mode — same standfirst, softer warm ink against slate. */
	:global(html.dark) .page-intro {
		color: var(--color-text-light);
	}

	:global(html.dark) .page-intro--emphasized,
	:global(html.dark) .page-intro--featured {
		color: var(--color-text);
	}

	/* Responsive design - mobile first, so this targets smaller screens */
	@media (--sm-down) {
		.page-intro {
			font-size: var(--font-size-lg);
			margin-bottom: var(--space-lg);
		}

		.page-intro--compact {
			font-size: var(--font-size-body);
			margin-bottom: var(--space-md);
		}

		.page-intro--emphasized,
		.page-intro--featured {
			font-size: var(--font-size-lg);
			margin-bottom: var(--space-lg);
		}
	}

	/* Motion: the prose-link idiom carries its own reduced-motion guard in
	 * `base/typography.css`; this component sets no transition of its own. */
</style>
