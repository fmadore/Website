# website-mcp

An [MCP](https://modelcontextprotocol.io/) server over the academic record published at
[frederickmadore.com](https://www.frederickmadore.com). Connect it to Claude (or any MCP
client) and ask questions about the publications, talks, research projects, digital
humanities work, and CV instead of browsing for them.

> **What this is not.** This server covers Frédérick Madore's _own_ scholarship. The
> [IWAC](https://islam.zmo.de/s/westafrica/) MCP server covers the West African source
> archive he studies. Different corpora — connect both if you want both.

## Install (Claude Desktop)

Download **`frederickmadore-website.mcpb`** from the
[latest release](https://github.com/fmadore/Website/releases?q=mcp-v) and double-click it.
Claude Desktop opens an install dialog; click Install. That is the whole procedure — no
config file to edit, no terminal, and no need to have Node installed, since Claude Desktop
supplies its own runtime.

Claude Desktop will warn that the publisher is unverified. That is expected and permanent —
see [Why the bundle is unsigned](#why-the-bundle-is-unsigned).

Every commit also builds the bundle: open the latest run under
[Actions](https://github.com/fmadore/Website/actions) and download the `mcpb` artifact if
you want an unreleased build. To build it yourself, see [Commands](#commands) below.

There is one optional setting, **Site address**, in the extension's configuration pane.
Leave it blank unless you are developing against unpublished content.

### Check it works

Ask: _"What has Frédérick Madore published about religious activism on campuses?"_

## Install (other clients)

Anything that speaks MCP over stdio can run the server directly. This path uses the
developer build rather than the bundle, so it needs **Node 20 or newer**.

```bash
git clone https://github.com/fmadore/Website.git
cd Website
npm install          # also builds the server
```

**Claude Code:**

```bash
claude mcp add frederickmadore -- node /absolute/path/to/Website/mcp/dist/index.js
```

**Anything reading `mcpServers` JSON:**

```json
{
	"mcpServers": {
		"frederickmadore": {
			"command": "node",
			"args": ["/absolute/path/to/Website/mcp/dist/index.js"]
		}
	}
}
```

## Tools

| Tool                     | What it does                                                                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `search_publications`    | Search books, articles, chapters, reports, theses. Filter by type, tag, country, project, language, year range.                  |
| `get_publication`        | One publication in full — abstract, DOI/ISBN/ISSN, Wikidata and OpenAlex ids, open access, contents, reviews, citing works.      |
| `search_communications`  | Search conference papers, lectures, seminars, workshops, panels, podcasts.                                                       |
| `get_communication`      | One talk in full, including panel programmes and participants, and the course of a talk given as teaching.                       |
| `search_activities`      | Search news and activity entries, matching against their full body text.                                                         |
| `get_activity`           | One activity in full, including its complete body text.                                                                          |
| `list_research_projects` | All research projects, each listing the ids of its publications, talks, grants and fieldwork.                                    |
| `get_research_project`   | One project in full: its complete narrative, span, regions, source languages, funding, cross-references.                         |
| `list_dh_projects`       | Digital archives, datasets, tools and applications, without their descriptions. Optionally one `group`: `project` or `software`. |
| `get_dh_project`         | One digital humanities project or application in full, description and embeds included.                                          |
| `get_cv`                 | The person and the size of each CV section; or one section (`teaching`, `grants`, `consulting`, `computerSkills`, …).            |
| `get_citation`           | BibTeX, or a plain-text reference.                                                                                               |

Digital humanities projects and standalone applications share one dataset, so the tool
names stay `*_dh_projects` / `*_dh_project`. Each record carries a `group` (`project` or
`software`); an application also carries `application` (status, operating system,
licence, interface languages) and lists where to install it among its links.

Every work that cites a publication is listed in its `citedBy`. Where the citing work has
been read, the entry carries a `context`: `quoted` with the passages that cite the
publication (page and how it is cited), `bibliography-only`, or `unread`; the record's
`citationContexts` names who located the passages and when. These are the quotations
[`/publications/citations`](https://www.frederickmadore.com/publications/citations) prints.

Teaching is the CV's `teaching` section: the courses taught, with descriptions and syllabi,
and the guest lectures, including the talks given as teaching (each linked to its talk).

Search matches accent-insensitively, so `cote d'ivoire` reaches `Côte d'Ivoire`. A term
matches anywhere in a word, except that a two-letter word or an acronym (`AI`, `OCR`) has to
be found whole. `type` is a closed list (the schema enumerates it, so `thesis` is refused
rather than silently matching nothing) and `country` matches a whole value (`Niger` does not
reach `Nigeria`); `tag`, `project` and `language` match any part of one, and a tag can be
asked for by its acronym (`AI` for `Artificial Intelligence`). A span of years that ends
before it starts is refused. Search results are paginated with
`limit` (default 10, at most 50) and `offset`, say how to widen a search that matches
nothing, and link every hit as a `resource_link` to its record resource. Every tool returns
both a readable text block and schema-validated structured content; list tools return
`{ count, items }`.

The listings stay listings: `list_research_projects` omits the narratives and
`list_dh_projects` the descriptions and embeds (it once returned 100,000 characters, past
what MCP clients show a model inline), and `get_cv` without a section returns the person and
the section sizes. The `get_*` tools and the resources below return the rest. Every tool is
annotated read-only, idempotent and closed-world: it reads one curated corpus, nothing else.

The site registers the same twelve tools in the browser for agents visiting it, through
WebMCP (`src/lib/utils/webmcp.ts`). Both read the same API documents through the same
loader, search, view and citation code in `src/lib/utils/api*.ts`, so the two cannot drift.

Search returns headlines; the `get_*` tools return whole records. Every dataset carries its
full text — publication and talk abstracts, activity bodies, project descriptions, and the
research narratives — so nothing on the site is searchable but unreadable.

## Resources

The seven API documents are exposed as MCP resources under `website://api/`: the discovery
manifest, research, publications, communications, activities, digital humanities projects
and software, and the CV (whole, every section at once). Each record is also a resource,
through one template per dataset — `website://publications/{id}`,
`website://communications/{id}`, `website://activities/{id}`, `website://research/{id}`,
`website://digital-humanities/{id}` — which is what search results link to. The templates
have no listing (a few hundred records would swamp `resources/list`) but complete their ids.
Tools are the efficient path for filtered questions; resources are the complete,
URI-addressable data for clients that want the data plane directly.

## How it works

The server reads the site's published JSON documents (`/api/*.json`) over HTTP and holds
validated responses in memory for five minutes. Concurrent requests share one fetch, and failed
requests can be retried. There is no database, no search index, and no
data of its own: the corpus is a few hundred records, so a linear scan is cheaper than the
machinery needed to avoid one. The next request after expiry picks up new content.

`WEBSITE_API_TIMEOUT_MS` bounds the complete fetch, including the response body (default
10,000 ms). `WEBSITE_API_CACHE_TTL_MS` sets the cache lifetime (default 300,000 ms). Both
accept milliseconds: the timeout must be positive; a zero TTL disables persistent caching.
Incompatible API versions and malformed documents are rejected before caching. A setting
passed as an empty string counts as unset, here and for the HTTP server below.

The server uses the stable TypeScript SDK v2. `serveStdio()` and `createMcpHandler()` serve
both the stateless `2026-07-28` protocol and legacy 2025-era clients from the same server
factory, so the tool and resource surfaces cannot diverge between transports. Modern
`tools/list`, `resources/list`, `resources/templates/list` and `resources/read` responses
advertise a one-hour public cache hint. Reading a record that does not exist is the
protocol's "resource not found" (`-32602` with the `uri`), so a client can tell it from a
site that did not answer.

### Streamable HTTP

Build and run the stateless remote endpoint locally:

```bash
npm run mcp:build
npm run start:http -w mcp
```

The MCP endpoint is `http://localhost:7860/mcp`; `/` and `/healthz` return a small health
document. Local runs bind to `127.0.0.1`. Set `MCP_BIND_HOST=0.0.0.0` deliberately for
containers or public hosting; Hugging Face Spaces select this automatically when
`SPACE_HOST` is present. `PORT` and `WEBSITE_API_BASE` remain configurable.

Host and Origin guards use the SDK validators. Loopback hostnames and `SPACE_HOST`
are trusted; add comma-separated hostnames (without scheme or port) through
`ALLOWED_HOSTS` and, separately, `ALLOWED_ORIGIN_HOSTS`. The Origin policy is
hostname-based; ports on those trusted hosts are not restricted. Native clients
without Origin are accepted; untrusted, malformed, and null origins are rejected.
Forwarded headers do not override these guards; configure the proxy's actual Host.
A page on a trusted origin can call the endpoint from the browser: the server answers its
CORS preflight and names that origin, never `*`, in `Access-Control-Allow-Origin`. A proxy
in front of it should not add the header a second time.

`get_citation` is not reimplemented here — the build aliases `#lib` and bundles the site's
own `bibtexGenerator` and `citationFormatter`, so the BibTeX this returns is byte-identical
to the site's download button. Only BibTeX and a plain reference are offered because those
are the only formats the site itself generates; adding APA/MLA/Chicago is a change to
`src/lib/utils`, after which it lands here for free.

### Developing against unpublished content

Point the server at a local build instead of the live site:

```bash
npm run build            # at the repo root, produces build/api/*.json
npm run preview          # serves it on :4173
WEBSITE_API_BASE=http://localhost:4173 node mcp/dist/index.js
```

### Commands

| Command             | What it does                                                                    |
| ------------------- | ------------------------------------------------------------------------------- |
| `npm run mcp:build` | Build the stdio, HTTP, and shared server bundles in `mcp/dist/`                 |
| `npm run mcp:pack`  | Build the installable `mcp/dist/frederickmadore-website.mcpb`                   |
| `npm run mcp:check` | Type-check                                                                      |
| `npm run mcp:smoke` | Build both, then drive each over the protocol against a local build of the site |
| `npm test`          | Unit tests (search and ranking), run with the site's suite                      |

`npm run mcp:smoke` needs `npm run build` at the repo root first. It exercises the
developer build _and_ the server unpacked back out of the `.mcpb` — the artifact people
actually install — and drives the same factory over stateless Streamable HTTP. Both modern
and legacy protocol eras are covered. CI runs the whole thing on every pull request, so a
renamed API field, a broken tool registration, or a bundle that fails to start is caught
there.

### Releasing

Release from a branch, and merge it once it holds the release's registry entry. The unit
tests require [`server.json`](server.json) to describe the version `package.json` is at, and
the entry records the SHA-256 of a bundle that exists only after the release, so a version
bump on `main` would fail CI, and hold up the site's deployment, until the entry followed.

1. On a new branch, set the version (a plain `x.y.z`) and commit both files it changes:

   ```bash
   npm version <version> -w mcp --no-git-tag-version
   git commit -m "Bump the MCP server to <version>" mcp/package.json package-lock.json
   ```

2. Push the branch and release from it: push a tag, or use Actions → **Release MCP bundle**
   → Run workflow and choose the branch.

   ```bash
   git tag mcp-v<version> && git push origin HEAD mcp-v<version>
   ```

   The workflow type-checks, builds the site, builds and smoke-tests the bundle against
   real API documents, and only then publishes it as a release asset. Nothing ships that has
   not booted.

3. Fetch the entry the workflow stamped for that bundle, commit it to the branch, and merge:

   ```bash
   gh release download mcp-v<version> --repo fmadore/Website --pattern server.json --dir mcp --clobber
   git commit -m "Record the <version> registry entry" mcp/server.json
   ```

### Publishing to the MCP Registry

[`server.json`](server.json) is the server's entry for the official
[MCP Registry](https://modelcontextprotocol.io/registry/about) (in preview), as
`io.github.fmadore/frederickmadore-website`. The registry stores metadata only: the entry
points at the release's `.mcpb` and records its SHA-256, which clients check before
installing. The committed file describes the latest release.

The hash must be the hash of the uploaded file. The bundle is a zip with build timestamps,
so a local rebuild of the same commit hashes differently. The release workflow therefore
stamps `server.json` for the bundle it publishes (`scripts/release/stamp-mcp-registry.mjs`) and
attaches it to the same release, from which step 3 above commits it. Publishing stays
manual, and needs a GitHub sign-in as `fmadore`:

1. Install `mcp-publisher` from the
   [registry's releases](https://github.com/modelcontextprotocol/registry/releases) (the
   [quickstart](https://modelcontextprotocol.io/registry/quickstart) has one-line installs
   for each platform, including Windows on ARM).

2. From `mcp/`, check the entry, sign in, and publish:

   ```bash
   mcp-publisher validate
   mcp-publisher login github
   mcp-publisher publish
   ```

   `validate` sends the file to the registry's validation endpoint; `login github` opens
   GitHub's device flow; `publish` reads `./server.json`. The registry token that
   `login` stores expires within minutes, so run `publish` straight after it; a
   `401 … token is expired` means log in again.

3. Confirm the listing:

   ```bash
   curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.fmadore/frederickmadore-website"
   ```

`npm test` checks the committed entry against the registry's limits (`scripts/release/mcp-registry.test.mjs`).
The step could later run in `release-mcp.yml` through `mcp-publisher login github-oidc`, which
needs `id-token: write` and no stored secret.

### Why the bundle is unsigned

Claude Desktop warns that the publisher is unverified. That is deliberate and will not
change.

`mcpb` verifies a signature by shelling out to the OS trust store — `security verify-cert
-p codeSign` on macOS, the PowerShell equivalent on Windows — so only a certificate issued
by a recognised CA clears the warning. Those cost money annually and require validating
your identity; this project does not buy one.

`mcpb sign --self-signed` is not a workaround. A certificate chaining to nothing trusted
verifies as `unsigned`, so the file gains ~2 KB and nothing else — including in Claude
Desktop, which uses this same verification code. An honest unsigned bundle is better than
a signature the loader ignores.

### How the bundle is built

`pack.mjs` inlines every dependency into one minified file (no `node_modules/` to ship),
targets Node 20 rather than 24 since Claude Desktop supplies the runtime, and writes a
`package.json` marking the output as ESM. The manifest's tool list is not hand-written: the
script starts the freshly built server, asks it over the protocol what tools it has, and
writes the answer. A hand-maintained list is a second source of truth that drifts the
moment a tool is renamed.

The archive is written with `fflate` directly rather than through the `@anthropic-ai/mcpb`
CLI. That CLI packs with exactly this call — `zipSync` at level 9, Unix mode bits in the
external attributes — but it also pulls in `@inquirer/prompts` for its interactive `init`
wizard, and with it a `tmp` carrying two unfixed high-severity advisories. Nothing here
runs `init`, so that was 171 packages and a failing `npm audit` in exchange for one
`zipSync` call. Manifest validation is a short required-field check in `pack.mjs`, which is
the part that matters for a manifest generated from a fixed template.
