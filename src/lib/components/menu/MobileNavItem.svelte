<script lang="ts">
	// One entry of the mobile menu contents — the mono section label plus a
	// separate disclosure control for its optional sub-index of record titles.
	// Split out of MobileMenu.svelte, which keeps the container and masthead.
	import type { SiteNavItem } from '#lib/data/navigation.ts';
	import {
		isNavItemCurrent,
		normalizeNavPath as normalize
	} from '#lib/components/menu/navMatch.ts';
	import { page } from '$app/state';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	let {
		item,
		expanded = false,
		ontoggle,
		onnavigate
	}: {
		item: SiteNavItem;
		expanded?: boolean;
		ontoggle?: () => void;
		onnavigate: () => void;
	} = $props();

	// Current pathname, used for highlighting the active nav entry — mirrors the
	// desktop NavLink active treatment (pine text + accent marker).
	const currentPath = $derived(page.url.pathname);

	// Sub-entries mark an exact match only, and never one that merely repeats
	// the parent's own path ("All Publications" under "Publications"): that row
	// is a shortcut back to the section its parent already marks, and lighting
	// both cost the pine mark its meaning.
	function isSubCurrent(path: string): boolean {
		if (path.startsWith('http')) return false;
		if (normalize(path) === normalize(item.path)) return false;
		return normalize(path) === normalize(currentPath);
	}

	// A nav entry is "current" when the route matches its path, is nested
	// beneath it, or falls under one of its `match` prefixes (`navMatch.ts`,
	// shared with NavItemWithDropdown).
	const current = $derived(isNavItemCurrent(item, currentPath));
	const hasDropdown = $derived(!!item.dropdown?.length);
	const submenuId = $derived(
		`mobile-submenu-${normalize(item.path)
			.replace(/[^a-z0-9]+/gi, '-')
			.replace(/^-+|-+$/g, '')}`
	);
</script>

