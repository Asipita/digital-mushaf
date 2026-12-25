import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync('public/offline-legacy.js', 'utf8')
function resolvePlace(url: string) {
  return new Promise<string | null>((resolve) => {
    const heading = { textContent: '' }
    const status = { set textContent(_value: string) { resolve(null) } }
    runInNewContext(source, {
      URL, Number,
      window: { location: { href: url, replace: resolve } },
      document: { querySelector: () => heading, getElementById: () => status },
      fetch: async () => new Response(JSON.stringify({ '2:1': 2, '2:255': 42 })),
    })
  })
}
test('offline legacy links preserve explicit ayahs and never guess missing references', async () => {
  assert.equal(await resolvePlace('https://mushaf.test/locate?surah=2&ayah=255'), '/page/42#ayah-2-255')
  assert.equal(await resolvePlace('https://mushaf.test/2?ayah=1#ayah-255'), '/page/42#ayah-2-255')
  assert.equal(await resolvePlace('https://mushaf.test/2'), '/page/2#ayah-2-1')
  assert.equal(await resolvePlace('https://mushaf.test/locate?surah=2&ayah=999'), null)
})
