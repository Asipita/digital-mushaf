# Digital Mushaf: audit and implementation architecture

> **Abandoned on 22 December 2026. Historical record only.**
> Replaced by [the new redesign plan](../redesign-plan.md). Its source choices,
> architecture, feature list and implementation sequence are not active requirements.

Audit date: 22 December 2026. Scope after source review: prepare the architecture
and source checklist; continue the reader implementation when matched resources
are available. This document describes the intended implementation, not features
already shipped.

## Repository findings

| Area | Finding | Decision |
| --- | --- | --- |
| Framework | Next.js 13.3.0, React 18, Pages Router, strict TypeScript 5.0.4 | Keep the router, framework version and typing conventions for this refactor. |
| Tooling | pnpm lockfile, Tailwind 3, Axios; no test framework or CI configuration | Keep pnpm and existing dependencies. Use Node's built-in test runner for the new pure data checks. |
| Entry | `pages/index.tsx` fetches `/chapters` in `getStaticProps` and displays a directory | Replace with page 1 only after the page dataset is validated. |
| Chapter routes | `pages/[chapter].tsx` has no prebuilt paths and `fallback: 'blocking'` | Existing routes are generated on first request; the present application is not entirely generated at build time. |
| Data | `api.ts` uses `NEXT_PUBLIC_QURAN_API_URL`, defaulting to Quran.com v4 | No database or backend is needed. A source import must happen before static generation. |
| Requests | Chapter routes request chapter information, verses and the whole chapter directory | Preserve metadata where permitted, replace per-chapter rendering with page data. |
| Pagination | Current requests use `per_page=all`; a live chapter 2 probe returned all 286 ayahs | Do not report a truncation bug here. New importers should still handle pagination explicitly and validate totals. |
| Current page mode | Groups only the current chapter's verses by `verse.page_number` | Drops the other Surahs on shared pages and cannot represent a partial ayah across a page boundary. Group source words globally instead. |
| Layout | Both reading modes use normal browser text wrapping | Neither is a canonical Mushaf line renderer. No line layout dataset is stored. |
| Fonts | Google-hosted Reem Kufi Ink is loaded through `next/font`; Quran text otherwise inherits the browser font | No verified Quran font or QCF page fonts are bundled. Decorative heading typography is not sufficient for Quran rendering. |
| Navigation | Chapter picker, chapter-local page selection, RTL arrow keys, ayah jumping | Preserve useful behaviours in the new reader; remove chapter-local page restrictions. |
| Search | Directory substring matching on chapter number and names | There is no Quran text search, ayah-reference search or lazy search index to preserve. These require new local indexes. |
| Persistence | Three `digital-mushaf:*` localStorage keys hold last-read, verse bookmarks and settings | Preserve/migrate the existing records. Storage access and parsed object shapes need guards. |
| Restoration | Directory provides a resume link; opening the site does not resume automatically | Implement root restoration separately from explicit page links. |
| Settings | Font size, line height, `line`/`page` mode, light/sepia/dark theme | Map sepia to paper. Font size and line-height changes must become page magnification, not reflow. Old line/page modes are not single/spread preferences. |
| Ayah actions | Copy, native share with clipboard fallback, verse bookmarks | Keep these as contextual actions. Handle clipboard/share failures and cancellations. |
| Secondary content | No translation, tafsir or audio reader is implemented | Do not add these during the redesign. |
| Interface | Global chapter navbar, verse cards, persistent metadata, floating settings and page controls | Replace with a single quiet toolbar and navigation outside the text. |
| Accessibility | Some labelled controls and RTL attributes exist; overlays lack a full dialog focus lifecycle | Add proper dialogs, focus restoration, keyboard dismissal and Arabic language attributes. |
| SEO | Shared `Seo` includes title, description, canonical, Open Graph and Twitter metadata | Reuse and extend it with page metadata and canonical aliases. |
| Sitemap | Server-generated sitemap lists `/` and 114 chapter URLs | Generate the 604 canonical page URLs locally; preserve Surah discovery without duplicate canonical reading URLs. |
| Other files | Default `/api/hello` and starter images are unrelated to reading | Remove only when replacing the relevant interface; no need to change them in this preparatory work. |

There is no local Quran snapshot, source manifest, content validator, browser
test setup or visual baseline in the repository. Existing TypeScript interfaces
mention word fields, but chapter fetches do not request words and the renderer
does not use line numbers or glyphs.

The deployed URL could not be inspected through the web tool during this audit;
visual findings above come from the repository, not an observed production UI.

## Source decision and constraints

The existing API has sufficient *categories* of word-level fields to investigate
a line renderer. A live page 1 response included `code_v2`, `text_uthmani`,
`v2_page`, `line_v2`, `page_number`, `line_number` and word positions, including
ayah endings. This proves availability of those fields for the sampled page,
not completeness or compatibility of the entire corpus.

