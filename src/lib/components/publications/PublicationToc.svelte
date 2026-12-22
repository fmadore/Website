<!--
PublicationToc - Table of contents for edited volumes / special issues

Renders the "Table of Contents" ruled section of /publications/[id] as a
two-column ledger of numbered entries. Only books and special issues that
actually carry a tableOfContents render anything — everything else emits
nothing.
-->
<script module lang="ts">
	import type { Publication as PublicationType } from '#lib/types/index.ts';

	/**
	 * Does this record print a contents section?
	 *
	 * Exported because the route needs the same answer to decide whether the
	 * reading column has anything in it at all, and it used to answer it with a
	 * second copy of this condition. Two copies of a gate are two gates: the day
	 * one of them learns about a new type and the other does not, the page opens
	 * an empty reading interval under the masthead — the exact failure the
	 * column's `hasDocument` test exists to prevent.
	 */
	export function hasToc(publication: PublicationType): boolean {
		return (
			(publication.type === 'book' || publication.type === 'special-issue') &&
			(publication.tableOfContents?.length ?? 0) > 0
		);
	}
</script>

<script lang="ts">
	import type { Publication } from '#lib/types/index.ts';
	import { typesetQuotes } from '#lib/utils/typesetQuotes.ts';

	interface Props {
		publication: Publication;
	}

	let { publication }: Props = $props();

	// Table of contents — only for edited volumes / special issues that carry it.
	// A book that numbers its own chapters ("4 Faith-Based Activism …") keys its
	// rows on those numbers, and its unnumbered matter prints no key: a running
	// count beside them set two numbers against each other on every chapter.
	const CHAPTER_NUMBER = /^(\d+)\s+(?=\S)/;
	const tocEntries = $derived.by(() => {
		const entries = (hasToc(publication) ? (publication.tableOfContents ?? []) : []).map((item) =>
			typeof item === 'string' ? { title: item, authors: undefined } : item
		);
		const ownNumbers = entries.some(({ title }) => CHAPTER_NUMBER.test(title));
		return entries.map(({ title, authors }, index) => ({
			key: ownNumbers ? (CHAPTER_NUMBER.exec(title)?.[1] ?? '') : String(index + 1),
			title: typesetQuotes(ownNumbers ? title.replace(CHAPTER_NUMBER, '') : title),
			authors: formatNameList(authors)
		}));
	});

	// "A, B and C" — same casting as the page byline.
	function formatNameList(names: string[] | undefined): string {
		if (!names || names.length === 0) return '';
		if (names.length === 1) return typesetQuotes(names[0]);
		if (names.length === 2) return typesetQuotes(`${names[0]} and ${names[1]}`);
		return typesetQuotes(`${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
	}
</script>

{#if tocEntries.length > 0}
	<section class="section pub-section" aria-labelledby="pub-toc-head">
		<div class="section-head">
			<h2 id="pub-toc-head" class="section-title">Contents</h2>
		</div>
		<ol class="pub-toc">
			{#each tocEntries as item, index (index)}
				<li class="pub-toc-item">
					<span class="pub-toc-no">{item.key && item.key.padStart(2, '0')}</span>
					<span class="pub-toc-title">
						{item.title}
						{#if item.authors}
							<span class="pub-toc-authors">{item.authors}</span>
						{/if}
					</span>
				</li>
			{/each}
		</ol>
	</section>
{/if}

<style>
	/* Consistent rhythm with the page's other numbered sections. */
	.pub-section {
		margin-top: var(--space-2xl);
	}

	/* ── Table of contents — two columns of ledger rows ───────────────────── */
	.pub-toc {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	@media (--sm) {
		.pub-toc {
			column-count: 2;
			column-gap: var(--space-2xl);
		}
	}

	.pub-toc-item {
		display: grid;
		grid-template-columns: 2.25rem 1fr;
		align-items: baseline;
		gap: var(--space-sm);
		padding: var(--space-sm) 0;
		border-top: var(--rule-hairline) solid var(--color-hairline);
		break-inside: avoid;
	}

	/* The entry number is a ledger key, so it takes the ledger key's faint ink.
	 * It carried pine, which on a twelve-chapter volume printed the accent
	 * twelve times down one column — the Scarcity Rule failing by repetition
	 * rather than by any single wrong decision. */
	.pub-toc-no {
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		font-weight: var(--font-weight-semibold);
		letter-spacing: var(--tracking-figures);
		color: var(--color-text-light);
		line-height: var(--line-height-snug);
	}

	.pub-toc-title {
		font-family: var(--font-family-serif);
		font-size: var(--font-size-base);
		line-height: var(--line-height-snug);
		color: var(--color-text);
	}

	.pub-toc-authors {
		display: block;
		margin-top: var(--space-1);
		font-family: var(--font-family-mono);
		font-size: var(--font-size-2xs);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		color: var(--color-text-muted);
	}
</style>
