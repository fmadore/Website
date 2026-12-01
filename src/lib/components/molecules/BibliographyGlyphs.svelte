<script module lang="ts">
	/**
	 * Every mark a `BibliographyRow` can print: the open-access lock in the kind
	 * line, and the DOI and web marks of the action column. A row draws them by
	 * reference, so any page that lists rows with these marks renders
	 * `<BibliographyGlyphs />` once, naming in `icons` only the marks its rows
	 * can print: an unused symbol is markup the page carries for nothing.
	 */
	export const BIBLIOGRAPHY_GLYPHS: readonly string[] = [
		'academicons:open-access',
		'academicons:doi',
		'mdi:web'
	];
</script>

<script lang="ts">
	import GlyphSprite from '#lib/components/common/GlyphSprite.svelte';

	interface Props {
		/** The marks this page's rows can print; all of them by default. */
		icons?: readonly string[];
	}

	let { icons = BIBLIOGRAPHY_GLYPHS }: Props = $props();
</script>

<!--
	The bibliography rows' marks, defined once per index page. Drawn inline by
	<Icon>, each row carried the full path data of its lock, DOI or globe: on
	/publications seven open-access rows alone pushed the content past its
	markup-density ceiling in check:documents. Rows now reference these symbols
	with a same-document `<use href="#…">` (see `GlyphSprite`).
-->
<GlyphSprite {icons} />
