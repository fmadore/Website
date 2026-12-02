<script lang="ts">
	// This page redirects to the new URL
	// The redirect is handled by +page.server.ts
	import { resolve } from '$app/paths';
</script>

<!-- Fallback content in case redirect doesn't work -->
<p>
	Redirecting to <a
		href={resolve('/communications/[id]', { id: 'defining-its-own-terms-hkadh-2027' })}
	>
		Defining Its Own Terms: Source-Grounded Concept Definitions for African Research Data
	</a>…
</p>
