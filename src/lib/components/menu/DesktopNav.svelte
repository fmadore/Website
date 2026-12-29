<script lang="ts">
	import type { SiteNavItem } from '#lib/data/navigation.ts';
	import NavItemWithDropdown from '#lib/components/menu/NavItemWithDropdown.svelte';

	let {
		navItems,
		activeDropdown = null,
		currentPath = '',
		onMouseEnter,
		onMouseLeave,
		onFocusIn,
		onFocusOut,
		onToggle,
		onClose,
		onDropdownItemClick
	}: {
		navItems: SiteNavItem[];
		activeDropdown?: number | null;
		currentPath?: string;
		onMouseEnter: (index: number) => void;
		onMouseLeave: () => void;
		onFocusIn: (index: number) => void;
		onFocusOut: () => void;
		onToggle: (index: number) => void;
		onClose: () => void;
		onDropdownItemClick: () => void;
	} = $props();
</script>

<nav class="desktop-nav" aria-label="Main navigation">
	<ul class="nav-list">
		{#each navItems as item, i (item.path)}
			<NavItemWithDropdown
				{item}
				isActive={activeDropdown === i}
				index={i}
				{currentPath}
				{onMouseEnter}
				{onMouseLeave}
				{onFocusIn}
				{onFocusOut}
				{onToggle}
				{onClose}
				{onDropdownItemClick}
			/>
		{/each}
	</ul>
</nav>

<style>
	.desktop-nav {
		display: none;
	}

	.nav-list {
		display: flex;
		list-style: none;
		padding: 0;
		margin: 0;
		gap: var(--space-4);
	}

	/* The masthead nav waits for --xl (1280px), where the seven readable xs
	 * mono labels (12–13px), wordmark and tools fit cleanly on one line with
	 * clear separation and zero collisions (including 44px touch targets). */
	@media (--xl) {
		.desktop-nav {
			display: block;
		}

		.nav-list {
			gap: var(--space-4);
		}
	}

	/* Navigation item styles are defined in NavItemWithDropdown.svelte */
	/* Focus styles are defined in their respective components (NavLink.svelte, DropdownMenu.svelte) */
	/* Touch and reduced-motion handling lives with the rules it guards, in
	 * NavLink.svelte and DropdownMenu.svelte. */
</style>
