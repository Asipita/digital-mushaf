import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  MUSHAF_EDITION,
  MushafPage,
  MushafReference,
  MushafWord,
  SourcePage,
} from '../lib/mushaf/model'
import { assertValidMushaf, validateMushaf, validatePage } from '../lib/mushaf/validate'

/** Structural tokens only. These fixtures contain no Quran text or font data. */
function fixture(number = 3) {
  const lineCount = number <= 2 ? 8 : 15
  const words: MushafWord[] = Array.from({ length: lineCount }, (_, index) => ({
    id: index + 1,
    location: `1:1:${index + 1}`,
    ayah: '1:1',
    position: index + 1,
    kind: index === lineCount - 1 ? 'end' : 'word',
    unicode: `structural-test-text-${index}`,
    glyph: `structural-test-glyph-${index}`,
    fontPage: number,
  }))
  const page: MushafPage = {
    edition: MUSHAF_EDITION,
    number,
    lines: words.map((word, index) => ({
      number: index + 1,
      kind: 'ayah',
      alignment: number <= 2 ? 'centered' : 'justified',
      words: [{ ...word }],
    })),
    boundaries: [],
  }
  const source: SourcePage = {
    number,
    lines: words.map((word, index) => ({
      number: index + 1,
      kind: 'ayah',
      alignment: number <= 2 ? 'centered' : 'justified',
      firstWordId: word.id,
      lastWordId: word.id,
    })),
    boundaries: [],
  }
  const wordMap = new Map(words.map((word) => [word.id, word]))
  const reference: MushafReference = {
    edition: MUSHAF_EDITION,
    pages: [source],
    words,
    surahs: [{ number: 1, ayahCount: 1, bismillahPre: false }],
  }
  return { page, source, wordMap, reference }
}

for (const number of [1, 2, 3, 604]) {
  test(`accepts an unchanged structural page ${number} with its explicit line count`, () => {
    const { page, source, wordMap } = fixture(number)
    assert.deepEqual(validatePage(page, source, wordMap), [])
  })
}

test('rejects forcing the opening pages into fifteen lines', () => {
  const { page, source, wordMap } = fixture(1)
  page.lines.push(...page.lines.slice(0, 7))
  assert.match(validatePage(page, source, wordMap).join('\n'), /expected 8 explicit source lines/)
})

test('rejects page numbers outside the reference edition', () => {
  for (const number of [0, -1, 605, 1.5]) {
    const { page, source, wordMap } = fixture(number)
    assert.match(validatePage(page, source, wordMap).join('\n'), /invalid page number/)
  }
})

test('rejects missing, duplicated and reordered words', () => {
  for (const mutation of ['missing', 'duplicate', 'reorder']) {
    const { page, source, wordMap } = fixture()
    const first = page.lines[0]
    const second = page.lines[1]
    assert(first.kind === 'ayah' && second.kind === 'ayah')
    if (mutation === 'missing') first.words = []
    if (mutation === 'duplicate') first.words.push({ ...first.words[0] })
    if (mutation === 'reorder') [first.words, second.words] = [second.words, first.words]
    assert(validatePage(page, source, wordMap).length > 0, mutation)
  }
})

test('rejects changing Unicode, glyphs, ayah references or positions during transformation', () => {
  for (const field of ['unicode', 'glyph', 'ayah', 'position', 'location', 'kind'] as const) {
    const { page, source, wordMap } = fixture()
    const first = page.lines[0]
    assert(first.kind === 'ayah')
    Object.assign(first.words[0], { [field]: field === 'position' ? 9 : 'changed' })
    assert.match(validatePage(page, source, wordMap).join('\n'), /differs from source/, field)
  }
})

test('rejects missing Unicode even when the source join also omitted it', () => {
  const { page, source, wordMap } = fixture()
  const line = page.lines[0]
  assert(line.kind === 'ayah')
  line.words[0].unicode = ''
  wordMap.get(1)!.unicode = ''
  assert.match(validatePage(page, source, wordMap).join('\n'), /lacks text or glyphs/)
})

