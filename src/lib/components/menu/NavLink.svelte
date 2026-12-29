<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		href,
		active = false,
		hasDropdown = false,
		onclick,
		// 'hover' (not 'eager'): eager preloading downloads EVERY nav target's
		// route code immediately on load — even for the desktop nav that's
		// display:none on mobile — pulling the whole app (incl. the full
		// publications/communications datasets) into the home page's critical
		// path. 'hover' preloads on pointer-hover (desktop) / touchstart (mobile),
		// so navigation still feels instant with zero upfront cost.
		preloadStrategy = 'hover',
		children,
		...restProps
	}: {
		href: string;
		active?: boolean;
		hasDropdown?: boolean;
		onclick?: (event: MouseEvent) => void;
		preloadStrategy?: 'eager' | 'hover' | 'tap' | 'off';
		children?: Snippet;
		[key: string]: unknown;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- prop passthrough, caller responsible for resolving -->
<a
	{href}
	class={['nav-link', { active }]}
	aria-haspopup={hasDropdown ? 'true' : undefined}
	data-sveltekit-preload-code={preloadStrategy}
	{onclick}
	{...restProps}
>
	{@render children?.()}
	{#if hasDropdown}
		<span class="dropdown-icon" aria-hidden="true">▾</span>
	{/if}
</a>

<!-- eslint-enable svelte/no-navigation-without-resolve -->

<style>
	/* Nav link — the DATA voice: mono, letterspaced caps at the readable xs
	 * tier (12–13px), muted ink. The current section is pine with a persistent
	 * 2px accent underline. */
	.nav-link {
		font-family: var(--font-family-mono);
		color: var(--color-text-soft);
		text-decoration: none;
		font-weight: var(--font-weight-semibold);
		font-size: var(--font-size-xs);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		padding: var(--space-2) 0;
		min-width: var(--space-6);
		transition: color var(--duration-fast) var(--ease-out);
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-1);
		white-space: nowrap;
	}

	/* Underline — a square-cut pine rule that is either drawn or not. The
	 * register is print: no sweep, no growth, no sliding indicator. */
	.nav-link::after {
		content: '';
		position: absolute;
		bottom: calc(-1 * var(--space-0-5));
		left: 0;
		width: 100%;
		height: var(--border-width-medium);
		background-color: var(--color-accent);
		transform: scaleX(0);
		transform-origin: left center;
	}

	.nav-link:hover {
		color: var(--color-text-emphasis);
	}

	/* Only the current section draws the rule: a hovered label answers with
	 * ink, never with a second "current" mark beside the real one. */
	.nav-link.active::after {
		transform: scaleX(1);
	}

	.nav-link.active {
		color: var(--color-accent);
	}

	.dropdown-icon {
		display: inline-block;
		font-size: var(--font-size-xs);
		line-height: 1;
	}

	.nav-link:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
		border-radius: 0;
	}

	@media (--touch) {
		.nav-link {
			min-width: var(--space-11);
			min-height: var(--space-11);
		}
	}

	/* High contrast mode support */
	@media (--high-contrast) {
		.nav-link::after {
			height: calc(var(--border-width-medium) + var(--border-width-thin));
		}
	}

	/* Reduced motion support — the underline no longer animates and the caret
	 * never moved; only the colour shift has anything to guard. */
	@media (prefers-reduced-motion: reduce) {
		.nav-link {
			transition: none;
		}
	}
</style>
