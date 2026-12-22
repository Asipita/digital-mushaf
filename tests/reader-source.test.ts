import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { buildReaderPage } from '../lib/typography-proof'

// Structural tokens only, not Quran content or a religious correctness fixture.
const metadata = { chapters: Array.from({ length: 114 }, (_, index) => ({ id: index + 1, name_complex: `chapter ${index + 1}`, name_arabic: `heading ${index + 1}`, pages: [index + 1], verses_count: 286, bismillah_pre: index !== 0 && index !== 8 })) }
const response = (items: object[]) => ({ verses: items, pagination: { current_page: 1, next_page: null, total_records: items.length } })
const opening = response([{ verse_key: '1:1', words: Array.from({ length: 5 }, (_, index) => ({ id: index + 1, position: index + 1, v2_page: 1, line_v2: 2, char_type_name: index === 4 ? 'end' : 'word', code_v2: '\uE000', text_qpc_hafs: `opening token ${index}` })) }])
function word(id: number, line: number, page = 4) {
  return { id, position: 1, v2_page: page, line_v2: line, char_type_name: 'end', code_v2: '\uE000', text_qpc_hafs: `source token ${id}` }
}

test('constructs a complete ordinary page with source rows unchanged', () => {
  const input = response(Array.from({ length: 15 }, (_, index) => ({ verse_key: `2:${index + 1}`, words: [word(index + 1, index + 1)] })))
  const page = buildReaderPage(4, input, metadata, opening)
  assert.equal(page.lines.length, 15)
  assert.deepEqual(page.lines.map((line) => line.number), Array.from({ length: 15 }, (_, index) => index + 1))
  assert.equal(page.lines[0].kind === 'ayah' && page.lines[0].words[0].unicode, 'source token 1')
  assert.deepEqual(page.currentSurah, { chapter: 2, unicode: 'heading 2' })
})

test('puts headings before the first source word of the new surah', () => {
  const input = response(Array.from({ length: 13 }, (_, index) => ({ verse_key: `2:${index + 1}`, words: [word(index + 1, index + 3)] })))
  const page = buildReaderPage(4, input, metadata, opening)
  assert.equal(page.lines[0].kind, 'surah')
  assert.equal(page.lines[1].kind, 'basmallah')
  assert.equal(page.lines[2].kind, 'ayah')
})

test('includes both surahs on a shared page and centers the completed surah line', () => {
  const input = response([
    ...Array.from({ length: 5 }, (_, index) => ({ verse_key: `2:${index + 282}`, words: [word(index + 1, index + 1)] })),
    ...Array.from({ length: 8 }, (_, index) => ({ verse_key: `3:${index + 1}`, words: [word(index + 10, index + 8)] })),
  ])
  const page = buildReaderPage(4, input, metadata, opening)
  assert.equal(page.lines[4].kind === 'ayah' && page.lines[4].centered, true)
  assert.deepEqual(page.lines[5], { number: 6, kind: 'surah', chapter: 3, unicode: 'heading 3' })
  assert.equal(page.lines[7].kind === 'ayah' && page.lines[7].words[0].location, '3:1:1')
  assert.deepEqual(page.currentSurah, { chapter: 2, unicode: 'heading 2' })
})

test('does not duplicate the other half of a page-spanning ayah', () => {
  const input = response(Array.from({ length: 15 }, (_, index) => ({ verse_key: `2:${index + 1}`, words: index === 0 ? [
    { ...word(99, 15, 3), char_type_name: 'word' },
    { ...word(1, 1), position: 2 },
  ] : [word(index + 1, index + 1)] })))
  const page = buildReaderPage(4, input, metadata, opening)
  assert.equal(page.lines[0].kind === 'ayah' && page.lines[0].words.length, 1)
  assert.equal(page.lines[0].kind === 'ayah' && page.lines[0].words[0].location, '2:1:2')
})

test('rejects unexplained gaps and truncated source metadata', () => {
  const input = response(Array.from({ length: 15 }, (_, index) => ({ verse_key: `2:${index + 1}`, words: [word(index + 1, index + 1)] })).filter((_, index) => index !== 6))
  assert.throws(() => buildReaderPage(4, input, metadata, opening), /Unaccounted empty/)
  assert.throws(() => buildReaderPage(4, input, { chapters: metadata.chapters.slice(0, 10) }, opening), /Incomplete source chapter/)
})

test('uses next-page evidence for trailing headings and never guesses the chapter', () => {
  const input = response(Array.from({ length: 14 }, (_, index) => ({ verse_key: `2:${index + 1}`, words: [word(index + 1, index + 1)] })))
  const following = response([{ verse_key: '4:1', words: [word(100, 2, 5)] }])
  assert.throws(() => buildReaderPage(4, input, metadata, opening), /Unresolved trailing/)
  const page = buildReaderPage(4, input, metadata, opening, following)
  assert.deepEqual(page.lines[14], { number: 15, kind: 'surah', chapter: 4, unicode: 'heading 4' })
  assert.deepEqual(page.currentSurah, { chapter: 2, unicode: 'heading 2' })
})