<li class="mobile-nav-item">
	<div class="mobile-nav-row">
		<!-- eslint-disable svelte/no-navigation-without-resolve -- path pre-resolved in navigation data -->
		<a
			href={item.path}
			class={['mobile-nav-link', { current }]}
			aria-current={current ? 'page' : undefined}
			onclick={onnavigate}
		>
			{typesetQuotes(item.name)}
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->

		{#if hasDropdown}
			<button
				type="button"
				class={['btn-bare mobile-nav-toggle', { expanded }]}
				aria-expanded={expanded}
				aria-controls={submenuId}
				aria-label={expanded ? `Collapse ${item.name} submenu` : `Expand ${item.name} submenu`}
				onclick={ontoggle}
			>
				<span class="mobile-nav-toggle-glyph" aria-hidden="true">▾</span>
			</button>
		{/if}
	</div>

	{#if hasDropdown && item.dropdown}
		<ul
			id={submenuId}
			class="mobile-dropdown"
			aria-label={`${item.name} submenu`}
			hidden={!expanded}
		>
			{#each item.dropdown as subItem (subItem.path)}
				{const subCurrent = $derived(isSubCurrent(subItem.path))}
				{const isExternal = $derived(subItem.path.startsWith('http'))}
				<li class="mobile-dropdown-item">
					<!-- eslint-disable svelte/no-navigation-without-resolve -- path pre-resolved in navigation data -->
					<a
						href={subItem.path}
						class={['mobile-dropdown-link', { current: subCurrent }]}
						aria-current={subCurrent ? 'page' : undefined}
						onclick={onnavigate}
						target={isExternal ? '_blank' : null}
						rel={isExternal ? `noopener noreferrer${subItem.rel ? ` ${subItem.rel}` : ''}` : null}
					>
						{typesetQuotes(subItem.name)}{#if isExternal}<span
								class="external-mark"
								aria-hidden="true"
							>
								&nbsp;↗
							</span><span class="sr-only">&nbsp;(opens in new tab)</span>{/if}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			{/each}
		</ul>
	{/if}
</li>

<style>
	/* Each entry sits over a hairline rule — ink-coloured, never gray. */
	.mobile-nav-item {
		border-bottom: var(--rule-hairline) solid var(--color-hairline);
	}

	/* Top-level row pairs the direct section link with an optional 44px+
	 * disclosure button so readers can either navigate immediately or expand
	 * the child list. */
	.mobile-nav-row {
		display: flex;
		align-items: stretch;
	}

	/*
	 * Nav entries — the DATA voice: Spline Sans Mono, uppercase, letterspaced,
	 * muted ink. Matches the desktop NavLink. The current section is pine
	 * with a persistent square-cut accent marker on the left.
	 */
	.mobile-nav-link {
		flex: 1;
		min-width: 0;
		display: grid;
		place-items: center start;
		min-height: 3rem;
		padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
		color: var(--color-text-soft);
		text-decoration: none;
		font-family: var(--font-family-mono);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		line-height: var(--line-height-snug);
		position: relative;
		transition: color var(--duration-fast) var(--ease-out);
	}

	/* Left marker — a square-cut pine rule, either drawn or not. No transition:
	 * a marker that grows out of the edge is a sliding indicator, which the
	 * navigation rule forbids. `NavLink` draws its underline the same way. */
	.mobile-nav-link::before {
		content: '';
		position: absolute;
		left: 0;
		top: 50%;
		transform: translateY(-50%) scaleY(0);
		transform-origin: center;
		width: var(--border-width-thick);
		height: 1.4em;
		background-color: var(--color-accent);
	}

	.mobile-nav-link:hover,
	.mobile-nav-link:focus-visible {
		color: var(--color-accent);
	}

	.mobile-nav-link:hover::before,
	.mobile-nav-link:focus-visible::before,
	.mobile-nav-link.current::before {
		transform: translateY(-50%) scaleY(1);
	}

	/* Current section — pine, marker held open. */
	.mobile-nav-link.current {
		color: var(--color-accent);
	}

	.mobile-nav-link:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
		border-radius: 0;
	}

	/* Separate expand/collapse control — 44px minimum touch target, hairline
	 * divider from the section link, colour-only state change. */
	.mobile-nav-toggle {
		flex-shrink: 0;
		width: var(--space-11);
		min-height: var(--space-11);
		border-left: var(--rule-hairline) solid var(--color-hairline);
		color: var(--color-text-soft);
		transition: color var(--duration-fast) var(--ease-out);
	}

	.mobile-nav-toggle:hover,
	.mobile-nav-toggle:focus-visible,
	.mobile-nav-toggle.expanded {
		color: var(--color-accent);
	}

	.mobile-nav-toggle:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
		border-radius: 0;
	}

	.mobile-nav-toggle-glyph {
		display: inline-block;
		font-size: var(--font-size-sm);
		line-height: 1;
	}

	.mobile-nav-toggle.expanded .mobile-nav-toggle-glyph {
		transform: rotate(var(--rotate-180));
	}

	/*
	 * Sub-menu — indented under the parent with a hanging hairline. The entries
	 * are record titles (research projects, a collection, a workshop), so they
	 * keep the DOCUMENT voice: Archivo at the text tier, sentence case, exactly
	 * as the desktop dropdown sets them. Only the top-level rows above are
	 * section labels, and only they stay in the mono data voice.
	 */
	.mobile-dropdown {
		list-style: none;
		padding: 0 0 var(--space-3) var(--space-4);
		margin: 0;
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	.mobile-dropdown[hidden] {
		display: none;
	}

	.mobile-dropdown-item {
		border-top: var(--rule-hairline) solid var(--color-hairline);
	}

	.mobile-dropdown-item:first-child {
		border-top: none;
	}

	.mobile-dropdown-link {
		display: flex;
		align-items: center;
		/* 44px — this list is only ever rendered inside the touch panel. */
		min-height: var(--space-11);
		padding: var(--space-3) 0 var(--space-3) var(--space-4);
		color: var(--color-text-light);
		text-decoration: none;
		font-family: var(--font-family-display);
		font-variation-settings: normal;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		/* Archivo at the text tier takes no tracking; the --tracking-display-*
		 * roles start at `base` and above. */
		letter-spacing: normal;
		line-height: var(--line-height-snug);
		position: relative;
		transition: color var(--duration-fast) var(--ease-out);
	}

	/* Leaves the site — the same ↗ the desktop dropdown and the footer use. */
	.external-mark {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-xs);
	}

	/* Hanging index tick — a short accent rule at the indent, on hover/current.
	 * It keeps to the first line of a title that takes two. */
	.mobile-dropdown-link::before {
		content: '';
		position: absolute;
		left: 0;
		top: calc(var(--space-3) + var(--line-height-snug) * 0.5em);
		width: var(--space-2);
		height: var(--rule-hairline);
		background-color: var(--color-border);
		transition: background-color var(--duration-fast) var(--ease-out);
	}

	.mobile-dropdown-link:hover,
	.mobile-dropdown-link:focus-visible {
		color: var(--color-accent);
	}

	.mobile-dropdown-link:hover::before,
	.mobile-dropdown-link:focus-visible::before,
	.mobile-dropdown-link.current::before {
		background-color: var(--color-accent);
	}

	.mobile-dropdown-link.current {
		color: var(--color-accent);
	}

	.mobile-dropdown-link:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
		border-radius: 0;
	}

	/* Touch device optimizations — no lingering hover state. */
	@media (hover: none) {
		.mobile-nav-link:hover:not(.current) {
			color: var(--color-text-soft);
		}

		.mobile-nav-link:hover:not(.current)::before {
			transform: translateY(-50%) scaleY(0);
		}

		.mobile-nav-toggle:hover:not(.expanded) {
			color: var(--color-text-soft);
		}

		.mobile-dropdown-link:hover:not(.current) {
			color: var(--color-text-light);
		}

		.mobile-dropdown-link:hover:not(.current)::before {
			background-color: var(--color-border);
		}

		.mobile-nav-link:active,
		.mobile-nav-toggle:active {
			color: var(--color-accent);
		}

		.mobile-nav-link:active::before {
			transform: translateY(-50%) scaleY(1);
		}

		.mobile-dropdown-link:active {
			color: var(--color-accent);
		}
	}

	/* High contrast — thicken the current marker and rules. */
	@media (--high-contrast) {
		.mobile-nav-link.current::before {
			width: calc(var(--border-width-thick) + var(--border-width-thin));
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.mobile-nav-link,
		.mobile-nav-toggle,
		.mobile-dropdown-link {
			transition: color var(--duration-instant) linear;
		}

		.mobile-nav-link::before,
		.mobile-dropdown-link::before {
			transition: none;
		}
	}
</style>
