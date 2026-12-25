# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Academic personal website for Dr. Frédérick Madore (historian specializing in Islam in West Africa). Built with **SvelteKit 3** using **Svelte 5 runes**, TypeScript, and a custom token-driven CSS system implementing the **Ink + Signal** design language (flat print register — no glass, no shadows, square corners). Deployed as a static site to GitHub Pages.

## Commands

```bash
npm run dev          # Start dev server at localhost:5173
npm run build        # Production build (static prerendering)
npm run preview      # Preview production build
npm run check        # Type-check Svelte components
npm run check:tsgo   # Same check via the TypeScript 7 native compiler (~2x faster, experimental)
npm run check:watch  # Watch mode type-checking
npm run lint         # Run Prettier + ESLint checks
npm run format       # Auto-format with Prettier
npm run test         # Run Vitest unit tests (pure utils: aggregation, JSON-LD)
npm run test:watch   # Vitest in watch mode
npm run test:lifecycle # Runes modules under the Svelte compiler, with their own coverage floor
npm run test:e2e     # Run Playwright E2E smoke tests (builds + previews first)
npm run test:e2e:ui  # Playwright tests with UI
npm run compare:visual # Screenshots of twelve pages, this build against origin/main
                     # (built for the occasion): visual-report/index.html
```

Checks that read the **build output** (run `npm run build` first):

```bash
npm run check:build     # image variants, bundle budget, prerender coverage, structured
                        # data and document budgets (all run in CI)
npm run check:bundle    # heavy libs stay dynamically imported; entry/route size budgets;
                        # no dataset in the app shell (entry + root layout); no route
                        # downloads a site module it never imports
npm run check:prerender # every URL in sitemap.xml resolves to a page that shipped;
                        # every Markdown twin is announced and shipped; llms.txt resolves;
                        # every advertised page has an inbound link from another page
npm run check:structured-data # every JSON-LD block parses; every URL in it is absolute
                        # on https://www.frederickmadore.com/ (or external); every
                        # date is valid ISO 8601; every Signposting describedby is
                        # typed and ships, and every publication .bib is linked;
                        # no two pages share a <title>
npm run check:documents # long, growing documents (/cv, the indexes, the visualisation pages):
                        # the shell outside the content container (bytes), markup per byte
                        # of visible text, JSON-LD (bytes); names what grew vs the baseline
npm run check:lighthouse # Lighthouse (mobile, the PageSpeed Insights lab profile) on five
                        # representative pages, asserted against lighthouserc.yml — score
                        # floors, Core Web Vitals and resource budgets. Serves `build/` with
                        # `serve` like the E2E suite; ci.yml runs it on every PR
                        # and on main, alongside the deploy
npm run check:agentic   # Lighthouse's Agentic Browsing category on three pages, Chrome's
                        # experimental web platform features on: category 1, and exactly the WebMCP tools in
                        # utils/webmcpToolNames.ts listed. Same `serve`, same `lighthouse`
                        # job in ci.yml. Locally CHROME_PATH must name a Chrome ≥ 149
                        # (WebMCP); on Windows the CLI's exit 1 after the report is ignored
npm run check:links     # external links: DOIs via the Handle System, rest over HTTP
npm run check:citations # OpenAlex sweep for new citations + works missing from the site
                        # + misattributed works and OpenAlex ids to record,
                        # then a full-text sweep of Google Books, HAL and Wikipedia,
                        # then Wikidata's cites-work links against citedBy
                        # (--skip-discovery drops the full-text sweep,
                        # --skip-wikidata the Wikidata pass)
```

Checks and generators that reach the **deck site** (no build needed):

```bash
npm run check:slides         # every published deck is linked from a talk, every
                             # slidesUrl resolves, every cover poster is mirrored
npm run gen:posters          # mirror each deck's cover slide into static/images
npm run gen:posters -- --check  # report stale/missing posters, write nothing
                             # (exit 1 on drift, 2 when a poster could not be fetched)
```

