import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { buildProofPage, proofSamples } from '../lib/typography-proof'

// Artificial tokens only: these fixtures are not Quran text or font glyph data.
function fixture(number = 3) {
  const sample = proofSamples.find((item) => item.number === number)!
  let nextId = 0
  const words = sample.words.flatMap((count, line) => Array.from({ length: count }, () => ({
    id: ++nextId,
    position: nextId,
    v2_page: number,
    line_v2: line + 1,
    char_type_name: 'word',
    code_v2: '\uE000',
    text_qpc_hafs: `structural token ${nextId}`,
  })))
  words[words.length - 1].char_type_name = 'end'
  const source = { verses: [{ verse_key: '20:1', words }], pagination: { current_page: 1, next_page: null, total_records: 1 } }
  const opening = {
    verses: [{ verse_key: '1:1', words: Array.from({ length: 5 }, (_, index) => ({
      char_type_name: index === 4 ? 'end' : 'word',
      code_v2: '\uE001',
      text_qpc_hafs: `opening token ${index}`,
      v2_page: 1,
      line_v2: 2,
    })) }],
    pagination: { current_page: 1, next_page: null, total_records: 1 },
  }
  const chapters = { chapters: [1, 2, 4, 9, 112, 113, 114].map((id) => ({ id, name_arabic: `heading token ${id}`, bismillah_pre: id !== 1 && id !== 9 })) }
  return { source, opening, chapters, words, build: () => buildProofPage(number, source, chapters, opening) }
}

test('preserves source Unicode and glyph strings exactly', () => {
  const data = fixture()
  data.words[0].text_qpc_hafs = ' structural\u0301  token\u200D '
  data.words[0].code_v2 = '\uE001  \uE002'
  const line = data.build().lines[0]
  assert.equal(line.kind, 'ayah')
  if (line.kind === 'ayah') {
    assert.equal(line.words[0].unicode, data.words[0].text_qpc_hafs)
    assert.equal(line.words[0].glyph, data.words[0].code_v2)
  }
})

test('rejects incomplete responses instead of rendering a shortened page', () => {
  const data = fixture()
  data.source.pagination.next_page = 2 as unknown as null
  assert.throws(data.build, /Incomplete page response/)
})

test('rejects a missing word even when all remaining words have valid fields', () => {
  const data = fixture()
  data.words.splice(4, 1)
  assert.throws(data.build, /word count changed/)
})

test('rejects duplicate words and changed source order', () => {
  const duplicate = fixture()
  duplicate.words[1].id = duplicate.words[0].id
  assert.throws(duplicate.build, /duplicate word/)
  const reordered = fixture()
  reordered.words[1].position = reordered.words[0].position
  assert.throws(reordered.build, /word order changed/)
})

test('uses V2 page and line fields and fails on an unexpected layout', () => {
  const page = fixture()
  page.words[0].v2_page = 4
  assert.throws(page.build, /word count changed/)
  const line = fixture()
  line.words[0].line_v2 = 16
  assert.throws(line.build, /Invalid line order/)
})

test('rejects markup, missing Unicode and unrecognized word kinds', () => {
  const markup = fixture()
  markup.words[0].code_v2 = '&#xF001;'
  assert.throws(markup.build, /encoding/)
  const missing = fixture()
  missing.words[0].text_qpc_hafs = ''
  assert.throws(missing.build, /Unicode/)
  const kind = fixture()
  kind.words[0].char_type_name = 'unknown'
  assert.throws(kind.build, /Unknown word kind/)
})

test('keeps the opening pages at eight source rows with one Al-Fatihah Basmallah', () => {
  const first = fixture(1).build()
  const second = fixture(2).build()
  assert.equal(first.lines.length, 8)
  assert.equal(second.lines.length, 8)
  assert.equal(first.lines.filter((line) => line.kind === 'basmallah').length, 0)
  assert.equal(second.lines[1].kind, 'basmallah')
  if (second.lines[1].kind === 'basmallah') assert.equal(second.lines[1].glyphs.length, 4)
})

test('corrects the An-Nisa title against the scans without changing source word rows', () => {
  const before = fixture(76).build()
  const after = fixture(77).build()
  assert.equal(before.lines.length, 14)
  assert.equal(before.lines.every((line) => line.kind === 'ayah'), true)
  assert.deepEqual(after.header, { chapter: 4, unicode: 'heading token 4' })
  assert.equal(after.lines[0].kind, 'basmallah')
  assert.equal(after.lines.filter((line) => line.kind === 'surah').length, 0)
})

test('At-Tawbah has no added Basmallah and the last page contains all three surahs', () => {
  assert.equal(fixture(187).build().lines.filter((line) => line.kind === 'basmallah').length, 0)
  const final = fixture(604).build()
  assert.deepEqual(final.lines.flatMap((line) => line.kind === 'surah' ? [line.chapter] : []), [112, 113, 114])
  assert.equal(final.lines.filter((line) => line.kind === 'basmallah').length, 3)
  assert.deepEqual(final.lines.filter((line) => line.kind === 'ayah' && line.centered).map((line) => line.number), [4, 9, 14, 15])
})

test('rejects missing chapter metadata and incomplete source Basmallah', () => {
  const chapter = fixture(2)
  chapter.chapters.chapters = chapter.chapters.chapters.filter((item) => item.id !== 2)
  assert.throws(chapter.build, /chapter metadata/)
  const opening = fixture(2)
  opening.opening.verses[0].words.shift()
  assert.throws(opening.build, /Incomplete source Basmallah/)
})

test('rejects a missing ayah ending or a Basmallah assigned to another font', () => {
  const ending = fixture()
  ending.words[ending.words.length - 1].char_type_name = 'word'
  assert.throws(ending.build, /source ayah ending/)
  const basmallah = fixture(2)
  basmallah.opening.verses[0].words[0].v2_page = 2
  assert.throws(basmallah.build, /Basmallah font or line changed/)
})

test('does not silently generalize the proof into an unreviewed edition', () => {
  const data = fixture()
  assert.throws(() => buildProofPage(4, data.source, data.chapters, data.opening), /outside the reviewed proof set/)
})
