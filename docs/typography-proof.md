# Mushaf typography proof

22 December 2026. Development-only: `/preview/typography`. This seven-page proof
informed the continuous reader now served from `/`; see the
[reader implementation](reader-implementation.md). The proof itself does not
validate the full edition.

## Source decision

Use QCF V2, Madani Hafs / 1421H, for this proof. This is a new decision based on
available matching sources, not an inherited requirement from the abandoned plan.

- The existing Quran API supplies literal `code_v2` glyphs, `v2_page`, `line_v2`
  and `text_qpc_hafs`. The proof requests `mushaf=1` explicitly and fetches by
  physical page, including every surah present on that page.
- Quran Foundation documents matching page fonts and a surah-name font. They
  are loaded at runtime from the documented CDN, not copied into the repository.
- QUL's public V2 page previews provide a second comparison for line membership,
  centered rows and heading placement. The proof contains only the small,
  manually compared row specifications; no downloaded full-edition layout.

References inspected for this decision:

- [Quran Foundation font rendering guide](https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/)
- [Quran Foundation page layout guide](https://api-docs.quran.foundation/docs/tutorials/fonts/page-layout/)
- [QUL V2 1421H layout resource and licence](https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print)
- [QUL V2 page comparison](https://qul.tarteel.ai/mushaf_layouts/1)
- [Quran Foundation developer terms](https://api-docs.quran.foundation/legal/developer-terms/)

QUL identifies the layout resource as CC BY 4.0. The reviewed row specifications
are attributed to QUL/Tarteel in code and the menu. Text and fonts are credited
to Quran Foundation and calligraphy to King Fahd Glorious Quran Printing Complex.
Quran Foundation permits application display subject to its terms. This proof
uses fresh server requests with `no-store`, without checked-in API responses,
font copies or a build-time content bundle. Local bundling needs the documented
account/attribution conditions; a full retained dataset would need a separate
source or compliant Content Sync integration. The old unauthenticated endpoint
is deprecated; an authenticated integration or a suitable distribution source
remains follow-up work after the explicitly requested homepage switch.

## The proof set

| Page | Purpose | Reviewed layout |
| --- | --- | --- |
| 1 | Al-Fatihah | Eight rows, title on row 1, seven centered text rows; no extra Basmallah. |
| 2 | Al-Baqarah opening | Eight rows, title and Basmallah on rows 1–2; centered text. |
| 3 | Dense page | Fifteen text rows crossing ayah boundaries, justified with word spacing. |
| 76 | Heading correction | Digital source reserves row 15 for An-Nisa's title; the displayed page keeps only its 14 unchanged text rows, following the scan. |
| 77 | Heading correction | An-Nisa's title is displayed above the body grid. Basmallah remains source row 1 and text starts at row 2. |
| 187 | At-Tawbah | Title on row 1, text from row 2, no Basmallah. |
| 604 | Final mixed page | Al-Ikhlas, Al-Falaq and An-Nas together; all six title/Basmallah slots retained. Text rows 4, 9, 14 and 15 are centered. |

These rows and source word-record counts were checked against the live QUL page
previews. Each live API response must match the reviewed shape before rendering.
Missing Unicode, invalid glyph encodings, missing words, unexpected line order,
duplicate records and truncated responses fail closed. These checks detect
structural changes; they do not independently establish that every source word
is religiously correct.

## Rendering and access

The page uses fixed line slots and original V2 glyphs, including ayah endings.
Each word remains intact; one measured font size applies to the entire page.
Justification changes inter-word space only. Lines never wrap and letters are
not stretched or spaced. Heading ligatures use the documented surah-name font.
Basmallah rows use the source 1:1 word glyphs with the page-1 font, excluding its
separate ending record.

A fixed design canvas is scaled as a whole to the available width. Page size
in the menu magnifies that canvas without changing line membership. Enlarged
content can scroll horizontally; navigation remains below the page. The page
surface retains the composition's quiet paper/canvas hierarchy.

The glyph layer is hidden until required fonts load. A failed load shows Retry,
never fallback presentation-form characters. There is one Unicode representation
for assistive technology, with Arabic language and direction. Copying a selection
from the visual page substitutes the selected words' original Unicode. A partial
word selection copies its complete source word; it never exports font codes.

## Verification

Automated source guards use synthetic tokens, not Quran fixtures. The live font
check (`node scripts/check-typography-fonts.mjs`) checks source code points against
the documented TTF counterparts' Unicode cmap tables. It retains responses and
font bytes only in memory. Browser WOFF2 loading, shaping, overflow, selection
and comparison are separate checks.

Completed local checks:

- All seven pages rendered with their reviewed source word rows and no line
  overflow. Page 76 now displays 14 word rows and page 77 has an additional title
  above its body grid, as described below.
- All 684 sampled word/ending records have cmap coverage in their matching
  official TTF page-font counterparts. The surah-name font covers the ligature
  input digits. Actual WOFF2 rendering was inspected in the browser.
- The 390 × 844 phone view retains a 366 × 736 paper surface. The 320px view
  has no document overflow. At 1440 × 1000 the page is about 609 × 853.
- Increasing page size to 200% keeps all 15 source rows and confines horizontal
  scrolling to the page; controls remain outside it.
- Copying the first displayed line returns its QPC Hafs Unicode text and ending
  number, not presentation-form glyph codes. The previous clipboard was restored.
- The menu closes with Escape and returns focus to Menu.
- QUL's page images were opened directly for all seven samples. The text-line
  arrangements were compared visually. Full independent print-edition review
  remains a release requirement.

- All 29 structural tests pass, including 12 new proof tests. TypeScript and
  ESLint pass, and the production build succeeds.
- Actual HTTP checks against the production server return 404 for both preview
  routes. The development server is restored for review.
- Forced font/network failures, physical devices, assistive technology and
  cross-browser behaviour have not been tested in this step. Retry and fail-closed
  handling are implemented; they are not claimed as browser-tested failure cases.

## Reference correction: An-Nisa heading

The API and QUL's digital V2 layout place the title on page 76, row 15, and its
Basmallah on page 77, row 1. The linked scans instead show no title on page 76
and a decorative An-Nisa title above the Basmallah on page 77:

- [QUL digital page 76](https://qul.tarteel.ai/mushaf_layouts/1?page_number=76)
- [QUL reference scan 76](https://static-cdn.tarteel.ai/qul/images/page/v2/jpg/76.jpg)
- [QUL digital page 77](https://qul.tarteel.ai/mushaf_layouts/1?page_number=77)
- [QUL reference scan 77](https://static-cdn.tarteel.ai/qul/images/page/v2/jpg/77.jpg)

The implementation now applies an explicit, tested presentation correction:
remove the digital title slot at the end of page 76 and display that title
above page 77's body grid. Every Quran word keeps its original source line,
glyph and Unicode string. The 14 text rows on page 76 occupy the page body;
page 77 retains its original 15 body rows. This is a documented adjustment to
the digital layout, not a claim that its upstream data has changed. The corrected
preview was compared visually with the linked scans. Full-edition alignment
and independent print-revision verification are still required for release.

## Remaining limits

- Source agreement is not a substitute for independent physical-edition review.
  The embedded QUL scan did not load, but its direct image links did. No
  pixel-exact scan comparison or scholarly content verification is claimed.
- The simple surah heading presentation is intentional; ornamental frames and
  marginal artwork are not reproduced.
- This proof route covers only seven reviewed pages. A separate
  [continuous reader](reader-implementation.md) now provides the page routes,
  persistence, old bookmark resolution and a small menu as the main app experience.
- Production source acquisition, storage/update policy and authenticated API
  integration remain open. Neither the abandoned importer nor its constants
  govern this proof.
- Physical-device, screen-reader and broader browser coverage remain open.