> **Scripts layout**: `scripts/` is grouped by domain — `checks/` (the
> `check:*` gates), `generate/` (generators and the Python image, font and
> corpus tools), `citations/` (the citation watcher), `wikidata/`, `vault/`
> (Obsidian sync and audit), `release/` (MCP release), `tools/` (screenshot,
> test runners) — with shared modules in `lib/`: `data-records.mjs` loads the
> datasets, `work-keys.mjs` matches one work with another, `research-pages.mjs`
> finds the project pages, `cli-args.mjs` reads options and `fetch-json.mjs`
> retries; use them rather than a second copy. Each script's tests sit beside
> it. The Python corpus inputs (`scripts/texts/`) and virtualenv
> (`scripts/venv/`) stay at the top. Add a script to its domain folder and
> call it through an npm script rather than by path.
>
> **Testing layout**: Unit tests are co-located as `*.test.ts` next to the
> module they cover (e.g. `src/lib/utils/vizAggregation.test.ts`) and run in a
> plain Node environment via `vitest.config.ts`. Pure logic extracted from
> build scripts is tested the same way (`scripts/**/*.test.mjs`) but stays out of
> the coverage ratchet, which measures site code only. Runes modules
> (`*.svelte.ts`) need the Svelte compiler, so they are tested from
> `tests-lifecycle/` under `vitest.lifecycle.config.ts` — compiled runes,
> `$effect.root` and `flushSync`, with `$app/state`/`$app/navigation` replaced by
> hand-driven stand-ins — which carries their coverage ratchet; the plain-Node
> ratchet excludes them. A module with no runes in it is a plain `.ts`, so it is
> tested and measured in the plain-Node suite. E2E smoke tests live in
> `tests-e2e/` and run against the production build (`playwright.config.ts`).
>
> **Visual comparison**: `compare:visual` (`scripts/tools/visual-compare.mjs`)
> photographs this `build/` and the base's in one browser run and reports what
> differs. There are no committed baselines, which content edits and other
> operating systems would make stale. The `visual` job in `ci.yml` runs it on
> every pull request, lists the changed pages in the job summary and never fails
> on a difference: look at its `visual-report` artifact after changing a shared
> style. A page renamed out of its `PAGES` list fails it.
>
> **Lighthouse gate**: `lighthouserc.yml` is the single source of truth for the
> PageSpeed budget; CI (`ci.yml`, `lighthouse` job) and `check:lighthouse` read
> the same file. The Lighthouse version is set twice, by the action's pin in
> `ci.yml` and by `@lhci/cli` in `package.json`; move them together (a new major
> measures LCP differently). The resource budgets (font/stylesheet counts, script bytes,
> request count) are the sensitive tripwires — a category score moves a few
> points for a webfont or a render-blocking stylesheet, a budget fails outright.
> Raise a budget only with the regression named in the commit. The document
> budget is per page: a fixed 60 KB for pages whose content does not grow, and
> a 75 KB backstop on `/cv`, whose content does. The `/cv` tripwire is
> `check:documents`, which budgets the markup around the content rather than
> the total, so an added entry never fails it. LHCI evaluates every matching
> `assertMatrix` entry separately, so a per-page budget lives in mutually
> exclusive patterns, never under `.*`. Icons are
> per-glyph path data from `@iconify-icons/*` listed in `src/lib/iconSet.ts`
> (never an icon font) and registered by `icons.ts`: a few hundred bytes each,
> prerendered into the HTML. `iconSet.test.ts` fails on a listed icon nothing
> draws and on a drawn one that is not listed. A
> mark drawn more than once on a page, or on every page (the footer), goes
> through `GlyphSprite` (`<symbol>` + same-document `<use>`) instead of `<Icon>`.
>
> **Scheduled workflows**: `link-check.yml` (weekly), `slides-check.yml`
> (daily) and `citation-watch.yml` (monthly) each maintain a single long-lived
> GitHub issue, rewritten in place and closed automatically once clean — never
> one issue per run. All three reach the network and none belongs in the PR
> gate: they fail for reasons a given branch neither caused nor can fix.
> `slides-check` runs daily because it is cheap (no build) and because the drift
> it catches originates in the deck repo, which this one gets no signal about;
> closing that loop properly would mean a standing push credential in the deck
> repo, which is not worth the latency it saves.
>
> **Slide decks**: decks live in a separate repo and deploy to
> `slides.frederickmadore.com` on their own schedule; this site links one by
> setting `slidesUrl` on a communication, which is also what puts it in the
> Slides gallery. Nothing connects the two at build time, so `check:slides`
> reconciles them against the deck site's `sitemap.xml` (the deck repo's
> `talks/talks.json` is a build input and is not published). A deck kept online
> on purpose with no talk linking it is listed, with the reason, in
> `scripts/checks/slides-unlinked-ack.json`; an entry that no longer applies
> fails the check. Cover posters are
> mirrored from each deck's `social-card.png` by `gen:posters`, committed like
> the other generated artefacts, and deliberately kept out of `prebuild` — a
> build that fetches is a build that fails on someone else's outage.
>
> **Citation sources**: OpenAlex is the citation spine — keyed by DOI, it
> answers who cites what and resolves by committing a `citedBy` entry. It is
> reached by the ORCID, the OpenAlex author record, every DOI on the site and
> every `openAlexId`, so a work OpenAlex files under someone else is still
> followed and is reported (`openalex-coverage.mjs`). A publication with no DOI
> of its own (none, or one its chapters or sibling pieces share) records its
> `openAlexId`; the report prints the line to paste. Google
> Books, HAL and Wikipedia (`citation-discovery.mjs`) search running text for
> the author's name instead, which is the only way to see the monographs and
> francophone grey literature the citation graph never records. They are
> discovery, not record: the report keeps them apart and does not emit
> paste-ready literals for them, since a full-text hit cannot say which
> publication it cites. Every finding still resolves the same way — record it in
> the `citedBy` of the work it cites (for a Wikipedia mention, with the article
> URL as `url`, which is what marks it recorded) and it stops being reported.
> Only a lead that is _not_ a citation needs
> `scripts/citations/citation-discovery-ack.json` — the one piece of watcher state that is
> not simply the data files themselves.
>
> Wikidata is the fourth source (`wikidata-citations.mjs`), and the one the site
> writes back to: a `citedBy` entry records its citing work's item as
> `wikidataId` (`npm run wikidata:export -- --citing` hands the citing works to
> the wikicite skill, `wikidata:apply` writes the QIDs), and the watcher
> compares the `cites work` (P2860) links on both SPARQL graphs with those
> entries. A link on Wikidata that no entry records is a new citation; an entry
> whose item lacks the link is one to add on Wikidata. Dismissals share the
> acknowledgement file, keyed `wikidata:Q…`.

### Prerendering

The `[id]` routes each export `entries`, enumerating their dataset so every item
is prerendered. Do not drop it: paginated index pages expose only part of the
corpus to the prerender crawler, while `sitemap.xml` is generated from the
datasets and would keep advertising URLs that ship no page.
`npm run check:prerender` enforces this.

### Generated data files

The `*.generated.ts` files in `src/lib/data/` (`referenceIndex`, the
`summaries` of publications, communications, activities and
digital-humanities, the `cv` views of publications and communications,
`analysis/keyTerms`, `analysis/corpusSummary`, `researchProse`,
`imageVariants`, `ogCards`) are committed, not built on the fly.
`prebuild` regenerates them all, so a full `npm run build` covers it; after
only touching `src/lib/data/` or adding an image, the generators alone are
quicker:

```bash
npm run gen:refs && npm run gen:summaries && npm run gen:analysis && npm run gen:prose && npm run gen:images && npm run gen:og-cards
```

`lint` and `check` pass on a stale index — CI does not. `ci.yml` gates them all
by rerunning the same scripts under `--check`, before the SvelteKit
build, on pull requests and on main alike. (`check:generated` compares the image
manifest only; `check:images`, in `check:build`, also checks the variants on
disk.)

