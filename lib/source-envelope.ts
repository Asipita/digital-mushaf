type RawVerse = { verse_key: string; words: Record<string, unknown>[] }

function payload(value: unknown): { verses: RawVerse[]; total: number } {
  if (!value || typeof value !== 'object') throw new Error('Invalid source envelope')
  const source = value as Record<string, unknown>
  const pagination = source.pagination as Record<string, unknown> | undefined
  if (!pagination || pagination.current_page !== 1 || pagination.next_page !== null || !Number.isInteger(pagination.total_records) || Number(pagination.total_records) < 1 || !Array.isArray(source.verses)) throw new Error('Incomplete source envelope')
  const verses = source.verses.map((value): RawVerse => {
    if (!value || typeof value !== 'object') throw new Error('Invalid source verse')
    const verse = value as Record<string, unknown>
    if (typeof verse.verse_key !== 'string' || !/^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(verse.verse_key) || !Array.isArray(verse.words) || !verse.words.length || verse.words.some((word) => !word || typeof word !== 'object')) throw new Error('Invalid source verse')
    return { verse_key: verse.verse_key, words: verse.words as Record<string, unknown>[] }
  })
  return { verses, total: Number(pagination.total_records) }
}

function fingerprint(verse: RawVerse): string {
  return JSON.stringify(verse.words.map((word) => [word.id, word.position, word.v2_page, word.line_v2, word.char_type_name, word.code_v2, word.text_qpc_hafs]))
}

/**
 * The deprecated by_page endpoint sometimes selects verses with a different
 * page map than its V2 word records (observed at 120–121). Join nearby source
 * responses by exact verse key, then select by explicit v2_page. No Quran text
 * is inferred, rewritten or persisted. Original total_records remains a guard.
 */
export function joinSourcePage(pageNumber: number, current: unknown, neighbors: unknown[]) {
  const first = payload(current)
  const byKey = new Map<string, RawVerse>()
  for (const response of [first, ...neighbors.map(payload)]) {
    for (const verse of response.verses) {
      if (!verse.words.some((word) => word.v2_page === pageNumber)) continue
      const previous = byKey.get(verse.verse_key)
      if (previous && fingerprint(previous) !== fingerprint(verse)) throw new Error('Conflicting source verse records')
      byKey.set(verse.verse_key, verse)
    }
  }
  if (byKey.size !== first.total) throw new Error(`Incomplete physical page ${pageNumber}: expected ${first.total} ayahs, received ${byKey.size}`)
  const verses = Array.from(byKey.values()).sort((a, b) => {
    const [chapterA, ayahA] = a.verse_key.split(':').map(Number)
    const [chapterB, ayahB] = b.verse_key.split(':').map(Number)
    return chapterA - chapterB || ayahA - ayahB
  })
  return { verses, pagination: { current_page: 1, next_page: null, total_records: first.total } }
}
