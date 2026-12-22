import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { defaultReaderState, loadReaderState, normalizeReaderSearch, parsePage, parseReaderState, readerStorageKey, saveReaderState } from '../lib/reader-state'

test('page URLs accept only canonical integers within the edition', () => {
  for (const value of ['1', '77', '604']) assert.equal(parsePage(value), Number(value))
  for (const value of ['0', '605', '01', '1.5', '1e2', ' 2', '-3', '', ['2'], undefined]) assert.equal(parsePage(value), null)
})

test('surah filtering accepts names typed without transliteration accents', () => {
  assert.equal(normalizeReaderSearch('Al-Fātiĥah').includes(normalizeReaderSearch('fatiha')), true)
  assert.equal(normalizeReaderSearch('An-Nās').includes(normalizeReaderSearch('nas')), true)
})

test('validates stored settings, coordinates, and saved places independently', () => {
  const result = parseReaderState({ version: 1, settings: { theme: 'dark', magnification: 1.75 }, progress: { page: 77, scrollY: 400, scrollX: -90 }, savedPages: [604, 1, 1, 0, 605, '2'] })
  assert.deepEqual(result.settings, { theme: 'dark', magnification: 1.75 })
  assert.deepEqual(result.progress, { page: 77, scrollY: 400, scrollX: -90 })
  assert.deepEqual(result.savedPages, [1, 604])
  const invalid = parseReaderState({ version: 1, settings: { theme: 'unexpected', magnification: Infinity }, progress: { page: 3, scrollY: -3, scrollX: NaN } })
  assert.deepEqual(invalid.settings, defaultReaderState().settings)
  assert.deepEqual(invalid.progress, { page: 3, scrollY: 0, scrollX: 0 })
})

test('loads legacy progress and bookmarks without modifying their original records', () => {
  const data = new Map<string, string>([
    ['digital-mushaf:last-read', JSON.stringify({ pageNumber: 42, chapterId: 2, verseNumber: 255 })],
    ['digital-mushaf:bookmarks', JSON.stringify([{ chapterId: 2, verseNumber: 255, chapterName: 'Saved surah' }, { chapterId: 2, verseNumber: 255 }, { chapterId: 200, verseNumber: 1 }])],
    ['digital-mushaf:reader-settings', JSON.stringify({ theme: 'sepia', fontSize: 36, lineHeight: 1.8 })],
  ])
  const original = Array.from(data)
  const loaded = loadReaderState({ getItem: (key) => data.get(key) ?? null })
  assert.equal(loaded.state.progress?.page, 42)
  assert.deepEqual(loaded.state.settings, { theme: 'paper', magnification: 1 })
  assert.equal(loaded.legacyBookmarks.length, 1)
  assert.equal(saveReaderState({ setItem: (key, value) => { data.set(key, value) } }, loaded.state), true)
  assert.deepEqual(Array.from(data).filter(([key]) => key !== readerStorageKey), original)
})

test('new progress wins over old progress and never replaces marked pages', () => {
  const saved = { ...defaultReaderState(), progress: { page: 90, scrollY: 120, scrollX: 0 }, savedPages: [3, 604] }
  const loaded = loadReaderState({ getItem: (key) => key === readerStorageKey ? JSON.stringify(saved) : key === 'digital-mushaf:last-read' ? '{"pageNumber":1}' : null })
  assert.equal(loaded.state.progress?.page, 90)
  assert.deepEqual(loaded.state.savedPages, [3, 604])
})

test('retains an older ayah-based reading place for source-backed resolution', () => {
  const loaded = loadReaderState({ getItem: (key) => key === 'digital-mushaf:last-read' ? '{"chapterId":2,"verseNumber":255,"chapterName":"Saved surah"}' : null })
  assert.equal(loaded.state.progress, null)
  assert.deepEqual(loaded.legacyProgress, { chapterId: 2, verseNumber: 255, chapterName: 'Saved surah' })
})

test('malformed or blocked storage leaves a usable reader', () => {
  assert.deepEqual(loadReaderState({ getItem: () => '{bad json' }).state, defaultReaderState())
  assert.deepEqual(loadReaderState({ getItem: () => { throw new Error('blocked') } }).state, defaultReaderState())
  assert.equal(saveReaderState({ setItem: () => { throw new Error('quota') } }, defaultReaderState()), false)
})