**Social cards**: `gen:og-cards` draws the 1200×630 cards in `static/og/` for the
section pages and for every record with no image a platform could render
(`hasOwnSocialImage` in `utils/socialImage.ts`). The text is outlined from
`static/fonts/web/`, so no installed font is involved. It redraws only a card
whose hash in `scripts/generate/og-cards.lock.json` changed; commit the cards,
the manifest and the lock together.

**Publication summaries**: `/publications`, `/cv`, the research pages and the
style guide read `data/publications/summaries.ts` — a projection of every
record minus `abstract`, `citedBy`, `tableOfContents` and `heroImage` (the
first two were 63% of the dataset's bytes, and `citedBy` grows with every
citation the watcher records), plus `abstractExcerpt`, `citedByCount` and
`tocAuthors`. Only the publication page and the visualisations import the full
`index.ts`. `summaries.test.ts` proves the projection faithful against the full
dataset, excerpt truncation included; a list row must never truncate an
abstract past `ABSTRACT_EXCERPT_LENGTH` (`summaryConfig.ts`).

**Communication summaries**: the same projection for talks —
`data/communications/summaries.ts` drops `abstract` and adds `abstractExcerpt`;
`/cv`, `/conference-activity`, the slides gallery, the timeline and the research
pages read it, and only `/communications/[id]` imports the full `index.ts`.
`gen:summaries` (`scripts/generate/generate-summaries.mjs`, one config-driven generator
for every dataset) emits all the projections; `summaries.test.ts` beside each
proves it faithful.

**Digital-humanities summaries** drop `description` and `embeddableContent`
(72% of the dataset); the `/digital-humanities` index and the CV read them,
and `/digital-humanities/[id]` gets its full record from a server load.

**CV views**: `/cv` prints a talk as a dated line and a publication as its
bibliographic apparatus, so it reads `communications/cv.ts` and
`publications/cv.ts` — the summaries cut to `CV_*_FIELDS` — rather than the
summaries themselves (a quarter and a half of their bytes). The views are
typed as `Pick`s (`CvCommunication`, `CvPublication`), so a CV section that
starts printing another field fails `npm run check` until the field is added
to the type and its `CV_*_FIELDS` list (a compile-time check keeps those two
in step).

