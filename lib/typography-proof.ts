/**
 * Small, reviewed proof set, not the full-edition importer.
 * Row types, alignment and counts were compared with QUL's V2 layout on
 * 22 December 2026: https://qul.tarteel.ai/mushaf_layouts/1
 * Layout attribution: QUL/Tarteel, CC BY 4.0. No Quran API text is bundled here.
 */
type Heading = { line: number; kind: 'surah' | 'basmallah'; chapter: number }

export const proofSamples = [
  { number: 1, label: 'Al-Fātiḥah', count: 8, centered: [2, 3, 4, 5, 6, 7, 8], words: [0, 5, 5, 7, 6, 6, 4, 3], headings: [{ line: 1, kind: 'surah', chapter: 1 }] },
  { number: 2, label: 'Al-Baqarah · opening', count: 8, centered: [3, 4, 5, 6, 7, 8], words: [0, 0, 8, 7, 8, 9, 6, 3], headings: [{ line: 1, kind: 'surah', chapter: 2 }, { line: 2, kind: 'basmallah', chapter: 2 }] },
  { number: 3, label: 'Al-Baqarah · dense page', count: 15, centered: [], words: [9, 10, 8, 10, 8, 9, 10, 11, 9, 9, 10, 10, 9, 8, 8], headings: [] },
  { number: 76, label: 'An-Nisā · heading', count: 15, centered: [], words: [10, 9, 8, 7, 10, 10, 9, 9, 12, 8, 9, 9, 7, 7, 0], headings: [{ line: 15, kind: 'surah', chapter: 4 }] },
  { number: 77, label: 'An-Nisā · opening', count: 15, centered: [], words: [0, 11, 10, 11, 10, 11, 12, 11, 11, 11, 10, 10, 10, 8, 9], headings: [{ line: 1, kind: 'basmallah', chapter: 4 }] },
  { number: 187, label: 'At-Tawbah', count: 15, centered: [], words: [0, 10, 9, 10, 10, 9, 9, 10, 9, 9, 6, 9, 10, 7, 10], headings: [{ line: 1, kind: 'surah', chapter: 9 }] },
  { number: 604, label: 'Final page · three surahs', count: 15, centered: [4, 9, 14, 15], words: [0, 0, 13, 6, 0, 0, 12, 10, 6, 0, 0, 9, 8, 5, 4], headings: [{ line: 1, kind: 'surah', chapter: 112 }, { line: 2, kind: 'basmallah', chapter: 112 }, { line: 5, kind: 'surah', chapter: 113 }, { line: 6, kind: 'basmallah', chapter: 113 }, { line: 10, kind: 'surah', chapter: 114 }, { line: 11, kind: 'basmallah', chapter: 114 }] },
] satisfies { number: number; label: string; count: number; centered: number[]; words: number[]; headings: Heading[] }[]

export type ProofWord = {
  id: number
  location: string
  glyph: string
  unicode: string
  kind: 'word' | 'end'
}

export type ProofLine =
  | { number: number; kind: 'ayah'; centered: boolean; words: ProofWord[] }
  | { number: number; kind: 'surah'; chapter: number; unicode: string }
  | { number: number; kind: 'basmallah'; glyphs: string[]; unicode: string[] }

export type ProofPage = {
  number: number
  label: string
  lines: ProofLine[]
  header?: { chapter: number; unicode: string }
  currentSurah?: { chapter: number; unicode: string }
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Invalid ${label}`)
  return value as Record<string, unknown>
}

function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value) || !value.length) throw new Error(`Missing ${label}`)
  return value
}

function integer(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) throw new Error(`Invalid ${label}`)
  return value
}

function text(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing ${label}`)
  return value
}

