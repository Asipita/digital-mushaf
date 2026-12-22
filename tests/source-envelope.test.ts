import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { joinSourcePage } from '../lib/source-envelope'

// Artificial records only. No Quran content.
const verse = (key: string, page: number) => ({ verse_key: key, words: [{ id: key, position: 1, v2_page: page, line_v2: 1, code_v2: '\uE000', text_qpc_hafs: `token ${key}` }] })
const response = (verses: ReturnType<typeof verse>[], total = verses.length) => ({ verses, pagination: { current_page: 1, next_page: null, total_records: total } })

test('completes a physical page using exact source records from an adjacent response', () => {
  const current = response([verse('5:71', 120)], 2)
  const omitted = verse('5:72', 120)
  const result = joinSourcePage(120, current, [response([omitted, verse('5:73', 121)])])
  assert.deepEqual(result.verses.map((item) => item.verse_key), ['5:71', '5:72'])
  assert.equal(result.verses[1].words, omitted.words)
})

test('filters a neighboring-map verse and retains the correct last verse', () => {
  const current = response([verse('5:77', 120), verse('5:78', 121)], 2)
  const result = joinSourcePage(121, current, [response([verse('5:79', 121)])])
  assert.deepEqual(result.verses.map((item) => item.verse_key), ['5:78', '5:79'])
})

test('deduplicates matching records and rejects conflicting or still missing content', () => {
  const current = response([verse('5:71', 120)])
  assert.equal(joinSourcePage(120, current, [current]).verses.length, 1)
  const changed = response([verse('5:71', 120)])
  changed.verses[0].words[0].text_qpc_hafs = 'changed token'
  assert.throws(() => joinSourcePage(120, current, [changed]), /Conflicting source/)
  assert.throws(() => joinSourcePage(120, response(current.verses, 2), []), /Incomplete physical page/)
})

test('rejects a source that indicates unconsumed API pagination', () => {
  const current = response([verse('5:71', 120)])
  current.pagination.next_page = 2 as unknown as null
  assert.throws(() => joinSourcePage(120, current, []), /Incomplete source envelope/)
})
