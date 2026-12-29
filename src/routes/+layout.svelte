<script lang="ts">
	import { pageHref } from '#lib/utils/paths.ts';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { browser } from '$app/env';
	import { afterNavigate, goto } from '$app/navigation';
	import { fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { motionDuration } from '#lib/utils/motion.ts';
	import Footer from '#lib/components/common/Footer.svelte';
	import BackToTop from '#lib/components/common/BackToTop.svelte';
	import Header from '#lib/components/menu/Header.svelte';
	import PWAUpdatePrompt from '#lib/components/common/PWAUpdatePrompt.svelte';
	import NetworkStatusIndicator from '#lib/components/atoms/NetworkStatusIndicator.svelte';
	import '../app.css';
	import type { LayoutProps } from './$types';
	import { registerIcons } from '#lib/icons.ts';
	import { useGtm } from '#lib/utils/gtm.svelte.ts';
	import { useNetworkMonitor } from '#lib/utils/networkMonitor.svelte.ts';
	import JsonLd from '#lib/components/common/JsonLd.svelte';
	import { combineSchemas } from '#lib/utils/jsonLdSchemas.ts';

	// Readiness signal for progressive enhancements and browser checks.
	onMount(() => {
		document.documentElement.dataset.appReady = 'true';
		return () => {
			delete document.documentElement.dataset.appReady;
		};
	});

	// Register all icons at app startup to avoid API calls
	registerIcons();

	// Destructure children and data from $props using LayoutProps
	let { children, data }: LayoutProps = $props();

	// Global JSON-LD: WebSite and Person. A page whose load supplies a fuller
	// Person (`personSchema`, the home page) has it published here in place of
	// the minimal one: one node per `@id` on every page.
	const globalJsonLd = $derived.by(() => {
		const ownPerson = (page.data as { personSchema?: object }).personSchema;
		return combineSchemas([data.globalSchemas.webSite, ownPerson ?? data.globalSchemas.person]);
	});

	// Monitor network status
	useNetworkMonitor();

	function cacheCurrentPage() {
		if ('serviceWorker' in navigator) {
			navigator.serviceWorker.controller?.postMessage?.({
				type: 'CACHE_PAGE',
				url: location.href,
				// The first document's modules may have loaded before worker control.
				// Seed only resources already used, never the whole build manifest.
				assets: performance.getEntriesByType('resource').map(({ name }) => name)
			});
		}
	}
	onMount(() => {
		if (!('serviceWorker' in navigator)) return;
		// Include the initial page when a newly installed worker first takes control.
		navigator.serviceWorker.addEventListener('controllerchange', cacheCurrentPage);
		return () => navigator.serviceWorker.removeEventListener('controllerchange', cacheCurrentPage);
	});

	// WebMCP is experimental and uncommon. Keep its implementation out of the
	// shared entry chunk and load it only in browsers that expose the API
	// (Chrome under the WebMCP origin trial, or with the experimental flag).
	$effect(() => {
		if (!browser || !('modelContext' in document)) return;

		let disposed = false;
		let unregister = () => {};
		void import('#lib/utils/webmcp.ts')
			.then(({ registerWebMcp }) => {
				if (disposed) return;
				unregister = registerWebMcp({
					// show_publications hands over a site path it built (`/publications?…`).
					// eslint-disable-next-line svelte/no-navigation-without-resolve -- base-prefixed site path
					navigate: (path) => goto(pageHref(path))
				});
			})
			.catch((error) => {
				if (import.meta.env.DEV) console.warn('WebMCP unavailable:', error);
			});

		return () => {
			disposed = true;
			unregister();
		};
	});

	// Initialize GTM with lazy loading
	const GTM_ID = 'G-DQ644SW7RG';
	const { trackPageView } = useGtm(GTM_ID);

	afterNavigate(() => {
		trackPageView();
		cacheCurrentPage();
	});
</script>

<JsonLd id="global-json-ld" json={globalJsonLd} />

<div class="layout-container">
	<!-- The first focusable element on every page: the masthead alone costs
	     15–23 tab stops before the reading column starts. -->
	<a class="skip-link" href="#main">Skip to content</a>

	<Header />

	<!-- In flow directly under the masthead: an offline notice is part of the
	     page's own record, not a floating toast over it. -->
	<NetworkStatusIndicator />

	<main id="main" class="main-content-area" tabindex="-1">
		<div class="container">
			<!-- Enter-only fade. An `out:` transition here kept the outgoing branch
			     alive waiting for an outro that never completed — the snippet inside
			     it is owned by the router, which had already swapped in the next
			     page — so every client-side navigation leaked a whole page's DOM and
			     left its <svelte:head> content (canonical, og:url, JSON-LD) behind on
			     top of the new page's. Without it the branch is torn down at once.
			     The brief asks for a fade on page *enter* only, so nothing is lost. -->
			{#key page.url.pathname}
				<div
					class="route-transition-root"
					in:fade={{ duration: motionDuration(180), delay: motionDuration(30), easing: cubicOut }}
				>
					{@render children()}
				</div>
			{/key}
			<BackToTop />
		</div>
	</main>

	<Footer />
	<PWAUpdatePrompt />
</div>

<style>
	.layout-container {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}

	.main-content-area {
		flex-grow: 1;
		/* Ensure main content (including sidebar dropdowns) appears above footer */
		position: relative;
		z-index: 2;
	}

	/* Skip link — a square ink stamp in the data voice, parked above the
	 * viewport until it takes focus, then pinned over the masthead's top-left
	 * corner. No radius, no shadow: it is a stamp, not a toast. */
	.skip-link {
		position: fixed;
		top: 0;
		left: 0;
		z-index: calc(var(--z-modal) + 1);
		/* Parked clear of the top edge — the extra step keeps a subpixel sliver
		 * of the stamp from grazing the masthead at fractional device ratios. */
		transform: translateY(calc(-100% - var(--space-2)));
		padding: var(--space-2) var(--space-4);
		background: var(--color-primary);
		color: var(--color-background);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-bold);
		letter-spacing: var(--tracking-label);
		text-transform: uppercase;
		text-decoration: none;
		border-radius: 0;
	}

	.skip-link:focus-visible {
		transform: translateY(0);
		outline: var(--focus-outline);
		outline-offset: var(--focus-outline-inset);
	}

	/* The skip target is programmatically focusable only; a ring around the
	 * whole reading column would be noise, and `:focus-visible` never fires
	 * for a fragment jump. */
	.main-content-area:focus {
		outline: none;
	}
</style>
