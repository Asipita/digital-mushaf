# Continuous reader implementation

22 December 2026. Open `/` for the surah index and Continue reading link,
or `/page/1` through `/page/604` for an explicit page. These routes
are enabled in both development and production. The redesigned reader is now
the main app experience, as explicitly requested. `/preview/reader` redirects
home; previous surah URLs resolve into page destinations.
The [redesign plan](redesign-plan.md) remains the product direction.

## Working behaviour

- Adjacent-page navigation works across surah boundaries, with first/final
  boundaries and RTL arrow keys. The page contains all source surah fragments.
- Single-finger horizontal swipes on the fitted page also turn pages: right
  advances and left returns. Gesture tracking is limited to the reading surface.
  Native scrolling and pinch zoom are not intercepted. Page/browser zoom,
  horizontal overflow, selection, scrolling, multiple touches, browser edges,
  long presses, loading and open Options suppress page swipes.
- The normal view has Index and Options controls, the Arabic page, and next/previous controls in
  document flow. The page number appears once. No controls cover the text.
- Every reading page shows its current Arabic surah name. Continuation pages
  use a small calligraphic title in the canvas's existing top margin; opening
  pages reuse their source heading without a duplicate. The first Quran word
  determines the running title on shared pages, while later source headings stay
  in place. Quran word rows and their positions are unchanged.
- Options opens appearance and page-size controls directly, with no nested menu.
  Desktop uses an inline side panel with no overlay or focus trap. Below 768px,
  the same controls use a native modal with Escape dismissal and focus return.
- The compact index prioritizes the surah list. Labelled search, go-to-page and
  saved-place icons expand their controls inline, one at a time. Search tolerates
  transliteration accents without changing displayed source names. Collapsing
  search clears the filter; Escape returns focus to its icon.
- Saved-page marking/removal and earlier ayah bookmarks are on the index.
  Readers can mark the last reading page or enter any valid page number. Source
  credits and edition information are in the index footer's inline About section.
- Opening `/` always shows the index. Continue reading opens the saved place;
  the index does not write progress. Explicit page/ayah destinations
  take precedence. Browser Back/Forward retain visited-page positions.
- Page size magnifies the entire canvas without reflow. Vertical and horizontal
  positions are restored after the scaled canvas has been committed, including
  a 200% page after reload. Paper/dark appearance changes colours only.
- Marked pages are independent of automatic progress. The reader stores its
  versioned state at `digital-mushaf:page-reader-v1` and leaves all old keys intact.
- Valid old page progress is read when needed. Earlier ayah progress and bookmarks
  are resolved through `/locate?surah=…&ayah=…`, using a live source
  lookup and an explicit `/page/N#ayah-surah-ayah` destination. Failed lookups
  preserve the original record and offer Retry.
- Storage reads, parsing and writes are guarded. A blocked store leaves a usable
  reader; the relevant controls explain when changes cannot be kept.
- A new page's fonts are prepared while the current page stays visible. Failed
  source/font loading retains the current page and its saved place with Retry.
- Production generates the index and all 604 reading routes at build time,
  with no runtime source lookup or regeneration for page turns. Adjacent route
  JSON and fonts preload after the current page is ready. Prefetch failures are
  silent and retryable; they never write progress. Development uses the live
  source path and Next.js disables route prefetching in that mode.
- Horizontal drags move the paper using a transform, without React updates on
  each touch movement. Cancelled gestures settle back over 180ms; an accepted
  turn shows the prepared page with a short 160ms entrance. Neither animation
  delays navigation. Reduced-motion preferences disable both movements. Native
  vertical scrolling, pinch zoom and magnified-page panning remain available.

## Source handling

The renderer uses the selected QCF V2 word/page/line fields and runtime font CDN.
The seven reviewed samples retain their stronger row-count checks. Other pages
use the documented heading-slot convention and surah metadata. Surah-ending
lines are centered; other unreviewed lines use inter-word justification. This
alignment policy has not been independently checked visually for every page.

The An-Nisa title follows the reference scan above page 77; it is removed from
page 76 without moving any Quran word to another source line. See the
[typography decision](typography-proof.md) for the correction and references.

The deprecated API's verse selection and V2 word page coordinates sometimes
disagree. Page 120 reports seven ayahs but initially returns six; page 121
initially includes an ayah belonging to 120 and omits its own last ayah. The
source adapter joins exact verse records from adjacent responses, filters by
explicit `v2_page`, checks duplicates for agreement, and requires the original
reported number of physical-page ayahs. Missing data is never invented or
silently accepted. Unexpected pagination, conflicts or unexplained gaps fail
closed. Source spaces inside compound glyph strings are retained literally.