**Activity summaries**: the same projection for the activity log —
`data/activities/summaries.ts` drops `content`, the HTML body (60% of the
dataset's source). `/activities`, its year pages and the style guide read it
through `stores/activities.ts`; `/activities/[id]` receives its one full
record from a server load, and the home page's latest-activities rail receives
five rows and a year meter (`utils/activityLog.ts`) from its server load. Only
server code (API, RSS, sitemap, those loads) imports the full `index.ts`. The
activity records import `#lib` at runtime (`formatDisplayDate`), which Node
resolves from the `imports` field of `package.json` when
`scripts/lib/data-records.mjs` loads them.

**Reference index**: `referenceIndex.generated.ts` never reaches the client.
A page that cites with `<ItemReference id="…">` gets the entries it cites from
its `+page.server.ts` (`citedReferences` from `#lib/server/references`; the
activity record extracts them from its body), and `ItemReference` reads
`page.data.references`. Citations may live only in a route's `+page.svelte` or
an activity record, and a citing route needs that load: `gen:refs -- --check`
fails otherwise. Prefer a page load to a nested `+layout.server.ts` for this —
a deeper layout chain changes Kit's generated root component, and with it the
hydration markup and shared code of every page.

**Detail routes load on the server.** Every `[id]` route (publications, talks,
activities, digital humanities) has a `+page.server.ts`, so a record page
receives its record rather than importing its whole dataset. A universal
`+page.ts` that imports a dataset puts every record into every record page's
bundle.

**Research and slides pages load on the server too.** A project page's
`+page.server.ts` calls `researchProjectPage(id)`
(`#lib/server/researchProjectPage.ts`), which joins the project, its grants,
publications and talks and hands the client only the rows it prints. The
publication type chips count and filter the whole set before the section is cut
to six rows (`utils/projectDossier.ts`). The slides gallery receives its decks
the same way.

**Font subsets**: the latin-ext and vietnamese faces in `static/fonts/web/` are
cut to fixed Unicode blocks, and Newsreader's optical-size axis is pinned at 16 in
all six of its files (the axis was 114 KB on every page), by
`scripts/generate/subset-fonts.py` (x64 Python with fontTools + brotli); `npm run check:fonts` proves the committed files and the
`unicode-range` declarations in `src/app.html` still match the script. Fonts are
not part of `prebuild` — regenerate by hand when a face changes.

**Analysis projections**: `data/analysis/` is about 480 KiB of lemmatised word and
bigram frequencies. Two places read it and neither needs more than a sliver, so
both read a committed projection instead: `keyTerms.generated.ts` (publication
id → its top 28 terms) for `PublicationIndexRail`'s key-terms cloud, and
`corpusSummary.generated.ts` (the 100-term cloud and 30 commonest bigrams, for
all / English / French, plus the counts the toggle prints) for
`/publications/visualisations`. The publication page's server load passes the rail
its own record's terms, so the rail imports no dataset. `analysis/index.ts` keeps the full API —
nothing on a route's critical path uses it. `analysisSummaries.test.ts` proves
both projections identical to the live computation; if a page starts asking for
more terms than a projection carries, change the constants in
`scripts/generate/generate-analysis-summaries.mjs` and regenerate.

## Architecture

### Data-Driven Content

All academic content is stored as TypeScript files in `src/lib/data/`. Each content type has:

- Individual item files (e.g., `publications/books/religious-activism-campuses.ts`)
- An `index.ts` that aggregates items using `import.meta.glob()` and exports precomputed collections (`publicationsByType`, `publicationsByYear`, `allTags`, etc.)
- **Use `loadData()` from `#lib/utils/dataLoader.ts`** for new data categories — it handles module extraction, template filtering, and validation

**Data categories** (20 total): publications, communications, activities, research, digital-humanities, appointments, awards, education, editorial-memberships, fieldworks, grants, languages, media-appearances, peer-reviews, research-roles, affiliations, teaching, analysis, people (the contributor registry that `personId` points at), citation-contexts

**Navigation data**: `src/lib/data/navigation.ts` exports `navItems` used by the Header component.

**Projects and applications**: `/digital-humanities` (_Digital Humanities & Software_) holds both. A record in `data/digital-humanities/` that carries an `application` block (status, platform, licence) is filed under _Software & applications_ by `projectGroup` in `#lib/utils/projectGroups.ts`, which the index, the record rail, the CV's two sections, the Markdown twins, the API's `group` field and both MCP servers all read. One record per project, at its one address; its store listing is a link of `type: 'install'`. Why a section and not a `/software` page, and when to revisit: `docs/digital-humanities-and-software.md`.

**Adding new items**: Create a `.ts` file exporting a typed object in the appropriate `src/lib/data/<category>/` directory. The `import.meta.glob()` in `index.ts` auto-discovers it — no manual registration needed.

### Component Organization (Atomic Design)

Components in `src/lib/components/` follow atomic design:

- **atoms/**: Basic elements (Button, NetworkStatusIndicator, RangeSlider). `Button` skins a control as `.btn`; pass `bare` for a control that is a button semantically but must not look like one (transport controls, close crosses) — it renders the zero-specificity `.btn-bare` primitive instead, so your own class styles it without `!important`.
- **molecules/**: Simple compositions (BibliographyRow — the finding-aid ledger row shared by the publications, talks and activities indexes —, Breadcrumb, IframeRenderer, Pagination, RecordLedger — the `.meta-ledger` catalogue entry of a record rail, …)
- **organisms/**: Complex UI (RelatedItemsList — the typed related-work ledger of a record page)
- **common/**: Shared layout (Footer, ContentBody, PageHeader, PageIntro, RecordLayout). `RecordLayout` is the record shell — editorial breadcrumb, masthead, reading column, sticky 380px metadata rail with `main`/`railPrimary`/`railSecondary`/`related`/`deck` snippets — used by every detail route (`/publications/[id]`, `/communications/[id]`, `/activities/[id]`, `/digital-humanities/[id]`) and composed by `research/ResearchProjectLayout` for the project pages. Each route supplies its own rail component (`PublicationRecordRail`, `CommunicationRecordRail`, `ActivityRecordRail`, `DhProjectRail`) built from the `.rail-*` / `.meta-ledger` idioms. There is no shared _index_ layout component: the index pages compose `entity-index.css` with `EntityFilterBar`/`EntityFacetGrid` directly.
- **entity-index/**: The live filter UI (EntityFilterBar, EntityFacetGrid, YearStrip, FacetCombobox — the WAI-ARIA combobox that replaces "All N ↓" expansion on the long facets; its pure matching/ranking lives in `facetSearch.ts`)
- **Feature-specific**: publications/, communications/, activities/, cv/, menu/ (Header, NavLink, …), panels/, media/, visualisations/, reference/, research/, digital-humanities/, home/ (ActivityFeed, OutputRecordChart — the home page reads a digest of the datasets from its server load, `utils/homeDigest.ts`, never the datasets themselves)

### State Management

- **Global state**: `globalState.svelte.ts` - module-level `$state()` with getter/setter pattern
- **Filter state**: `entityFilterSystem.svelte.ts` - a runed `EntityFilterSystem` class per entity-index page (deep `$state` `activeFilters`, `$derived` `filteredItems`/`counts`), with URL sync via the `urlFilterSync` attachment. Pure logic (predicates, facet counts, active-filter count, toggle/range helpers, and the index pages' search matcher and year strip) lives in `entityFilterCore.ts` for testability.

### Routing Pattern

- List pages: `/publications/`, `/conference-activity/`, `/activities/`
- Detail pages: `/publications/[id]/`, `/communications/[id]/`
- Detail data loads in `+page.server.ts`, with explicit `entries` exports

### CSS Architecture

Modular system in `src/styles/` with import order: Base → Layout → Components → Utilities

- **Design tokens**: `base/variables.css` (colors, spacing, typography, rules; there are no `--shadow-*` tokens at all, and all `--border-radius-*` except `-full` resolve to `0` by design)
- **Breakpoints** (defined in `base/media.css`):
  - Min-width: `--sm` (640px), `--md` (768px), `--lg` (1024px), `--xl` (1280px)
  - Max-width: `--xs-down`, `--sm-down`, `--md-down`, `--lg-down`, `--xl-down`
  - Interaction: `--can-hover`, `--touch`
  - Accessibility: `--reduced-motion`, `--high-contrast`, `--dark-mode`
- **Ink + Signal idioms**: ruled sections, ledger rows, flat chips, plates — see `src/styles/components/ink-signal.css`. No `.glass-*` or `.surface-*` utility survives: a component that needs a ground sets it from the `--color-surface*` tokens.
- See `src/styles/CSS-README.md` for comprehensive documentation

## Svelte 5 Patterns (Required)

Always use runes - never legacy reactive syntax:

```svelte
<script lang="ts">
	// Props with $props()
	let { variant = 'default', children }: Props = $props();

	// Reactive state with $state()
	let isOpen = $state(false);

	// Computed values with $derived()
	const classes = $derived(`base ${variant}`.trim());

	// Side effects with $effect()
	$effect(() => {
		/* ... */
	});
</script>