test('rejects a glyph assigned to the wrong page font', () => {
  const { page, source, wordMap } = fixture()
  const line = page.lines[0]
  assert(line.kind === 'ayah')
  line.words[0].fontPage = 4
  assert.match(validatePage(page, source, wordMap).join('\n'), /another page's font/)
})

test('rejects changed line alignment, line order and page identity', () => {
  const { page, source, wordMap } = fixture()
  const line = page.lines[0]
  assert(line.kind === 'ayah')
  line.alignment = 'centered'
  line.number = 7
  source.number = 4
  const errors = validatePage(page, source, wordMap).join('\n')
  assert.match(errors, /alignment differs/)
  assert.match(errors, /nonconsecutive line/)
  assert.match(errors, /source page mismatch/)
})

test('preserves heading and Bismillah slots independently of ayah lines', () => {
  const { page, source, wordMap } = fixture(604)
  page.lines[0] = { number: 1, kind: 'surah', surah: 112 }
  source.lines[0] = { number: 1, kind: 'surah', surah: 112 }
  page.lines[1] = { number: 2, kind: 'bismillah', surah: 112 }
  source.lines[1] = { number: 2, kind: 'bismillah', surah: 112 }
  assert.deepEqual(validatePage(page, source, wordMap), [])
  page.lines[1].surah = 113
  assert.match(validatePage(page, source, wordMap).join('\n'), /Surah differs/)
  page.lines[0] = { number: 1, kind: 'bismillah', surah: 112 }
  assert.match(validatePage(page, source, wordMap).join('\n'), /type differs from source/)
})

test('preserves all source boundary kinds and anchors', () => {
  const { page, source, wordMap } = fixture()
  for (const kind of ['juz', 'hizb', 'rub', 'sajdah'] as const) {
    const boundary = { kind, number: 1, location: '1:1:1' as const }
    page.boundaries.push({ ...boundary })
    source.boundaries.push({ ...boundary })
  }
  assert.deepEqual(validatePage(page, source, wordMap), [])
  page.boundaries[3].number = 2
  assert.match(validatePage(page, source, wordMap).join('\n'), /boundaries differ/)
  page.boundaries[0].location = '1:2:1'
  assert.match(validatePage(page, source, wordMap).join('\n'), /not anchored to a word/)
})

test('an incomplete corpus cannot pass the publication gate', () => {
  const { page, reference } = fixture()
  const errors = validateMushaf([page], reference).join('\n')
  assert.match(errors, /Expected all 604 pages/)
  assert.match(errors, /Invalid Surah inventory/)
  assert.match(errors, /Expected 6236 source ayahs/)
  assert.throws(() => assertValidMushaf([page], reference), /Mushaf validation failed/)
})

test('the corpus gate detects duplicate source IDs and changed global word order', () => {
  const { page, reference } = fixture()
  reference.words[1].id = reference.words[0].id
  reference.words.reverse()
  const errors = validateMushaf([page], reference).join('\n')
  assert.match(errors, /Duplicate source word IDs/)
  assert.match(errors, /Word ordering or content differs/)
  assert.match(errors, /Invalid source word sequence|Unexpected source ayahs/)
})

test('the corpus gate detects missing ayah endings and forbidden Bismillah metadata', () => {
  const { page, reference } = fixture()
  reference.words[reference.words.length - 1].kind = 'word'
  reference.surahs[0].bismillahPre = true
  const errors = validateMushaf([page], reference).join('\n')
  assert.match(errors, /Missing words or ayah-end marker/)
  assert.match(errors, /Bismillah metadata/)
  assert.match(errors, /Bismillah entries/)
})

test('the corpus gate detects missing word coverage and duplicate locations', () => {
  const { page, reference } = fixture()
  const line = page.lines[0]
  assert(line.kind === 'ayah')
  line.words.push({ ...line.words[0] })
  const errors = validateMushaf([page], reference).join('\n')
  assert.match(errors, /Missing or duplicated words/)
  assert.match(errors, /Duplicate word locations/)
})