`pnpm build` compiles the source parser, streams the entire edition through the
source checker, then runs Next.js. The checker writes per-page props to a
temporary directory and publishes `.mushaf-build` only after all 604 pages,
6,236 ayah endings and 114 surah starts pass. Requests share a small rolling
cache, have timeouts and bounded retries for transient errors. A source failure
stops the build; it never produces a page containing null or partial content.
The snapshot and parser output are ignored by Git. Next.js emits HTML and JSON
for every page with `fallback: false` and no revalidation. Updates require a new
build; no full-edition object is sent as page props. Production fonts are
downloaded and validated during the build, then self-hosted at content-versioned
URLs. Development retains the font CDN. The post-build inventory includes every
reading document, data file, compiled asset and font for the opt-in full offline
download described in [PWA implementation](pwa.md).

Development previews and legacy ayah lookup still use live requests. Their raw
responses remain in process memory for 30 seconds; common metadata/opening text
lives for 60 seconds. Migrating the deprecated API to an authenticated source
or an appropriate static distribution source remains follow-up work.

## Verification

Pure tests cover source completion, conflicting records, omitted word/ending
records, page-spanning ayahs, headings, state validation, old-data preservation,
storage failures and page boundaries. Fixtures contain structural tokens only.

`pnpm test` compiles the pure parser. Then run:

```bash
node scripts/check-reader-source.mjs
node scripts/check-typography-fonts.mjs
```

The first command streams pages 1–604 through the source adapter, checking unique
word locations and IDs, every ayah ending, surah start pages and display topology.
It retains only nearby payloads in memory and writes no corpus. Transient network
failures have bounded retries. `--from=119 --to=130` checks a focused source range.
The font command checks eight representative page-font counterparts, including
the compound glyph encountered on page 5. These checks do not establish religious
correctness or substitute for visual comparison of the full edition.

Checks completed on 22 December 2026:

- `pnpm test`: all 46 tests pass. Type checking, lint and the production build pass.
- The full source check passes pages 1–604: 9,046 display rows/headings,
  83,665 unique word/ending records and all 6,236 ayah endings. All 114 surah
  start pages agree with the source metadata. This establishes structural
  consistency with the live source, not independent textual verification.
- Eight representative TTF page-font counterparts pass cmap coverage for
  814 word/ending records, plus surah-name input coverage. Literal source spaces
  are preserved as layout whitespace; they do not require an ink glyph in cmap.
- Browser checks cover adjacent pages, first/final boundaries, Back/Forward,
  resume, explicit pages, source-backed ayah links, accent-tolerant surah search,
  marking/removing pages, both appearances and fixed-line magnification.
  At 390 × 844 and 200%, reload restored vertical/horizontal coordinates exactly
  without document-level horizontal overflow. The An-Nisa heading correction
  and completed page 120 were also inspected.
- The original preview-isolation checks were superseded by the explicit homepage
  switch. Production route and homepage verification is recorded below.

## Homepage switch

The homepage is now a plain index with all 114 surahs in mushaf order and their
source-backed starting page numbers. Search, a validated page jump, Continue
reading and inline saved places replace the old directory's cards and metadata.
The latest user instruction supersedes the earlier automatic homepage resume.
The global navbar remains removed from the app experience.
`/page/N` and `/locate` are public routes in both runtime modes. The old
`/preview/reader` entry redirects home, and preview ayah lookup links still work.
Surah URLs `/1`–`/114` resolve to their first ayah; their old `#ayah-N` fragments
are read in the browser before source lookup. Invalid routes return 404; failed
ayah lookups return 503 with Retry, and page-load failures retain the current
page with Retry. The canonical metadata and
sitemap now use the 604 page URLs.

Earlier browser checks confirmed `/2#ayah-255` resolves to
`/page/42#ayah-2-255`. Type checking, lint, all 46 tests and the production build
passed after the initial switch.
The built app also passes local HTTP checks for `/`, pages 1 and 604, the old
surah entry, both ayah-lookup routes, the preview-entry redirect, invalid page,
surah and ayah destinations, and development-proof isolation. Canonical page
metadata is indexable and the sitemap contains the homepage plus 604 page URLs.
The production browser check confirms page turning from 42 to 43 and the compact
menu, with no links to development proofs in its About section.

The subsequent index/responsive-controls checks confirm 114 surah links on `/`,
accent-tolerant search, inline rejection of page 605, a successful jump to page 3,
and Continue reading returning to page 3. At 1280 × 900, Options is an inline
panel with zero dialogs; at 390 × 844 it is a modal, with Escape returning focus
to Options. The index itself has no dialogs and never redirects automatically.
Production checks pass for the index's server-rendered 114 links, canonical root,
public page routes and existing lookup links. Desktop dark appearance, inline
saved places and mobile-to-desktop transitions were checked in the built app.
Type checking, lint, all 46 tests and the production build pass after this change.

