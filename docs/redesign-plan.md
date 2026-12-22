# Digital Mushaf redesign

Created 22 December 2026. Status: step 1 has a development-only composition
prototype at `/preview/reading`. Step 2 has a seven-page source-backed
[typography proof](typography-proof.md), with an explicit display correction for
the An-Nisa heading based on the reference scans. Steps 3–4 have a working
reader at `/page/1` through `/page/604` and a simple index at `/`. The latest
user direction makes the index the homepage, with explicit Continue reading,
inline desktop options and an optional mobile modal. Both runtime modes use
these routes, and old
surah/ayah links resolve into it. Full visual verification remains open. See the
[reader implementation notes](reader-implementation.md) and
[composition notes](reading-composition.md) for its scope and verification.
This replaces the previous redesign in full. Documents in `docs/archive/` are
historical records, not a backlog or additional requirements.

## The goal

Opening the app shows a simple index and your reading place. Once a page is
chosen, it should feel like opening a mushaf: the Arabic page takes your
attention, and continuing means turning a page.

Design around five actions: open, read, turn, find a place, return. Success is
doing these without learning the app or configuring a reading experience.
Familiar page composition matters as much as having few buttons.

## The default screen

The homepage is the index: a compact list of surahs in mushaf order and their
starting pages, with a quiet Continue reading link. Search, go to page and saved
places begin as labelled icons, expanding inline only when selected. Keep the
surah list near the top of the screen. Closing search clears its filter.
Opening the index must never automatically redirect into reading.

Reading shows one Arabic page on phone and desktop. Index and Options sit above it. A quiet
navigation row below it. Nothing floats over the text.

```text
  ← Index                 Options

  ┌────────────────────────────┐
  │                            │
  │     The Arabic page        │
  │                            │
  │  Headings and marks belong │
  │  to the page itself        │
  │                            │
  └────────────────────────────┘

      ← Next     12     Previous →
```

This shows hierarchy, not final proportions or Quran content. Surah headings
appear where the chosen edition places them. There is no duplicate title card,
translation of the title, revelation metadata, ayah counter or page-selector card
above the text. Show the page number once: below the page, or in its artwork
if the selected representation already includes it.

Use warm paper, dark ink, a neutral canvas and little accent colour. Keep a
single page surface without nested cards, gradients, shadows or imitation
leather. Preserve source ornamentation where appropriate; do not add decoration
to compensate for an unfamiliar reading layout.

## Reading behaviour

| Action | Behaviour |
| --- | --- |
| First visit | Show the index with a Begin reading link to page 1. |
| Return visit | Show the index with Continue reading; opening it restores the last successfully viewed page, magnification and, when needed, its scroll position. |
| Turn a page | Move to the adjacent physical page, including across surah boundaries. Shared pages contain all their surahs. |
| Open a direct link | Show that page or the page containing that ayah. Explicit links take precedence over remembered progress. |
| Keep a place | Save progress automatically. Explicit saved places remain separate and are never overwritten by progress. |

The first and final pages have clear navigation boundaries without wrapping.
Prefetching or opening a panel must not change the saved reading place. Browser
Back and Forward work normally. ArrowLeft advances and ArrowRight returns;
reading shortcuts do not interfere with typing in the menu.

Touchscreens also support optional horizontal swipes on the fitted reading page:
right advances and left returns, following RTL pagination. Preserve native
vertical scrolling, selection and pinch zoom. At increased page/browser zoom,
swipes pan rather than turn pages. Multi-touch and browser-edge gestures must
never trigger a page turn.

Controls stay outside the page in predictable positions. There is no timed
auto-hide behaviour, required swipe gesture, paper-curl animation or separate
focus mode. The normal view is already the quiet view.

## Reader options and index controls

Reader Options opens appearance controls directly: paper or dark appearance and
page magnification. It uses an inline panel beside the page on desktop and may
use a compact modal below 768px. Keep a clear Close action; no nested menu.
There is no font picker, line-height control or reading-layout selector.

Navigation and saved places belong on the index. Its saved-places icon opens
mark/unmark actions for the last reading page, a page-number marking field and
saved-page links with removal actions. Existing ayah bookmarks remain accessible
there through their corresponding pages. Edition information, source credits
and required notices appear in the index footer's inline About section.

No revelation filters, alternate sorting, result counters or metadata cards.
Normal selection and accurate Unicode copying are sufficient initially; custom
ayah action sheets and sharing controls are outside the first release.

## What makes the page feel physical

Use one coherent, verifiable edition. Preserve its text, headings, ayah endings,
page boundaries and line arrangement. Never construct a physical page by grouping
only one surah's verses. Do not invent Arabic, marks or line positions to fill
a layout.

Use typography suited to the actual Quran text and marks. A decorative heading
font is not the reading font. Provide accurate Unicode for assistive technology
and copying; encoded visual glyphs must never become the readable or copied text.

Edition, page count, source provider and rendering technology are open decisions.
The previous plan's edition and download set are not prerequisites. First prove
a few real pages, including distribution rights and accessibility, before
committing to a full data pipeline. Exact reproduction of ornamental artwork
is not a first-release goal.