[Quran Foundation's current developer terms](https://api-docs.quran.foundation/legal/developer-terms/)
require Content Sync for retained copies of supported resources and restrict
build-time bundles. The requested static architecture cannot simply extend the
old API caching pattern. No new bulk API snapshot has been created.

The proposed reference is QUL's matched KFGQPC V2 1421H Madani Hafs resource set.
The layout resource is listed as CC BY 4.0; glyphs and page fonts have separate
KFGQPC Mushaf terms. QUL downloads redirected to sign-in during this audit.
Resource compatibility, acquisition and outstanding licence questions are listed
in [the source checklist](./mushaf-sources.md).

This is a provisional source selection. The actual archives, word join and font
coverage have not been inspected. Arabic text will not be reconstructed, guessed
or normalized for rendering. V1, V2, V4 and other editions must not be mixed.

## Canonical data architecture

```text
Authenticated source download (one-time/manual or documented source mechanism)
  data/mushaf/source/          original archives, licences, revision manifest
       ↓ source-specific adapter, schema checks, exact word-location join
  MushafReference             source lines + ordered words + Surah inventory
       ↓ transform without changing Quran strings or glyphs
  MushafPage[604]              explicit lines, word records and boundary anchors
       ↓ integrity gate + font coverage checks
  data/mushaf/generated/      build-only page files and compact navigation maps
  public/mushaf/fonts/        unchanged page fonts, served with the application
  public/mushaf/search/       Unicode search shards, loaded only on demand
       ↓ getStaticProps / getStaticPaths, fallback: false
  /page/1 … /page/604          current page and, where needed, its facing page
```

Only `lib/mushaf/model.ts` and the structural validator are implemented now.
The directories, adapter, asset pipeline and new routes above remain planned.
The full reference stays on the build side, never in initial browser props.

The page model has an edition ID and ordered discriminated line types: ayah,
Surah heading and Bismillah. Ayah lines contain source-ordered words, each with
its original global ID, `surah:ayah:position` location, ayah reference, Unicode,
QPC glyph, kind and font page. Division/sajdah boundaries have explicit word
anchors. This allows multiple Surahs per page and partial ayahs without making
Surah membership determine layout. Embedded Quranic marks stay in the source
strings; boundary metadata is not a reason to append invented textual marks.

The adapter must populate heading and Bismillah slots from the selected layout,
including a heading at the end of one page and Bismillah on the next. No empty
line may be silently interpreted, inserted or dropped. Bismillah text should
come from the verified source's 1:1 word sequence without its ending marker;
its heading font/asset requires a compatible, licensed rendering choice.

Generated files should be written to a temporary directory, validated in full,
then promoted together. Missing pages, unmatched locations, unexpected schemas,
font mismatches or failed imports must terminate generation with actionable
errors. A cached snapshot may be reused only when complete, approved and
unchanged. Never substitute a blank page or reuse an unrelated font.

## Rendering strategy

Use QPC V2's page-specific word forms with the matching layout's explicit line
slots and alignment. Lay out each line without browser wrapping. Preserve word
order using RTL containers and source order; justify with inter-word space only.
Do not stretch word shapes, apply letter spacing, insert Tatweel or change text.

Pages 1 and 2 use their source's exceptional eight-line arrangement. Ordinary
pages use fifteen lines. The source archives must confirm these expectations
before release. Page proportions and the line grid stay fixed when magnified.
Exact physical spacing, marginal artwork and heading calligraphy still require
reference comparison; line assignments alone do not prove a pixel-exact replica.

Load only visible page fonts. Keep the encoded visual layer hidden until the
required fonts successfully load; expose a clear retry state on failure, never
meaningless fallback glyph codes. Treat glyph strings as text, not arbitrary
HTML. Match every rendered code point against its assigned font's cmap during
generation. Do not replace the QPC ayah ending with a UI circle or a marker from
another edition without verified evidence.

Provide one Unicode reading representation for assistive technology, with
`lang="ar"` and `dir="rtl"`; avoid duplicate announcements from the glyph layer.
Copy/share and text selection must use verified Unicode locations, including
selections across lines. A glyph font's visual appearance is not evidence that
its encoded characters are suitable for the clipboard or search.

Desktop spreads pair 2–3, 4–5 and so on, with increasing page numbers from right
to left. Page 1 and the final unpaired page are standalone. An explicit odd-page
URL still represents that page when its facing page is visible. Desktop uses
spread mode by default, narrow/mobile layouts use single mode; user preference
can request a larger single page. Verify pairing against the selected reference.

Use `100dvh`, safe-area padding and a stable page ratio. Small screens may scroll
or magnify the page without reflow. Swipes must be single-pointer, predominantly
horizontal and ignored during text selection, zooming or scrolling. Keep labelled
tap controls available; ArrowLeft advances and ArrowRight goes back. Respect
reduced motion and first/final boundaries.

## Reader, navigation and persistence

`/` initially serves page 1 with its canonical pointing to `/page/1`. Root-only
restoration reads validated storage before revealing the initial reading surface,
then replaces the URL with the saved page. Direct page links take precedence
over saved progress. Storage failure must leave a usable page 1. A pre-hydration
visibility flag, if needed, must not change React's rendered markup.

`/page/[page].tsx` statically generates 604 paths with no runtime Quran API calls.
Props contain the current page and at most its physical partner. A compact index
contains Surah/Juz/Hizb start locations and page ranges. Adjacent route data and
fonts may be prefetched after current fonts settle, respecting Save-Data and
network conditions. Browser history remains standard Next.js navigation.

Retain `/{chapter}` URLs. Static Surah entry pages can render the relevant start
page with useful Surah metadata and a page canonical. A small client bridge must
resolve old `#ayah-N` fragments using that Surah's local ayah-to-page map; HTTP
redirects alone cannot see a URL fragment. Navigate to a fully qualified target
such as `/page/42#ayah-2-255` after resolving the actual source mapping. Do not
hard-code the example mapping or drop legacy deep links.

The toolbar contains identity, index, search, bookmarks, settings and focus mode.
Lazy panels use a shared accessible dialog lifecycle: labelled title, initial
focus, contained keyboard focus, Escape, background inertness and focus return.
Keep secondary information out of the page surface. Context actions operate on
ayah markers or an explicit selection and disappear when dismissed.

The index has Surah/Juz/Page tabs, with Hizb navigation available secondarily.
Search first resolves page numbers, Juz numbers, names and `surah:ayah` syntax
from compact maps. Only Arabic text queries load Unicode search shards. Search
normalization is a separate derived field; rendered and copied text is unchanged.
Results navigate to the page with a temporary, reduced-motion-aware highlight.

Use a versioned preference shape with page, single/spread preference, paper/light/
dark theme and magnification. Validate enums, integer bounds and bookmark shapes;
catch both reads and writes. Migrate valid old `last-read.pageNumber`, verse
bookmarks and sepia theme. Resolve old bookmarks by source ayah maps; do not
silently discard them. Remembering progress must never replace saved bookmarks.

Use the requested paper/canvas/ink/olive/gold palette as CSS variables with an
intentional dark palette. Themes change colours, not layout. Fullscreen API
failure should retain a usable distraction-free mode. Controls remain discoverable
through focus, an explicit reveal button and touch.

## Incremental implementation and acceptance gates

| Phase | Work | Gate before proceeding |
| --- | --- | --- |
| 1 — data | Acquire approved sources; implement adapters, manifests, caching, atomic generation and 604 static routes | All source files verified; every word, ayah, line, heading and boundary accounted for; font coverage proven; partial generation fails. |
| 2 — renderer | QPC fonts, explicit lines, exceptional pages, headings and markers | Compare representative pages with the same physical edition, including split headings; no clipping, wrapping, missing marks or exposed glyph codes. |
| 3 — reading | Reader homepage, responsive spreads/single pages, controls, RTL navigation, magnification and themes | Correct desktop/mobile pairing, safe areas, stable layout, selection-safe swipes, keyboard and browser history. |
| 4 — secondary tools | Index, lazy search, migration/restoration, bookmarks, contextual actions and focus mode | Real return-visit tests, malformed/blocked storage, old URL fragments, independent bookmarks, dialog focus and clipboard behaviour. |
| 5 — quality | SEO/sitemap, font/network optimization, browser and visual regression tests | Production build succeeds with external Quran access disabled once sources are provisioned; reading makes no external Quran requests. |

After the new reader passes its replacement checks, remove the old chapter
renderer, directory cards, duplicate navbar, unused number conversion dependency
and unrelated starter files. Retain reusable SEO, source metadata types and useful
assets. Do not remove the old interface while the new one is source-blocked.

## Validation status and remaining work

Preparatory checks completed: 17 structural unit tests, strict TypeScript,
ESLint and the existing Next.js production build all pass. The initial sandboxed
build could not resolve Google Fonts; the build passed when run with network
access. This verifies the current application plus the new internal modules,
not the unimplemented 604-route reader. No dependencies or lockfile were changed.

`validatePage` compares transformed lines, word ranges, text, glyphs, font-page
assignment, headings and boundary anchors with normalized source records.
`validateMushaf` adds 604-page order, complete word coverage, unique locations,
114-Surah order, 6,236-ayah coverage and Bismillah metadata checks.
`assertValidMushaf` throws on failure. It is an importable gate, **not yet wired
into `pnpm build`**, because no source adapter or corpus is available.

These functions accept typed internal records; they do not parse untrusted raw
JSON/SQLite. The adapter must validate raw schemas, source provenance, font bytes
and metadata joins. The unit tests use plainly labelled structural tokens, not
Arabic Quran fixtures. Passing them is not validation of Quran content.

The source-backed regression set must cover pages 1, 2, 76–77 (split An-Nisa
heading/Bismillah in V2), the transition into At-Tawbah, mixed-Surah pages, Juz
boundaries, sajdah pages and page 604. Derive additional fixture page numbers from
the acquired metadata. Include source checksums and visual review notes for each.
No physical-edition comparison or scholarly verification has taken place.

There was no existing E2E infrastructure. When the reader is ready, add one
browser test dependency deliberately, with Chromium/Firefox/WebKit projects and
desktop/mobile viewports. Test restoration without a page-1 flash, all navigation
modes, legacy links, search, bookmarks, themes, focus, font failures, blocked
storage and responsive screenshots. Do not treat structural unit tests as E2E
or visual regression coverage.
