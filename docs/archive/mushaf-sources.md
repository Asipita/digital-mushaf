# Matched Mushaf source checklist

> **Abandoned on 22 December 2026. Historical record only.**
> This checklist belongs to the abandoned redesign. Its downloads and source
> choices are not prerequisites for [the new redesign plan](../redesign-plan.md).
> Treat catalogue and licensing observations below as historical, not current advice.

Prepared 22 December 2026. Sources below were inspected as catalogue records and
documentation; the downloadable datasets and fonts have **not** been acquired.
The reader must remain on the existing implementation until this list is resolved.

## Acquisition

Create/sign in to a free [QUL account](https://qul.tarteel.ai/users/sign_in) and
download through QUL's normal resource controls. Do not share passwords or tokens
in the repository. Place original archives and the licence notices accompanying
them in `data/mushaf/source/`, an ignored local directory. Preserve archives
unchanged, including their names and any notices.

| Required item | Resource and download choice | Catalogue details observed |
| --- | --- | --- |
| Explicit page/line layout | [KFGQPC V2 layout, 1421H print](https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print), SQLite download 18 | `qpc-v2-15-lines.db.zip`; MD5 `462dcac6f1b4413010cff9eeb837f641`; listed CC BY 4.0. |
| Matching glyph words | [QPC V2 Glyph — Word by Word](https://qul.tarteel.ai/resources/quran-script/qpc-v2-glyph-word-by-word), JSON download 589 | `qpc-v2.json.zip`; MD5 `13ad0a2659b7388d4c8bf31b06ba98ca`; listed KFGQPC Mushaf terms. |
| Matching page fonts | [QPC V2 Font](https://qul.tarteel.ai/resources/font/qpc-v2-font), WOFF2 download 618 | `QPC V2 Font.woff2.bz2`, approximately 98 MB; MD5 `97dc9e791b7a3d90278b9c7f90e5a23e`; listed KFGQPC Mushaf terms. |
| Unicode words | [KFGQPC Hafs script — Word by word](https://qul.tarteel.ai/resources/quran-script/kfgqpc-hafs-script-word-by-word), JSON download 816 | Listed as paired with QPC V2; catalogue MD5 `e9e35d01340bd554a943a3fac11253fa`; separate KFGQPC font licence. Join by exact word location and verify every marker. |
| Surah inventory and names | [Surah names metadata](https://qul.tarteel.ai/resources/quran-metadata/surah-names), JSON download 117 | Counts, names and Bismillah metadata. Live catalogue recheck lists CC BY 4.0; retain the actual notice with the source files. |
| Division and sajdah boundaries | [QUL Quran metadata](https://qul.tarteel.ai/resources/quran-metadata): Ayah, Juz, Hizb, Rub and Sajda resources | Acquire these together and inspect individual schemas, revisions and licences. Never infer a missing boundary from visual spacing. |
| Heading calligraphy | [Surah name font v2](https://qul.tarteel.ai/resources/font/455) and its ligature map | Candidate only: confirm 1421H compatibility and its resource licence before use. Do not substitute the V1 or V4 heading artwork based on a similar name. |
| Accessible Unicode typography | [QUL fonts catalogue](https://qul.tarteel.ai/resources/font), QPC Hafs font | Inspect the actual font version, included licence and Unicode coverage. This does not replace the QPC V2 page fonts. |
| Visual reference | Physical or authorized page scans of the same 1421H Hafs edition | Include opening pages, split Surah headings, At-Tawbah, mixed Surahs, Juz, sajdah and final page. Record edition identifiers and image-use rights. |

### Exact download set

The public catalogue was rechecked on 22 December 2026. Download these original
archives while signed in; keep filenames unchanged. The ten Phase 1 files cover
layout, both word representations, page fonts and the required metadata.

| Purpose | Download | Expected filename |
| --- | --- | --- |
| Layout | [SQLite, file 18](https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print/download/18) | `qpc-v2-15-lines.db.zip` |
| Glyph words | [JSON, file 589](https://qul.tarteel.ai/resources/quran-script/qpc-v2-glyph-word-by-word/download/589) | `qpc-v2.json.zip` |
| Unicode words | [JSON, file 816](https://qul.tarteel.ai/resources/quran-script/kfgqpc-hafs-script-word-by-word/download/816) | `qpc-hafs-word-by-word.json.zip` |
| All page fonts | [WOFF2, file 618](https://qul.tarteel.ai/resources/font/qpc-v2-font/download/618) | `QPC V2 Font.woff2.bz2` |
| Surah metadata | [JSON, file 117](https://qul.tarteel.ai/resources/quran-metadata/surah-names/download/117) | `quran-metadata-surah-name.json.zip` |
| Ayah metadata | [JSON, file 115](https://qul.tarteel.ai/resources/quran-metadata/ayah/download/115) | `quran-metadata-ayah.json.zip` |
| Juz metadata | [JSON, file 113](https://qul.tarteel.ai/resources/quran-metadata/juz/download/113) | `quran-metadata-juz.json.zip` |
| Hizb metadata | [JSON, file 111](https://qul.tarteel.ai/resources/quran-metadata/hizb/download/111) | `quran-metadata-hizb.json.zip` |
| Rub metadata | [JSON, file 103](https://qul.tarteel.ai/resources/quran-metadata/rub/download/103) | `quran-metadata-rub.json.zip` |
| Sajda metadata | [JSON, file 105](https://qul.tarteel.ai/resources/quran-metadata/sajda/download/105) | `quran-metadata-sajda.json.zip` |

These three small companion files can be acquired at the same time for the
renderer phase. Actual font coverage and heading-edition compatibility still
need inspection after download.

| Purpose | Download | Expected filename |
| --- | --- | --- |
| V2 Surah headings | [WOFF2, file 1104](https://qul.tarteel.ai/resources/font/surah-name-font-v2/download/1104) | `surah-name-v2.woff2.zip` |
| Heading ligature map | [JSON, file 1149](https://qul.tarteel.ai/resources/font/surah-name-font-v2/download/1149) | `ligatures.json.zip` |
| Unicode font | [WOFF2, file 606](https://qul.tarteel.ai/resources/font/qpc-hafs-font/download/606) | `UthmanicHafs_V22.woff2.zip` |

The live catalogue now identifies Surah and Sajda metadata as CC BY 4.0, resolving
the earlier catalogue uncertainty noted during the initial audit. Retain the
downloaded notices and verify them against the actual files before distribution.

Published MD5 values above identify the catalogue files observed during the audit;
they are not evidence of religious correctness. Recheck the resource record when
downloading. Record an additional local SHA-256 and retrieval date in the eventual
manifest. A changed upstream file requires review, not silent checksum replacement.

QUL's live catalogue layout uses one line record with its type, word range,
alignment and optional Surah reference. The downloaded SQLite schema is the
implementation authority. Do not code an importer against documentation examples
without inspecting that schema and the actual first/final records.

## Licensing and attribution review

- Retain the layout's [CC BY 4.0 notice](https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print?tab=licence), resource link, QUL attribution and a description of the format conversion.
- Retain the separate [QPC V2 font](https://qul.tarteel.ai/resources/font/qpc-v2-font?tab=licence) and [glyph-data](https://qul.tarteel.ai/resources/quran-script/qpc-v2-glyph-word-by-word?tab=licence) notices. QUL describes website/software use under KFGQPC Mushaf terms; its cited primary rights statement is archived and could not be independently opened in this audit. Preserve the actual notices before distribution.
- Review the Unicode resource and metadata rights individually. QUL's general FAQ does not grant a blanket licence for every resource.
- Do not modify the font files or assume font subsetting is authorized. Ship only the unchanged files needed for application reading.
- Put accessible credits in reader settings and retain detailed notices in the repository or distributed application as the licences require. Credit QUL/Tarteel for compiled resources and King Fahd Glorious Quran Printing Complex for the edition/calligraphy/fonts; do not imply endorsement.
- Do not bundle the existing API's responses as an alternative to resolving these sources. [Quran Foundation's developer terms](https://api-docs.quran.foundation/legal/developer-terms/) have separate storage, Content Sync and bundling requirements.

## Import acceptance checklist

- [ ] All files acquired through an authorized source, with actual licence notices and unresolved metadata/heading rights addressed.
- [ ] Edition, narration, resource revisions, download URLs, checksums and attribution recorded in a source manifest.
- [ ] All 604 page fonts present; each file loads and contains the exact glyph code points used on its page, including endings and annotation marks.
- [ ] Raw SQLite/JSON schemas checked; unexpected or absent fields cause failure.
- [ ] Layout contains pages 1–604 in order, with source-confirmed exceptional first two pages and every heading/Bismillah line retained.
- [ ] Glyph and Unicode locations form a complete one-to-one join; no normalization, hand-corrected text or invented word/marker allowed.
- [ ] 114 Surahs and 6,236 ayahs present in order; every ayah ending present once; every source word placed once and only once.
- [ ] Every Juz/Hizb/Rub/sajdah anchor resolved, with counts and exceptions documented from source metadata.
- [ ] Heading/Bismillah source positions checked across page breaks; no extra Bismillah before At-Tawbah or duplicated Al-Fatihah Bismillah.
- [ ] Atomic generation and `assertValidMushaf` integrated before Next.js production build; failed generation cannot publish partial output.
- [ ] Representative rendered pages compared with the same physical edition; discrepancies recorded explicitly.
- [ ] Source update process documented: retrieve new revisions, regenerate, revalidate and review visual differences before release.

Once acquisition is complete, the first implementation step is the adapter and a
full validation report. It is not a styled mock Mushaf page. Source-backed text,
glyph and line checks must pass before the new routes replace the current reader.
