<script lang="ts">
	// The way into the site search, in the masthead at every width: beside the
	// theme toggle on a desktop, beside the menu button on a phone. A link, not
	// a field: the search has a page, and the bar has no room for a box.
	import Icon from '@iconify/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	let { framed = false }: { framed?: boolean } = $props();

	// By route, not address: `resolve()` returns a relative path while
	// prerendering, which matches no pathname.
	const current = $derived(page.route.id === '/search');
</script>

<a
	class={['search-link', { 'search-link--framed': framed }]}
	href={resolve('/search')}
	aria-label="Search the site"
	aria-current={current ? 'page' : undefined}
	title="Search the site"
>
	<Icon icon="lucide:search" width={framed ? 18 : 22} height={framed ? 18 : 22} />
</a>

<style>
	.search-link {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		/* The menu button's own 44px box, which it stands beside. */
		width: var(--space-11);
		height: var(--space-11);
		color: var(--color-text);
		text-decoration: none;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out),
			background var(--duration-fast) var(--ease-out);
	}

	/* Beside the theme toggle: the same square ink frame. */
	.search-link--framed {
		width: calc(var(--space-8) + var(--space-1));
		height: calc(var(--space-8) + var(--space-1));
		border: var(--border-width-thin) solid var(--color-border-dark);
		color: var(--color-text-soft);
	}

	.search-link:hover,
	.search-link[aria-current='page'] {
		color: var(--color-accent);
	}

	.search-link--framed:hover {
		border-color: var(--color-primary);
		background: var(--color-surface-alt);
	}

	.search-link:focus-visible {
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-offset);
	}

	@media (--touch) {
		.search-link--framed {
			min-width: var(--space-11);
			min-height: var(--space-11);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.search-link {
			transition: none;
		}
	}

	@media print {
		.search-link {
			display: none;
		}
	}
</style>