<!-- Render children -->
{@render children?.()}
```

`npm run check` fails on any warning, deprecations included, so the older
template forms cannot come back:

- `class={['chip', { 'chip--selected': on }]}`, not `class:chip--selected={on}`
- `{const label = $derived(format(item))}` in markup, not `{@const …}`
- `{@attach inView(load)}`, not `use:inView={load}`. The attachments live in
  `src/lib/attachments/`. An attachment re-runs when state it reads changes:
  read inside `untrack`, or take the changing values through a function.

## Key Conventions

### Styling Rules

- **Always use CSS variables** - never hardcode colors, spacing, or typography values
- **Transparency**: Use `color-mix(in srgb, var(--color-primary) 50%, transparent)` not `rgba()`
- **No glass, no shadows, no gradients, no rounded corners** — depth comes from ink density and rule weight (5px masthead / 3px section / 1px hairline). Never add `backdrop-filter`, `box-shadow`, or `border-radius` to new styles (the only gradient exception is a real data-proportion bar like `.hbar`)
- **Never use `var()` in media queries** - use PostCSS custom media syntax (e.g., `@media (--md)`)
- **Avoid `!important`** - only acceptable when overriding third-party library styles (MapLibre) or in `prefers-reduced-motion` blocks
- **Focus rings come from the focus tokens**: `outline: var(--focus-outline)` and `outline-offset: var(--focus-outline-offset)` (or `--focus-outline-inset` where an `overflow` ancestor clips); never spell the width, colour or offset by hand
- **Print is a media, not an override.** A component's print behaviour belongs in that component's own `<style>` under `@media print`; only document-level rules (body, headings, prose) live in the global block in `base/typography.css`, which carries an index of the rest. This is what keeps the print sheet free of `!important` (the CV's own print sheet is the one documented exception).
- **One rail.** The masthead, page and footer share the global `.container`. Every page fills it, so all of them share the masthead's left and right edges: never give a page its own cap, gutter or centring, and never nest a `.container` inside another; cap the running text (`--measure-prose`) instead.
- **Dark mode**: Use `:global(html.dark) .my-class { ... }` selector pattern. Use CSS variables and `color-mix()` with design tokens for dark-mode-specific values

### Animation System (CSS-only)

Motion is near-zero by design (print register). Page navigation is one short opacity transition in the root layout; component-scoped transitions animate colour and border only, at 150ms, for direct state feedback (opening navigation, media controls), and each component owns its `prefers-reduced-motion` rule. The only `@keyframes` in the codebase are loading spinners (`Button`, `PdfGenerator`). There is no `animations.css`, no entrance or scroll-reveal utility, and no resting `will-change`; do not add any. Transforms on hover (scale, slide, nudge) are violations, not polish. `src/styles/printRegister.test.ts` enforces these rules and the no-shadow, no-radius, no-gradient ones, with a named allowlist.

### File Organization

- Components: `src/lib/components/`
- Data files: `src/lib/data/`
- Types: `src/lib/types/`
- Utilities: `src/lib/utils/`
- Global styles: `src/styles/`
- Routes: `src/routes/`

### Import Paths

Import from `src/lib/` through `#lib`, with the file's extension
(`#lib/utils/foo.ts`, `#lib/components/X.svelte`), and shared stylesheets
through `#styles/…`. Both are Node subpath imports declared in the `imports`
field of `package.json`, which Vite, TypeScript, Vitest and plain Node all
resolve; SvelteKit 3 dropped the `$lib` alias.

### Links and static files

`$app/paths` has no `base` in SvelteKit 3. Write a literal route with
`resolve('/publications')` or `resolve('/communications/[id]', { id })`, and a
literal static file with `asset('images/x.webp')`; both are typed against the
routes and `static/`. A path held as a string in the data goes through
`pageHref()` / `assetHref()` from `#lib/utils/paths.ts`, and a pure helper that
joins a prefix itself takes `basePrefix()`. All of them depend on the page being
rendered, so call them while rendering, never at module scope. Route prose that
the Markdown twins read (`svelteProse.ts` takes the first string literal) links
with the pathname form, `resolve('activities/some-id')`.

### Console Logging

Never add bare `console.log/warn/error` in components or utilities. Guard with `import.meta.env.DEV`:

```ts
if (import.meta.env.DEV) console.error('debug info:', err);
```

For non-critical `catch` blocks (analytics, PWA, fullscreen), use empty catch with a comment instead.

### Author/Affiliation Data

Always import author info from `#lib/data/siteConfig` (`author`, `address`, `website`). Never hardcode name, position, or institution strings in JSON-LD or SEO metadata. `authorName.test.ts` lists the files that still spell the name, with counts: it fails on a new one, and when a fixed one is not lowered.

### Interface Copy

Every string a reader sees follows the glossary in `DESIGN.md` § Voice & Copy: British English, sentence case outside nav and breadcrumbs, one noun per concept (`entries` in counts, `talk` never `communication`, `Open …` external / `View …` internal, `Clear all` / `Clear years` / `Clear search`, `More filters`), glyphs inside `aria-hidden` spans, one visually hidden ` (opens in new tab)` on every `target="_blank"` link, `…` and closed-up en dashes, no em dashes. The e2e suite locates elements by accessible name, so a renamed control needs its spec updated in the same commit.

### Typesetting

Strings from the data are set when they render and never edited in the data for the sake of a line break. `typesetQuotes()` (`quoteTitle()` inside quotation marks, `typesetQuotesInHtml()` for markup) curls quotes and binds the spaces and dashes a line must not break at; `numberRange()` sets page and issue ranges; `dayMonthKey()` pads a hanging date. An arrow or an interpunct carries its own no-break space (`<span aria-hidden="true">&nbsp;→</span>`), so a flex box holding a text action declares no `gap`. See The Bound Line Rule in `DESIGN.md`.

### Formatting

Run `npm run format` before committing. CI enforces Prettier + ESLint via `npm run lint`.

## Important Patterns

### Theme colour

`toggleTheme` (`#lib/stores/themeStore.svelte.ts`) also repaints both `theme-color` metas from the computed `--color-background`. The pre-hydration copy of the same logic is in `src/app.html` (and again in `static/404.html` and `static/offline.html`), where the stylesheet does not exist yet and the two grounds are written as literals; `src/lib/utils/designTokenParity.test.ts` binds those literals to the tokens.

### Content Security Policy