## Phone, desktop and accessibility

- Start with one page at every width. On desktop, use a comfortable maximum
  width and quiet surrounding space. Defer spreads and mode switching.
- Aim to give the reading surface at least 80% of the available app viewport
  height on a typical phone in the default view. Treat this as a hierarchy target;
  never shrink text below a comfortable size to satisfy it.
- Preserve the page arrangement when magnifying. Allow browser zoom and the
  scrolling needed to reach enlarged content. Never crop text to fit a screen.
- Keep navigation in document flow outside the page. Enlarged pages may require
  scrolling to the bottom controls; keyboard navigation remains available.
- Provide labelled touch targets, visible keyboard focus, sufficient contrast,
  Arabic language/direction metadata and reduced-motion support.
- Keep desktop options in document flow without an overlay or focus trap.
  The mobile modal has a label, contained focus, Escape dismissal and focus
  return. Check assistive technology, narrow screens and browser zoom.

## Deliberately outside the first release

Audio, translation, tafsir, Quran text search, study metadata, accounts, cloud
sync, streaks, notifications, sharing menus, multiple editions and an offline
download manager. Evaluate Juz navigation and desktop spreads only
after the basic reader succeeds.

Every addition must improve an essential reading action and explain why the
existing menu or normal text selection cannot serve it. An existing feature
does not automatically deserve a visible control in the redesign.

## Delivery plan

| Step | Work | Completion condition |
| --- | --- | --- |
| 1. Reading composition | Build phone and desktop layout prototypes with only the page, Menu and turn controls. Use empty wireframe regions or appropriate existing unmodified text; never fabricated Arabic. | The page dominates without a focus toggle. Duplicate cards and floating controls are gone. Text space and legibility can be assessed. The prototype is not published as a physical-edition reader. |
| 2. Real page proof | Evaluate a coherent source and renderer on opening pages, a dense page, a mixed-surah page, a surah transition and the final page. Compare against the same edition. | Text, marks, headings and lines agree; phone zoom, Unicode access and asset loading work. Actual files and distribution rights are checked. Record the chosen approach and limitations in a short decision note. |
| 3. Continuous reader | Prepare and validate the complete edition. Add stable `/page/[number]` routes, adjacent-page turning, history and root-only restoration. Resolve old surah and ayah URLs to their correct pages. | The full mushaf is navigable without manually switching surahs. Shared pages are complete. Direct links, reloads and return visits reach the correct place. |
| 4. Small menu | Add Go to, saved places, appearance and credits. Migrate valid existing progress and bookmarks, guarding storage reads, parsed values and writes. Preserve unresolved old records and identify them in Saved places. | Finding a place takes one menu visit. Magnification preserves arrangement. Progress and saved places remain independent. Storage failure leaves a usable reader. |
| 5. Verify and replace | Check the journeys below on phone and desktop, with keyboard and touch. Validate the full edition and representative rendered pages. Switch the homepage, remove the old directory/navbar/controls, and update canonical URLs and sitemap. | Reading, content, compatibility, accessibility and loading checks pass. Old URLs and saved data survive the switch. Record completed checks and limitations. |

The user explicitly requested the homepage switch before all remaining release
checks are complete. The new reader is now the main experience; the outstanding
visual, accessibility and source-hardening checks remain tracked work.

Implementation note: the reader uses live source requests rather than an
acquired static edition. The homepage switch does not establish full-edition
visual fidelity or complete the content-source hardening work.

## Release checks

- New and returning visitors see the index. Continue reading reaches the saved
  place without a distracting first-page flash or automatic homepage redirect.
- Turning from the first page continues into the next surah. Shared pages retain
  all source content. First/final boundaries, Back, Forward and reload work.
- Explicit page and legacy ayah links override progress and resolve correctly.
- The page has priority on phone and desktop. At narrow widths and increased
  magnification, every word is reachable and no control covers the text.
- Finding, saving and returning to a place work. Migrated ayah bookmarks remain
  available, and automatic progress does not overwrite them.
- The menu works with keyboard and assistive technology. Unicode, focus, contrast,
  browser zoom and both appearances have been reviewed.
- Malformed or unavailable storage does not strand the reader. Failed page loads
  retain the current page and saved location, with Retry outside the text.
  Missing fonts never expose raw glyph codes or a misleading substitute page.
- The complete edition is validated, source provenance and required notices are
  recorded, and representative pages are compared with the same physical edition.

## Technical scope and existing work

Keep the framework and tooling unless a demonstrated reading requirement needs
a change. Choose the smallest architecture that serves complete, accurate pages
reliably and respects the selected source. Load only needed page resources;
prefetch adjacent pages modestly after the current page is ready.

The existing `lib/mushaf/` model, validator and structural tests belong to the
abandoned plan. Leave them intact for now. Their edition-specific assumptions
are not decisions for this redesign; reuse them only if they fit the verified
source, otherwise replace or remove them during implementation. Passing those
tests does not validate Quran content. The composition prototype uses the existing
API text and does not depend on these modules.