The latest simplification puts only appearance and page size in reader Options.
Browser checks confirm collapsed index search/page inputs, accent-tolerant
filtering, Escape clearing/restoring all 114 surahs, inline invalid-page feedback,
and a successful page jump in the production build. Index saved-place actions
mark the last reading page or an entered page, persist after reload, and remove
pages without modifying progress. Temporary test marks were removed.
Desktop Options has no dialog and contains only Close, Paper, Dark and page size;
the mobile modal has the same controls. The compact list begins at 155px in the
checked default viewport, with 12 full rows visible and no expanded inputs.
Type checking, lint, all 46 tests, build and production HTTP checks pass.

## Keyboard focus verification

Keyboard regression check: page turning no longer calls the Options dismissal
handler. Page-turn controls regain focus after their temporary loading-disabled
state, unless the user moved focus elsewhere. Arrow shortcuts also work while
Next/Previous is focused; appearance controls retain their own arrow behaviour.
In the built app, native keyboard checks passed body-focused Left/Left/Right
(pages 3 → 4 → 5 → 4), consecutive Enter activations on Next, consecutive Space
activations on Previous, and an arrow turn while Next remained focused. The
appearance slider changed 100% → 125% → 100% without changing the page. Explicit
Options dismissal still returns focus to its button. All 46 tests and the
production build pass. Development and production output directories are now
separate, preventing the running development server from replacing build assets.

## Touch navigation verification

Eight additional gesture tests pass (54 tests total). They cover RTL direction,
first/final boundaries, short gestures, long presses, vertical/diagonal motion,
multi-touch, browser edges, zoom/panning, selection, and changes to the page,
scroll position or viewport during a gesture. Type checking, lint and the
production build pass. The touch handlers reuse the existing page-turn path,
including loading, progress and focus handling.
Production browser checks confirm consecutive keyboard turns still work and
200% page size retains horizontal overflow inside the page, with no document
overflow. The test page was returned to 100% and its original reading place.

The available browser controls do not provide native touch injection. Actual
phone swipe, native scrolling and pinch-zoom checks remain pending; mouse drags
are intentionally not interpreted as touch swipes.

## Running surah title verification

All 62 tests, type checking, lint and the production build pass. Source tests
cover ordinary pages, shared pages and trailing headings. Production browser
checks confirm one current title on opening page 151, continuation pages 152
and 3, the transition from Ali Imran on page 76 to An-Nisa on page 77, and the
three-surah final page. Mobile (390 × 844) and desktop (1280 × 900) checks show
no document overflow; the continuation title stays separate from the first row.

## Static build and page-turn verification

The complete build validates 83,665 unique word/ending records, all 6,236 ayah
endings and 114 surah starts, then emits all 604 reading routes and a static
index. Every emitted page JSON was compared with its validated snapshot; every
page has HTML and JSON, no runtime revalidation, and `fallback: false`.
A forced source-fetch failure aborts snapshot generation, removes its partial
staging directory, and leaves the previous complete snapshot intact.

All 65 tests, type checking, lint and the production build pass. The added font
test verifies concurrent preload requests, shared in-flight downloads, reuse,
and retry after failure. Drag tests cover direction, bounded travel, resistance
at the edition boundaries, and cancellation when native interactions take over.

Production browser checks cover pages 300 → 301 → 302 → 301 using a click,
consecutive Enter and the RTL arrow shortcut, with focus retained on Next.
A temporary local request logger confirms adjacent JSON was fetched ahead of
the turn and reused without another JSON-body download. Next.js still makes
its own non-blocking HEAD freshness checks. HTTP checks confirm cached static
responses for representative/boundary pages, the complete page 120, the index,
and 404s for invalid page URLs. At 390 × 844, 200% page size keeps native
horizontal overflow inside the paper, while 100% has no document overflow.
Browser zoom also switches touch handling back to native panning. The browser
was returned to 100% and its original reading place.

Native touch injection is unavailable in the current browser tools. The swipe
math and feedback state are tested; physical-phone animation, scrolling and
pinch-zoom feel still need a device check. Full offline reading was subsequently
added through the explicit index download; see [PWA implementation](pwa.md).

## Remaining release work

Independent full-edition typography/alignment review, all-page font coverage,
physical-device and assistive-technology checks, forced network/font failure
testing, and content source/update hardening remain open. The homepage switch
does not claim that those reviews are complete. No hosted deployment has been
performed by this change.