function glyph(value: unknown): string {
  const result = text(value, 'QCF V2 glyph')
  // Source strings are literal glyph codes, never markup or HTML entities.
  // Some source words contain multiple glyph runs separated by literal spaces.
  // Keep these spaces; they are part of the source encoding, not HTML markup.
  if (!/^[\uE000-\uF8FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?: +[\uE000-\uF8FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*$/.test(result)) throw new Error(`Unexpected QCF V2 encoding (${Array.from(result).map((character) => character.codePointAt(0)!.toString(16)).join(',')})`)
  return result
}

function verses(response: unknown, pageNumber?: number): Record<string, unknown>[] {
  const data = record(response, 'page response')
  const items = array(data.verses, 'verses').map((item) => record(item, 'verse'))
  const pagination = record(data.pagination, 'pagination')
  if (pagination.next_page !== null || pagination.current_page !== 1 || pagination.total_records !== items.length) {
    throw new Error(`Incomplete page response${pageNumber ? ` on page ${pageNumber}` : ''} (batch ${pagination.current_page}, next ${pagination.next_page}, expected ${pagination.total_records}, received ${items.length})`)
  }
  return items
}

export function buildProofPage(
  pageNumber: number,
  response: unknown,
  chapterResponse: unknown,
  openingResponse: unknown,
): ProofPage {
  const spec = proofSamples.find((sample) => sample.number === pageNumber)
  if (!spec) throw new Error('Page is outside the reviewed proof set')
  const chapters = array(record(chapterResponse, 'chapter response').chapters, 'chapters')
    .map((item) => record(item, 'chapter'))
  const opening = verses(openingResponse).find((verse) => verse.verse_key === '1:1')
  if (!opening) throw new Error('Missing source Basmallah')
  const basmallah = array(opening.words, 'Basmallah words').map((word) => record(word, 'Basmallah word'))
    .filter((word) => word.char_type_name === 'word')
  if (basmallah.length !== 4) throw new Error('Incomplete source Basmallah')
  if (basmallah.some((word) => word.v2_page !== 1 || word.line_v2 !== 2)) throw new Error('Source Basmallah font or line changed')

  const rows = readSourceRows(pageNumber, response, spec.count)

  const lines: ProofLine[] = Array.from({ length: spec.count }, (_, index) => {
    const number = index + 1
    const words = rows.get(number) ?? []
    if (words.length !== spec.words[index]) throw new Error(`Source word count changed on page ${pageNumber}, line ${number}`)
    const heading = (spec.headings as Heading[]).find((item) => item.line === number)
    if (heading) {
      if (words.length) throw new Error('Heading collides with Quran text')
      const chapter = chapters.find((item) => item.id === heading.chapter)
      if (!chapter) throw new Error('Missing source chapter metadata')
      if (heading.kind === 'surah') return { number, kind: 'surah', chapter: heading.chapter, unicode: text(chapter.name_arabic, 'surah name') }
      if (chapter.bismillah_pre !== true) throw new Error('Unexpected Basmallah for this surah')
      return { number, kind: 'basmallah', glyphs: basmallah.map((word) => glyph(word.code_v2)), unicode: basmallah.map((word) => text(word.text_qpc_hafs, 'Basmallah Unicode')) }
    }
    if (!words.length) throw new Error('Unaccounted empty source line')
    return { number, kind: 'ayah', centered: (spec.centered as number[]).includes(number), words }
  })

  // Explicit presentation correction against QUL's reference scans. The source
  // word rows are unchanged. The title belongs above page 77, not on page 76.
  // https://static-cdn.tarteel.ai/qul/images/page/v2/jpg/77.jpg
  if (pageNumber === 76) return { number: pageNumber, label: spec.label, lines: lines.slice(0, 14) }
  if (pageNumber === 77) {
    const chapter = chapters.find((item) => item.id === 4)
    if (!chapter) throw new Error('Missing source chapter metadata')
    return { number: pageNumber, label: spec.label, lines, header: { chapter: 4, unicode: text(chapter.name_arabic, 'surah name') } }
  }
  return { number: pageNumber, label: spec.label, lines }
}

export function readSourceRows(pageNumber: number, response: unknown, lineCount = 15): Map<number, ProofWord[]> {
  const pageVerses = verses(response, pageNumber)
  const rows = new Map<number, ProofWord[]>()
  const seenIds = new Set<number>()
  const seenVerses = new Set<string>()
  let previousLine = 0
  for (const verse of pageVerses) {
    const key = text(verse.verse_key, 'verse key')
    if (!/^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(key) || seenVerses.has(key)) throw new Error('Invalid or duplicate verse')
    seenVerses.add(key)
    const sourceWords = array(verse.words, 'words').map((word) => record(word, 'word'))
    if (sourceWords.filter((word) => word.char_type_name === 'end').length !== 1 || sourceWords[sourceWords.length - 1].char_type_name !== 'end') {
      throw new Error('Missing or misplaced source ayah ending')
    }
    let previousPosition = 0
    for (const word of sourceWords) {
      const position = integer(word.position, 'word position')
      if (position <= previousPosition) throw new Error('Source word order changed')
      previousPosition = position
      const fontPage = integer(word.v2_page, 'V2 font page')
      if (fontPage !== pageNumber) continue // Some source ayahs span physical pages.
      const line = integer(word.line_v2, 'V2 line')
      const id = integer(word.id, 'word id')
      if (line > lineCount || line < previousLine || seenIds.has(id)) throw new Error('Invalid line order or duplicate word')
      previousLine = line
      seenIds.add(id)
      const kind = word.char_type_name
      if (kind !== 'word' && kind !== 'end') throw new Error('Unknown word kind')
      const words = rows.get(line) ?? []
      let code: string
      try { code = glyph(word.code_v2) }
      catch (failure) { throw new Error(`Source glyph on page ${pageNumber}, ${key}:${position}: ${failure instanceof Error ? failure.message : 'invalid encoding'}`) }
      words.push({ id, location: `${key}:${position}`, kind, glyph: code, unicode: text(word.text_qpc_hafs, 'QPC Hafs Unicode') })
      rows.set(line, words)
    }
  }

  if (!rows.size) throw new Error('Source response contains no words for this page')
  return rows
}

export type ReaderChapter = { id: number; name: string; arabic: string; page: number; ayahs: number; bismillah: boolean }
export const readerPageCount = 604

export function parseReaderChapters(response: unknown): ReaderChapter[] {
  const chapters = array(record(response, 'chapter response').chapters, 'chapters').map((item, index) => {
    const chapter = record(item, 'chapter')
    const id = integer(chapter.id, 'chapter id')
    const firstPage = integer(array(chapter.pages, 'chapter pages')[0], 'chapter page')
    if (id !== index + 1 || firstPage > readerPageCount || typeof chapter.bismillah_pre !== 'boolean') throw new Error('Invalid source chapter index')
    return { id, name: text(chapter.name_complex, 'chapter name'), arabic: text(chapter.name_arabic, 'Arabic chapter name'), page: firstPage, ayahs: integer(chapter.verses_count, 'ayah count'), bismillah: chapter.bismillah_pre }
  })
  if (chapters.length !== 114) throw new Error('Incomplete source chapter index')
  return chapters
}

function withCurrentSurah(page: ProofPage, chapters: ReaderChapter[]): ProofPage {
  // Use the first Quran word, never a trailing heading for the following surah.
  const first = page.lines.find((line) => line.kind === 'ayah')
  const id = first?.kind === 'ayah' ? Number(first.words[0]?.location.split(':')[0]) : 0
  const chapter = chapters.find((item) => item.id === id)
  if (!chapter) throw new Error('Missing current surah metadata')
  return { ...page, currentSurah: { chapter: chapter.id, unicode: chapter.arabic } }
}

/** Live development reader. Reviewed pages retain their stricter shape checks.
 * Other pages use the documented QCF empty-row convention. Full independent
 * alignment validation is still a release gate; this does not assert it.
 */
export function buildReaderPage(pageNumber: number, response: unknown, chapterResponse: unknown, openingResponse: unknown, followingResponse?: unknown): ProofPage {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > readerPageCount) throw new Error('Invalid page number')
  const chapters = parseReaderChapters(chapterResponse)
  if (proofSamples.some((sample) => sample.number === pageNumber)) return withCurrentSurah(buildProofPage(pageNumber, response, chapterResponse, openingResponse), chapters)
  const rows = readSourceRows(pageNumber, response)
  const openingRows = readSourceRows(1, openingResponse, 8)
  const basmallah = (openingRows.get(2) ?? []).filter((word) => word.kind === 'word')
  if (basmallah.length !== 4) throw new Error('Incomplete source Basmallah')
  const lines: ProofLine[] = []

  for (let number = 1; number <= 15; number++) {
    const words = rows.get(number)
    if (words) {
      const last = words[words.length - 1]
      const [chapterId, ayah] = last.location.split(':').map(Number)
      const chapter = chapters[chapterId - 1]
      if (!chapter || ayah > chapter.ayahs) throw new Error('Invalid source ayah reference')
      lines.push({ number, kind: 'ayah', words, centered: last.kind === 'end' && ayah === chapter.ayahs })
      continue
    }
    let next = number + 1
    while (next <= 15 && !rows.has(next)) next++
    if (next > 15) {
      if (!followingResponse) throw new Error('Unresolved trailing heading')
      const followingRows = readSourceRows(pageNumber + 1, followingResponse)
      const followingLine = Array.from(followingRows.keys())[0]
      const following = followingRows.get(followingLine)![0]
      const [chapterId, ayah, position] = following.location.split(':').map(Number)
      const chapter = chapters[chapterId - 1]
      const lastWordRow = Math.max(...Array.from(rows.keys()))
      const totalHeadingRows = 15 - lastWordRow + followingLine - 1
      if (!chapter || ayah !== 1 || position !== 1 || totalHeadingRows !== (chapter.bismillah ? 2 : 1)) throw new Error('Unresolved next-page heading')
      if (number === lastWordRow + 1) lines.push({ number, kind: 'surah', chapter: chapterId, unicode: chapter.arabic })
      else lines.push({ number, kind: 'basmallah', glyphs: basmallah.map((word) => word.glyph), unicode: basmallah.map((word) => word.unicode) })
      continue
    }
    const first = rows.get(next)![0]
    const [chapterId, ayah, position] = first.location.split(':').map(Number)
    const chapter = chapters[chapterId - 1]
    if (!chapter || ayah !== 1 || position !== 1 || next - number > (chapter.bismillah ? 2 : 1)) throw new Error('Unaccounted empty source line')
    if (next === number + 1 && chapter.bismillah) {
      lines.push({ number, kind: 'basmallah', glyphs: basmallah.map((word) => word.glyph), unicode: basmallah.map((word) => word.unicode) })
    } else {
      lines.push({ number, kind: 'surah', chapter: chapterId, unicode: chapter.arabic })
    }
  }
  const ids = Array.from(new Set(Array.from(rows.values()).flat().map((word) => Number(word.location.split(':')[0]))))
  return withCurrentSurah({ number: pageNumber, label: ids.map((id) => chapters[id - 1]?.name ?? '').join(', '), lines }, chapters)
}