`csp` in the `sveltekit()` options of `vite.config.ts` (hash mode), written by Kit as a `<meta>` on
every prerendered page — GitHub Pages sets no headers, so `frame-ancestors`
cannot be set. `script-src` has no `'unsafe-inline'`: Kit hashes its own
bootstrap and the config hashes `app.html`'s inline scripts from the file. A new
inline script or handler anywhere is therefore blocked, and the E2E fixture fails
any test whose page reports a CSP violation. That includes the
`this.__e=event` attribute Svelte prerenders for an `onload`, an `onerror`, a
`use:` action or a spread on an `<img>` or `<iframe>`: listen from an attachment
instead, as `plateFallback` does. A new external origin (an embed, an API) needs
its host added to the matching directive.

### WebMCP

`#lib/utils/webmcp.ts` registers the site's agent tools with `document.modelContext`;
the root layout imports it only where that exists. The tools are the MCP server's
twelve (same names, arguments and records: both read `/api/*.json` through the
shared `utils/apiDocumentLoader.ts`, `apiSearch.ts`, `apiViews.ts` and
`apiCitation.ts`) plus `show_publications`, which opens the publications index on a
filtered view through `goto`. `apiViews.ts` is where a list or CV overview is cut
from its document (no descriptions in `list_dh_projects`, section sizes from `get_cv`),
so change a listing there, never in one surface. The list itself is
`utils/webmcpToolNames.ts`, which is also what `check:agentic` expects Lighthouse to
see. Three runtime rules: `execute` returns plain JSON-serialisable values, which
the browser serialises; a failure is _returned_ as `{ error }`, phrased as the way
to recover, because a rejection reaches the agent only as a bare `UnknownError`
(each tool's `outputSchema` admits that shape beside its result); and a cancelled
call (its `signal` aborted) settles at once, by rejecting.

`toolCatalogueParity.test.ts` compares the two catalogues over the protocol (names,
parameters, enums, bounds, defaults, required sets; descriptions may differ), and
`originTrial.test.ts` starts failing 30 days before the token expires.

**Origin trial.** Stock Chrome exposes `document.modelContext` only to pages that
carry the WebMCP origin-trial token (Chrome 149–156; an extension to 162 was
proposed on 2026-09-29). The token goes in the `<head>` of `src/app.html` as
`<meta http-equiv="origin-trial" content="…">`, a meta tag rather than a script,
so the CSP does not apply to it. It is registered for
`https://www.frederickmadore.com` at
<https://developer.chrome.com/origintrials/#/register_trial/4163014905550602241>
(Google sign-in). The token was added on 2026-10-08 and **expires 2027-03-30**
(its `expiry`, decoded from the base64 payload). Chrome ignores an expired token
silently. Before expiry Google emails a renewal link, and
renewing asks for feedback again. When the trial ends, remove the tag. CI passes
the experimental-features flag, so `check:agentic` proves the tools whether or
not the token is current. PageSpeed Insights shows whether it is: with a live
token its three WebMCP audits turn from not applicable to scored.

### Filter Implementation

Entity-index pages instantiate `new EntityFilterSystem(config)` from `#lib/utils/entityFilterSystem.svelte.ts` and read/mutate it directly (no store `$` prefix). The config lists the page's **dimensions** (`EntityDimension` in `entityFilterCore.ts`): key, URL `param` (plus any `legacyParams` still read), `label`, `options`, `match`/`countExtractor`, and `placement` (`bar-primary`, `bar-secondary`, `bar-toggle` for a one-value facet drawn as a single chip, `grid-list`, `grid-chips`, with `limit` for a cut facet and `yearsBeside` for the column the year slider shares). The filter bar, the facet grid, the "Filtered by" line and the URL sync all read that list, so a new facet is one entry. A keyed facet (the co-authors, keyed on `personId` through `utils/personFacet.ts`) supplies `valueLabel` for its display form and `alias` for the names old links and agents use; tags take `tagAlias`.

- Toggle facet values: `system.toggle(key, value)`; set from a URL: `system.setFromUrl(key, values)`
- Range filters: `system.updateYearRange(min, max)`, `system.resetYearRange()`
- Clear all: `system.clearAllFilters()`
- URL⇄state sync: `{@attach urlFilterSync({ system, search: system.search, sort })}` (`years: false` on a page with no year control). The WebMCP `show_publications` tool writes the publications index's parameters from `PUBLICATION_URL_DIMENSIONS`, which a runes test holds to the index's dimensions

### Site search

`/search` is the one page that searches every section. Its index, `/search.json`, is prerendered from the full datasets by `#lib/server/searchIndex.ts` (plain text, one entry per record; a new content type needs a mapper there and a section in `SEARCH_SECTIONS`) and downloaded only when the page opens. Matching, ranking and snippets are pure, in `utils/siteSearch.ts`, over the same query rules as the index pages and the agent tools (`searchText.ts`): a term matches anywhere, except that a two-letter word or an acronym ("AI", "OCR") has to be found whole. The page is `noindex`, absent from the sitemap and has no Markdown twin.

### Citation/Bibliography

Two modules, both pure (they import types and other pure helpers from `utils/`, no data), so `mcp/` bundles them rather than reimplementing them:

- `bibtexGenerator.ts` — `generateBibtex()`, the only export format the site produces; also prerendered per record as `/publications/<id>.bib` (`routes/publications/[id].bib`)
- `citationFormatter.ts` — `formatCitation()`, which builds the **display** reference as HTML, not an export format; `formatReferenceHtml()`, the whole reference as one HTML string (host italic from `formatCitation`, title italic only for a book — the same rule the CV sets by), which the record rail prints; and `formatReferenceText()`, that HTML stripped to plain text — what the index row's `Cite` button and the record rail's "Copy reference" put on the clipboard (via `utils/clipboard.svelte.ts`, whose `createCopyFeedback` owns the three-state control), and what `utils/apiCitation.ts` hands to assistants (the MCP server and the WebMCP tools). One formatter, three products: page, clipboard and agent can never disagree about the same work.

"Download BibTeX" on a record is a plain link to the prerendered `/publications/<id>.bib`. On the index (`BibtexExport.svelte`) it is a link to `/publications.bib`, every record in one file; once a filter is set, the page fetches that file and cuts the listed records out of it (`utils/bibtexSelection.ts`), so the generator never reaches the client.

`utils/grants.ts` formats every grant amount and decides which grants a
publication's JSON-LD names: never one that began after the work appeared.

There is no APA/MLA/Chicago generator. Adding one belongs here, where the site and the MCP server both pick it up.

### SEO

- `SEO.svelte` component for page metadata, and the page's WebPage schema
- `seoUtils.ts` generates SEO descriptions, keywords and page titles (`recordPageTitle`); JSON-LD factories are imported from `jsonLdSchemas.ts` only
- JSON-LD: `jsonLdSchemas.ts` (site and page factories: WebSite, Person, WebPage,
  grants), `entityJsonLd.ts` (one builder per record type, run in each `[id]`
  route's server load), `breadcrumbJsonLd.ts` (BreadcrumbList, from route paths,
  starting at Home), all rendered into `<svelte:head>` by `JsonLd.svelte`
- JSON-LD addresses are absolute: build them with `siteUrl()` from
  `siteHelpers.ts`, never from `resolve()`/`asset()`, which `paths.relative`
  renders as `./…` or `../…`. Record dates go through `formatJsonLdDate()` at the precision the
  data has. A record node's `@id` is its page URL + `#record` (`recordEntityId`),
  named by the page's WebPage `mainEntity`. `npm run check:structured-data`
  enforces both rules on the build
- FAIR Signposting on publication pages (`signposting.ts`, rendered by
  `publications/MetaTags.svelte`): `type` (schema.org type + `AboutPage`),
  `describedby` the record's `.bib`, `author` the ORCID, and the DOI as
  `related`, never `cite-as`, which must resolve to the page itself and a DOI
  resolves to the publisher
- RSS at `/rss.xml`, sitemap at `/sitemap.xml`

### Markdown twins and llms.txt

Every content page has a prerendered Markdown version at its own address with
`.md` added (`/index.md` for the home page), per llms.txt v2: the `*.md`
server routes under `src/routes/` (`publications.md/`, `publications/[id].md/`,
`cv.md/`, …), built by `#lib/server/markdown/` from the same data modules as the
HTML — never by scraping it. Index twins list the whole dataset the HTML index
pages through. Prose authored in route markup (the home page, each research
project) is read from the `.svelte` source by `svelteProse.ts`, which throws on
any Svelte it cannot read; HTML bodies go through `htmlToMarkdown.ts`. Links
inside a twin point at other twins (`resolveLink`). The CV is printed twice, by
the section components and by `cv.ts`: which records each section holds and in
what order is decided once, in `#lib/utils/cvSections.ts`, and the consulting
and computer-skills entries are data (`#lib/data/consulting.ts`,
`#lib/data/computerSkills.ts`). Change a section's selection there, never in a
component.

`SEO.svelte` announces the twin with `<link rel="alternate" type="text/markdown">`
for the route ids in `#lib/utils/markdownTwin.ts`, plus `<link rel="describedby">`
to `/llms.txt` (built in `#lib/server/llmsTxt.ts`). A new content route needs a
twin route and an entry there, or neither: `npm run check:prerender` fails on an
announced twin that did not ship, a shipped twin its page does not announce, a
twin in the sitemap, or an llms.txt link into the site that resolves to nothing.

### Network Visualisations

Three views share one data model (`NetworkData` from `networkAggregation.ts`), and which one a section uses is a **data decision, not a stylistic one**:

- **`NetworkArcDiagram`** — egocentric networks (co-authors, co-presenters). Every node joins the centre by construction, so those spokes encode nothing; the centre is dropped and the collaborators become a ranked ledger with arcs for the connections that _do_ carry information.
- **`NetworkMatrix`** — co-occurrence corpora (keywords, tags). At ~25 terms and density ≈ 0.3 a force layout is a hairball; a matrix draws the same pairs with no overlap. Rows are spectrally seriated (`seriation.ts`) so thematic blocks gather on the diagonal.
- **`NetworkGraph`** — a settled, deterministic d3-force map. Reserved for the institution network, where spatial clustering is the actual question.

All three render inline SVG (never canvas), so marks are focusable and CSS-themed; shared plate chrome lives in `src/styles/components/network-viz.css` and `NetworkTooltip.svelte`. Layout maths is pure and unit-tested in `networkLayout.ts`, `networkMatrix.ts`, and `seriation.ts` — keep it there rather than in the components.

The two visualisation pages share `VizPage` (metadata, masthead, contents ledger) and the pure derivations in `utils/vizPage.ts`; `numberSections` sets the § numbers from the order the sections are written. The count tables share `count-table.css` and `CountCell`.

### Heavy Libraries (Code Split)

D3, MapLibre, and jsPDF are split into separate chunks via `build.rolldownOptions.output.codeSplitting` in Vite config. Use dynamic imports for them. There is no charting library: ECharts was retired (issue #222) and every chart is the site's own SVG or HTML. Counts per year are `YearColumns` (the `.year-bar` strip) or, stacked by type, `StackedYearBars` (SVG, maths in `stackedColumns.ts` and `chartAxis.ts`); rankings are `RankedBars` (the `.proportion-ledger` row); projects by year is `ProjectYearMatrix` and talks by project `CrossTabTable` (native tables shaded by count); venues are `VenueLedger`. Add a view in one of these idioms, never by reintroducing a canvas library.

The same `codeSplitting` block also consolidates what every page loads: a `framework` group (Svelte, Kit, and the bundler helpers) and an entries-aware `shared` group for small utilities and components reused across routes, one chunk per exact set of routes that shares them. Its `entriesAwareMergeThreshold` stays **0**: a merge folds small subgroups into a neighbour, which makes _passengers_ — code a route downloads but never imports (the visualisation pages' chart utilities once rode on `/teaching`). `npm run check:bundle` guards both boundaries: a group captures its modules' dependencies too, so the `shared` allow/deny lists in `vite.config.ts` must never admit a module that reaches a dataset or a heavy library; and every route's chunks are compared with its source imports (`scripts/lib/source-graph.mjs`), failing on any passenger.

## Design Context

**Direction: Ink + Signal — the press archive, read computationally.** Source of truth: `.impeccable.md` (read that file for the full brief). Summary below for every session.

### Users

Primary: **academic peers** — fellow researchers in Islamic studies, African studies, digital humanities. Desk-based, short sessions, more scanning than reading, trust typographic rigor over flash. Job-to-be-done: find and cite Madore's work, or check on current projects, quickly — while having the site corroborate that he's a serious person. Visitors should feel they are inside a working archive, not on a personal-brand page.

### Brand Personality

**Ink + Signal.** Three-word distillation: _documentary, exacting, alive._ The identity comes from the collision of the two source materials: the West African press corpus the scholar studies (nameplates, section rules, typeset bibliographies) and the computational layer he builds (structured metadata, corpus counts, machine-readable everything). The page itself demonstrates the method — primary sources set with editorial gravity, apparatus set in a machine voice. The masthead asserts; the apparatus reassures.

### Aesthetic Direction

**Commit to the collision; retire tasteful restraint.** The previous "editorial evolution" (warm paper + ink-blue + Fraunces/Spectral/Commissioner + quiet glass) was a genre — recognisably "thoughtful academic site" — rather than an identity. Ink + Signal keeps the paper ground and editorial discipline but makes the two halves of the work visible and loud where it counts.

**Mood:** post-independence West African newspaper nameplates and press typesetting (heavy rules, capital mastheads, dated columns); critical editions and typeset bibliographies (apparatus as aesthetic); microfilm readers (dark mode is a negative, not a "dark mode"); editorial-brutalist web tempered by book-quality serif text.

**Avoid:** templated academic CMS defaults; AI-slop tells (gradients of any kind, glassmorphism, glow, `border-left` accent stripes, rounded cards with soft shadows); code-editor/terminal aesthetics (mono is _metadata_, never body copy, never a whole-page theme); soft-launch minimalism (acres of whitespace, single-column feature pages, hero photos with overlay text).

**Theme.** Daylight and midnight are both first-class, and the type is warm in both. Daylight: warm paper `#FAF7EF`, ink `#191509`, one accent. Midnight is the same page photographed as a **microfilm negative** — the ground swaps to verdigris film `#081713` (a green-black cut from the accent's hue, at the luminance of the old warm near-black), type swaps cream `#EFE7D6`, the pine accent brightens to `#4FBB99`. Not slate, not navy, not warm charcoal, not an inversion filter. Every literal is a `--sys-*` anchor in `variables.css`; semantic tokens only point at anchors.

**Typography — two voices, strictly cast.** **Archivo** (display grotesque: nameplate, h1–h3, section heads, big data numbers), **Newsreader** (news serif: all prose, h4–h5, subtitles, captions, italics), **Spline Sans Mono** (the _data voice_: eyebrows, datelines, counts, nav, filters, chips, DOIs, pagination, `h6` — anything that could be a database column). Never blur the voices: no mono headlines, no serif metadata. The one deliberate exception is `h6`, the smallest heading tier, which is a metadata label and is cast mono/uppercase/letterspaced in `typography.css`. Retired: Fraunces, Spectral, Commissioner, JetBrains Mono — and with them the "knowing exception" clause.

**Color — two inks on two grounds, one accent.** **Pine** — a warm teal (`--color-accent: #1E6A56` daylight / `#4FBB99` midnight) is the single accent; it marks _the current thing_ (active nav, eyebrows, key numbers, the one primary CTA, link underlines). **Ink** (`--color-primary`) is the dominant structural colour (rules, solid fills, selected chips, nameplate). Apply by weight: ground ≫ ink ≫ accent — the accent never fills large areas except the single primary button. Grounds and ink stay warm; the accent is the one cooler note. Retired: ink-blue, amber, and the earlier press-vermillion accent. New viz colours derive in OKLCH from the ink + pine anchors (`--sys-viz-1..7`).

**Structure — hierarchy is drawn in rules.** 5px/4px heavy rules open mastheads; 3px rules open sections; 1px hairlines separate entries (ink-coloured, never gray). **Ruled sections** (3px ink rule + Archivo head) are the standard module. **The ledger** (hanging mono key/date left, serif content right, hairline between rows) is the universal record idiom — publications, CV entries, activities, metadata, facets. **Flat chips** (1px border, sharp corners, mono caps, count appended; selected = solid ink fill). **Corners are square; shadows and glass do not exist.** Depth comes from ink density and rule weight. Idiom classes live in `src/styles/components/ink-signal.css`.

**Data as ornament.** The only decoration permitted is real data made visible: year-distribution bar strips, corpus counts, frequency-scaled key-term lists. If a flourish doesn't encode something true, it goes.

**Imagery.** Photographs, covers, scans are _plates_: square corners, 1px border, mono or serif-italic caption below (`Fig. 1 — …`). **Motion:** nearly none — instant state changes; at most a short fade on page enter. The register is print, not app.

### Design Principles

1. **Two voices, strictly cast.** Document voice (Archivo/Newsreader) for what the scholar writes; data voice (Spline Sans Mono) for what the machine indexes. Every string belongs to one. Blurring them is the system's only unforgivable error.
2. **Hierarchy is drawn in rules.** Reach for the rule system (5px masthead, 3px section, 1px hairline) before size or colour. The page should be navigable if all type were one size.
3. **The ledger is the default record.** Any dated/keyed record renders as a hanging-column ledger row, not a card.
4. **The accent marks the present.** Pine means "current, active, newest, primary." If it appears more than a handful of times per screen, demote occurrences until it's scarce.
5. **Data is the only ornament.** Year-bars, counts, term frequencies may decorate because they're true. Nothing else may.
6. **Print register, both themes.** Square corners, no shadows, no glass, no glow, near-zero motion — daylight _and_ midnight. Midnight is a microfilm negative designed as its own pass.
7. **Peer-respecting density.** Scholars scan; dense, well-typeset information signals seriousness. Don't pad with whitespace when structured information serves better.
