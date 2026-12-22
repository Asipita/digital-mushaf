export const readerStorageKey = 'digital-mushaf:page-reader-v1'
export const lastPageNumber = 604

export type ReaderSettings = { theme: 'paper' | 'dark'; magnification: number }
export type ReadingPlace = { page: number; scrollY: number; scrollX: number }
export type ReaderState = { version: 1; settings: ReaderSettings; progress: ReadingPlace | null; savedPages: number[] }
export type LegacyBookmark = { chapterId: number; verseNumber: number; chapterName: string }
type ReaderStorage = Pick<Storage, 'getItem' | 'setItem'>

export const defaultReaderState = (): ReaderState => ({
  version: 1, settings: { theme: 'paper', magnification: 1 }, progress: null, savedPages: [],
})

export function validPage(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= lastPageNumber
}

export function parsePage(value: unknown): number | null {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null
  const page = Number(value)
  return validPage(page) ? page : null
}

export function normalizeReaderSearch(value: string): string {
  // Derived search text only. Displayed and copied source strings stay intact.
  return value.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, '').toLowerCase().trim()
}

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}

function coordinate(value: unknown, horizontal = false): number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 100000 && (horizontal || value >= 0) ? value : 0
}

export function parseReaderState(value: unknown): ReaderState {
  const result = defaultReaderState()
  const raw = object(value)
  if (!raw || raw.version !== 1) return result
  const settings = object(raw.settings)
  if (settings?.theme === 'dark') result.settings.theme = 'dark'
  if (typeof settings?.magnification === 'number' && Number.isFinite(settings.magnification) && settings.magnification >= 1 && settings.magnification <= 2) {
    result.settings.magnification = settings.magnification
  }
  const progress = object(raw.progress)
  if (progress && validPage(progress.page)) result.progress = { page: progress.page, scrollY: coordinate(progress.scrollY), scrollX: coordinate(progress.scrollX, true) }
  if (Array.isArray(raw.savedPages)) result.savedPages = Array.from(new Set(raw.savedPages.filter(validPage))).sort((a, b) => a - b)
  return result
}

export function loadReaderState(storage: Pick<ReaderStorage, 'getItem'>): { state: ReaderState; legacyBookmarks: LegacyBookmark[]; legacyProgress: LegacyBookmark | null } {
  const read = (key: string): unknown => {
    try { const value = storage.getItem(key); return value ? JSON.parse(value) : null } catch { return null }
  }
  const stored = read(readerStorageKey)
  const state = parseReaderState(stored)
  let legacyProgress: LegacyBookmark | null = null
  if (!state.progress) {
    const legacy = object(read('digital-mushaf:last-read'))
    if (legacy && validPage(legacy.pageNumber)) state.progress = { page: legacy.pageNumber, scrollY: 0, scrollX: 0 }
    else if (legacy && typeof legacy.chapterId === 'number' && Number.isInteger(legacy.chapterId) && legacy.chapterId >= 1 && legacy.chapterId <= 114) {
      const verse = legacy.verseNumber ?? 1
      if (typeof verse === 'number' && Number.isInteger(verse) && verse >= 1 && verse <= 286) legacyProgress = { chapterId: legacy.chapterId, verseNumber: verse, chapterName: typeof legacy.chapterName === 'string' ? legacy.chapterName.slice(0, 100) : `Surah ${legacy.chapterId}` }
    }
  }
  if (!object(stored) || object(stored)?.version !== 1) {
    const legacySettings = object(read('digital-mushaf:reader-settings'))
    if (legacySettings?.theme === 'dark') state.settings.theme = 'dark'
  }
  const bookmarks = read('digital-mushaf:bookmarks')
  const legacyBookmarks: LegacyBookmark[] = []
  if (Array.isArray(bookmarks)) {
    const seen = new Set<string>()
    for (const item of bookmarks) {
      const bookmark = object(item)
      if (!bookmark || typeof bookmark.chapterId !== 'number' || !Number.isInteger(bookmark.chapterId) || bookmark.chapterId < 1 || bookmark.chapterId > 114 || typeof bookmark.verseNumber !== 'number' || !Number.isInteger(bookmark.verseNumber) || bookmark.verseNumber < 1 || bookmark.verseNumber > 286) continue
      const key = `${bookmark.chapterId}:${bookmark.verseNumber}`
      if (seen.has(key)) continue
      seen.add(key)
      legacyBookmarks.push({ chapterId: bookmark.chapterId, verseNumber: bookmark.verseNumber, chapterName: typeof bookmark.chapterName === 'string' ? bookmark.chapterName.slice(0, 100) : `Surah ${bookmark.chapterId}` })
    }
  }
  return { state, legacyBookmarks, legacyProgress }
}

export function saveReaderState(storage: Pick<ReaderStorage, 'setItem'>, state: ReaderState): boolean {
  try { storage.setItem(readerStorageKey, JSON.stringify(state)); return true } catch { return false }
}
