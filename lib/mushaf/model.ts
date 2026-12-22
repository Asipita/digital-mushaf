/**
 * Internal contract for the 1421H Madani Hafs edition. This is not a raw API
 * response. A source adapter must retain the original files and join glyph and
 * Unicode words by verified location before producing these records.
 */
export const MUSHAF_EDITION = 'madani-hafs-qpc-v2-1421h' as const
export const PAGE_COUNT = 604
export const SURAH_COUNT = 114
export const AYAH_COUNT = 6236

export type AyahReference = `${number}:${number}`
export type WordLocation = `${number}:${number}:${number}`

export interface MushafWord {
  /** The source's global word ID, including ayah-end markers. */
  id: number
  location: WordLocation
  ayah: AyahReference
  position: number
  kind: 'word' | 'end'
  /** Unmodified source Unicode, for accessibility, search and copying. */
  unicode: string
  /** Unmodified QPC V2 encoding. Never expose this as accessible text. */
  glyph: string
  fontPage: number
}

interface LinePosition {
  number: number
}

export interface AyahLine extends LinePosition {
  kind: 'ayah'
  alignment: 'centered' | 'justified'
  words: MushafWord[]
}

export interface SurahLine extends LinePosition {
  kind: 'surah'
  surah: number
}

export interface BismillahLine extends LinePosition {
  kind: 'bismillah'
  surah: number
}

export type MushafLine = AyahLine | SurahLine | BismillahLine

/** A source-backed boundary, anchored to a word rather than an inferred line. */
export interface MushafBoundary {
  kind: 'juz' | 'hizb' | 'rub' | 'sajdah'
  number: number
  location: WordLocation
}

export interface MushafPage {
  edition: typeof MUSHAF_EDITION
  number: number
  lines: MushafLine[]
  boundaries: MushafBoundary[]
}

/** Normalized layout rows, retaining the source's explicit word ranges. */
export type SourceLayoutLine =
  | {
      number: number
      kind: 'ayah'
      alignment: AyahLine['alignment']
      firstWordId: number
      lastWordId: number
    }
  | SurahLine
  | BismillahLine

export interface SourcePage {
  number: number
  lines: SourceLayoutLine[]
  boundaries: MushafBoundary[]
}

export interface SourceSurah {
  number: number
  ayahCount: number
  bismillahPre: boolean
}

/**
 * Source inventory stays on the build side. Never send this full collection as
 * page props. Files, licences, revisions and checksums belong in the importer
 * manifest; this contract does not assert that a source has been verified.
 */
export interface MushafReference {
  edition: typeof MUSHAF_EDITION
  pages: SourcePage[]
  words: MushafWord[]
  surahs: SourceSurah[]
}
