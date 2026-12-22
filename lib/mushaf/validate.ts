import {
  AYAH_COUNT,
  MUSHAF_EDITION,
  PAGE_COUNT,
  SURAH_COUNT,
  MushafPage,
  MushafReference,
  MushafWord,
  SourcePage,
} from './model'

const sameWord = (a: MushafWord, b: MushafWord) =>
  a.id === b.id &&
  a.location === b.location &&
  a.ayah === b.ayah &&
  a.position === b.position &&
  a.kind === b.kind &&
  a.unicode === b.unicode &&
  a.glyph === b.glyph &&
  a.fontPage === b.fontPage

/** Validate a transformed page against the independently retained source rows. */
export function validatePage(
  page: MushafPage,
  source: SourcePage,
  sourceWords: ReadonlyMap<number, MushafWord>,
): string[] {
  const issues: string[] = []
  const fail = (message: string) => issues.push(`Page ${page.number}: ${message}`)
  if (!Number.isSafeInteger(page.number) || page.number < 1 || page.number > PAGE_COUNT) {
    fail('invalid page number')
  }
  if (page.edition !== MUSHAF_EDITION) fail('incompatible edition')
  if (page.number !== source.number) fail('source page mismatch')
  const lineCount = page.number <= 2 ? 8 : 15
  if (page.lines.length !== lineCount || source.lines.length !== lineCount) {
    fail(`expected ${lineCount} explicit source lines`)
  }

  page.lines.forEach((line, index) => {
    const expected = source.lines[index]
    if (line.number !== index + 1 || expected?.number !== index + 1) {
      fail(`nonconsecutive line ${index + 1}`)
    }
    if (!expected || line.kind !== expected.kind) {
      fail(`line ${index + 1} type differs from source`)
      return
    }
    if (line.kind === 'ayah' && expected.kind === 'ayah') {
      if (line.alignment !== expected.alignment) fail(`line ${line.number} alignment differs`)
      const count = expected.lastWordId - expected.firstWordId + 1
      if (!Number.isSafeInteger(count) || count < 1 || line.words.length !== count) {
        fail(`line ${line.number} word range differs`)
      }
      line.words.forEach((word, wordIndex) => {
        const original = sourceWords.get(expected.firstWordId + wordIndex)
        if (!original || !sameWord(word, original)) {
          fail(`line ${line.number}, word ${wordIndex + 1} differs from source`)
        }
        if (word.fontPage !== page.number) fail(`word ${word.location} uses another page's font`)
        if (!word.unicode.trim() || !word.glyph.trim()) fail(`word ${word.location} lacks text or glyphs`)
      })
    } else if (line.kind !== 'ayah' && expected.kind !== 'ayah') {
      if (line.surah !== expected.surah) fail(`line ${line.number} Surah differs`)
    }
  })

  if (
    page.boundaries.length !== source.boundaries.length ||
    page.boundaries.some((boundary, index) => {
      const expected = source.boundaries[index]
      return !expected || boundary.kind !== expected.kind ||
        boundary.number !== expected.number || boundary.location !== expected.location
    })
  ) fail('division or sajdah boundaries differ from source')

  const locations = new Set(page.lines.flatMap((line) =>
    line.kind === 'ayah' ? line.words.map((word) => word.location) : [],
  ))
  if (page.boundaries.some((boundary) => !locations.has(boundary.location))) {
    fail('boundary is not anchored to a word on this page')
  }
  return issues
}

/**
 * Structural/content-preservation gate. This does not verify font cmap coverage,
 * raw file authenticity, or religious correctness. The importer and visual
 * review must establish those separately before enabling the new reader.
 */
export function validateMushaf(pages: MushafPage[], reference: MushafReference): string[] {
  const issues: string[] = []
  if (reference.edition !== MUSHAF_EDITION) issues.push('Incompatible reference edition')
  if (pages.length !== PAGE_COUNT || reference.pages.length !== PAGE_COUNT) {
    issues.push(`Expected all ${PAGE_COUNT} pages in output and reference`)
  }
  if (reference.surahs.length !== SURAH_COUNT || reference.surahs.some((surah, i) =>
    surah.number !== i + 1 || !Number.isSafeInteger(surah.ayahCount) || surah.ayahCount < 1 ||
    surah.bismillahPre !== (surah.number !== 1 && surah.number !== 9),
  )) issues.push('Invalid Surah inventory or Bismillah metadata')
  if (reference.surahs.reduce((sum, surah) => sum + surah.ayahCount, 0) !== AYAH_COUNT) {
    issues.push(`Expected ${AYAH_COUNT} source ayahs`)
  }

  const wordsById = new Map(reference.words.map((word) => [word.id, word]))
  if (wordsById.size !== reference.words.length) issues.push('Duplicate source word IDs')
  const flattened = pages.flatMap((page) => page.lines.flatMap((line) =>
    line.kind === 'ayah' ? line.words : [],
  ))
  if (flattened.length !== reference.words.length) issues.push('Missing or duplicated words')
  if (flattened.some((word, index) => !reference.words[index] || !sameWord(word, reference.words[index]))) {
    issues.push('Word ordering or content differs from source inventory')
  }
  if (new Set(flattened.map((word) => word.location)).size !== flattened.length) {
    issues.push('Duplicate word locations')
  }

  let wordIndex = 0
  for (const surah of reference.surahs) {
    for (let ayah = 1; ayah <= surah.ayahCount; ayah++) {
      const key = `${surah.number}:${ayah}`
      let position = 1
      let ended = false
      while (wordIndex < reference.words.length && reference.words[wordIndex].ayah === key) {
        const word = reference.words[wordIndex++]
        if (
          word.position !== position || word.location !== `${key}:${position}` || ended ||
          !Number.isSafeInteger(word.id) || word.id < 1 ||
          !Number.isSafeInteger(word.fontPage) || word.fontPage < 1 || word.fontPage > PAGE_COUNT ||
          (word.kind !== 'word' && word.kind !== 'end')
        ) issues.push(`Invalid source word sequence at ${word.location}`)
        ended = word.kind === 'end'
        position++
      }
      if (!ended || position < 3) issues.push(`Missing words or ayah-end marker for ${key}`)
    }
  }
  if (wordIndex !== reference.words.length) issues.push('Unexpected source ayahs or ordering')

  pages.forEach((page, index) => {
    const source = reference.pages[index]
    if (page.number !== index + 1 || source?.number !== index + 1) {
      issues.push(`Page ordering differs at ${index + 1}`)
    }
    if (source) issues.push(...validatePage(page, source, wordsById))
  })

  const headings = pages.flatMap((page) => page.lines.filter((line) => line.kind === 'surah'))
  if (headings.length !== SURAH_COUNT || headings.some((line, i) => line.kind !== 'surah' || line.surah !== i + 1)) {
    issues.push('Missing, duplicated or out-of-order Surah headings')
  }
  const bismillahs = pages.flatMap((page) => page.lines.flatMap((line) =>
    line.kind === 'bismillah' ? [line.surah] : [],
  ))
  const expectedBismillahs = reference.surahs.filter((surah) => surah.bismillahPre).map((surah) => surah.number)
  if (bismillahs.length !== expectedBismillahs.length || bismillahs.some((surah, i) => surah !== expectedBismillahs[i])) {
    issues.push('Missing, duplicated or misplaced Bismillah entries')
  }
  return issues
}

export function assertValidMushaf(pages: MushafPage[], reference: MushafReference): void {
  const issues = validateMushaf(pages, reference)
  if (issues.length) throw new Error(`Mushaf validation failed (${issues.length} issues):\n${issues.join('\n')}`)
}
