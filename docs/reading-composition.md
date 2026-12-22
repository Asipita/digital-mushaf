# Reading composition preview

The first step of the [redesign plan](redesign-plan.md) is available at
`/preview/reading` while running `pnpm dev`. Production returns 404 for this
route. This early prototype is superseded by the continuous reader now served
from `/`; see [reader implementation](reader-implementation.md). Saved data from
the old reader is preserved.

## What is implemented

- One warm paper surface with a narrow Menu row above and page turns below.
- A single page at phone and desktop widths, with a 680px desktop maximum.
- Continuous reflowing Arabic paragraphs with quiet, non-interactive ayah numbers.
- Three sample pages, with working next/previous buttons and RTL arrow keys.
- A native modal menu with sample-page navigation, Escape dismissal, focus
  containment, focus return and a link back to the existing reader.
- Navigation in document flow, minimum 44px control heights, visible keyboard
  focus, browser zoom and no controls over the reading text.

## Source and limits

The preview uses the existing API configuration and chapter/verse endpoints.
It selects sample pages 1–3 from Al-Fatihah and Al-Baqarah, keeping only the
sample text and display metadata in browser props. Text strings are unchanged.
The opening Basmallah supplied for Al-Baqarah uses the existing source's first
ayah of Al-Fatihah without its separate UI number.

The current API page numbers identify the samples; this is not a verified page
renderer. Browser wrapping, browser Arabic font fallback and simple generated
ayah numbers are temporary composition choices. The preview does not claim
physical-edition line breaks, ornaments, font fidelity or validated page content.

The first and final controls stop at the three-sample boundaries. The menu does
not yet implement the full index, saved places or appearance. Progress is not
read or written. Source evaluation, canonical pages, persistence, migration and
the full menu belong to later steps of the plan.

## Verification

Checked in the local browser on 22 December 2026:

- At 390 × 844, the opening page surface is 366 × 736 (87% of viewport height),
  beginning 52px from the top. Navigation follows it without overlap.
- At 320 × 568, the denser third sample has no horizontal overflow. The page
  grows vertically and navigation begins exactly at its bottom.
- At 1440 × 1000, the single page is centred at 680px wide with quiet margins.
- Next/previous buttons cross the sample surah boundary and stop at the sample
  boundaries. ArrowRight returns from the dense sample to the preceding sample.
- The menu opens modally, keeps keyboard focus inside, closes with Escape,
  returns focus to Menu, and selects sample pages successfully.
- TypeScript, ESLint and the production build pass. The production prerender
  manifest records `/preview/reading` as a 404 destination.

These checks cover the composition in the local in-app browser. Physical-device,
screen-reader, browser-zoom and cross-browser checks remain outstanding, as do
independent physical-edition validation. The next step now has a separate
[typography proof](typography-proof.md) at `/preview/typography`; this composition
study remains available for comparison.
