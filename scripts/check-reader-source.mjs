// Run pnpm test first to compile the pure source parser. Requires network access.
// --build is used by pnpm build to publish a complete temporary page snapshot.
import { createRequire } from 'node:module'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { rmSync } from 'node:fs'
const require = createRequire(import.meta.url)
const building = process.argv.includes('--build')
const compiled = building ? '.mushaf-tools' : '.test-build'
const { buildReaderPage, parseReaderChapters, proofSamples, readSourceRows } = require(`../${compiled}/lib/typography-proof.js`)
const { joinSourcePage } = require(`../${compiled}/lib/source-envelope.js`)
const api = process.env.NEXT_PUBLIC_QURAN_API_URL ?? 'https://api.quran.com/api/v4'
const from = Number(process.argv.find((value) => value.startsWith('--from='))?.slice(7) ?? 1)
const to = Number(process.argv.find((value) => value.startsWith('--to='))?.slice(5) ?? 604)
if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > 604 || from > to) throw new Error('Invalid page range')
if (building && (from !== 1 || to !== 604)) throw new Error('A build requires all 604 pages')
const staging = `.mushaf-build-pending-${process.pid}`
if (building) {
  await mkdir(staging)
  process.once('exit', () => rmSync(staging, { recursive: true, force: true }))
}

async function request(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(`${api}${path}`, { headers: { 'User-Agent': 'Digital-Mushaf-source-review' }, signal: AbortSignal.timeout(30000) })
      if (!response.ok) {
        if (response.status === 429 || response.status >= 500) throw new TypeError(`Temporary source response (${response.status})`)
        throw new Error(`Source request failed (${response.status}) for ${path}`)
      }
      return await response.json()
    } catch (failure) {
      if (attempt === 2 || !(failure instanceof TypeError || failure?.name === 'TimeoutError')) throw new Error(`Source request for ${path}: ${failure.message}`)
      console.log(`Transient network failure; retrying source request (${attempt + 1}/2).`)
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)))
    }
  }
}
const rawPages = new Map()
function rawPage(page) {
  if (!rawPages.has(page)) rawPages.set(page, request(`/verses/by_page/${page}?mushaf=1&words=true&word_fields=code_v2,text_qpc_hafs,v2_page,line_v2&per_page=50`))
  while (rawPages.size > 6) rawPages.delete(rawPages.keys().next().value)
  return rawPages.get(page)
}
async function requestPage(page) {
  const [current,...neighbors] = await Promise.all([page,page-1,page+1].filter(number=>number>=1&&number<=604).map(rawPage))
  return joinSourcePage(page,current,neighbors)
}
const [metadata, opening] = await Promise.all([request('/chapters'), requestPage(1)])
const chapters = parseReaderChapters(metadata)
const wordIds = new Set()
const locations = new Set()
const endings = new Set()
const starts = new Map()
const ayahPages = {}
let cachedNext
let rows = 0
for (let number = from; number <= to; number++) {
  const source = number === 1 ? opening : cachedNext ?? await requestPage(number)
  cachedNext = undefined
  const sourceRows = readSourceRows(number, source, number <= 2 ? 8 : 15)
  let following
  if (number < 604 && !proofSamples.some((sample) => sample.number === number) && !sourceRows.has(15)) {
    following = await requestPage(number + 1)
    cachedNext = following
  }
  const page = buildReaderPage(number, source, metadata, opening, following)
  if (building) await writeFile(`${staging}/${number}.json`, JSON.stringify({ page, pageNumber: number }))
  rows += page.lines.length + (page.header ? 1 : 0)
  for (const words of sourceRows.values()) for (const word of words) {
    if (wordIds.has(word.id) || locations.has(word.location)) throw new Error(`Duplicate source record on page ${number}`)
    wordIds.add(word.id)
    locations.add(word.location)
    const [chapter, ayah] = word.location.split(':').map(Number)
    ayahPages[`${chapter}:${ayah}`] ??= number
    if (!chapters[chapter - 1] || ayah > chapters[chapter - 1].ayahs) throw new Error(`Invalid ayah reference on page ${number}`)
    if (!starts.has(chapter)) starts.set(chapter, number)
    if (word.kind === 'end') {
      const reference = `${chapter}:${ayah}`
      if (endings.has(reference)) throw new Error(`Duplicate ending: ${reference}`)
      endings.add(reference)
    }
  }
  if (number === from || number % 50 === 0 || number === to) console.log(`Validated through page ${number}: ${wordIds.size} word/ending records, ${endings.size} ayah endings.`)
  await new Promise((resolve) => setTimeout(resolve, 150))
}
if (from === 1 && to === 604) {
  if (endings.size !== 6236 || chapters.reduce((sum, chapter) => sum + chapter.ayahs, 0) !== 6236) throw new Error('Incomplete Hafs ayah coverage')
  for (const chapter of chapters) {
    if (starts.get(chapter.id) !== chapter.page) throw new Error(`Surah ${chapter.id} start page differs from source metadata`)
    for (let ayah = 1; ayah <= chapter.ayahs; ayah++) if (!endings.has(`${chapter.id}:${ayah}`)) throw new Error(`Missing ayah ${chapter.id}:${ayah}`)
  }
}
if (building) {
  await writeFile(`${staging}/chapters.json`, JSON.stringify(chapters))
  await writeFile(`${staging}/ayah-pages.json`, JSON.stringify(ayahPages))
  await writeFile(`${staging}/manifest.json`, JSON.stringify({ pages: 604, ayahs: endings.size, records: wordIds.size, source: api, generatedAt: new Date().toISOString() }))
  await rm('.mushaf-build', { recursive: true, force: true })
  await rename(staging, '.mushaf-build')
}
console.log(`PASS: pages ${from}–${to}, ${rows} display rows/headings, ${wordIds.size} unique word/ending records, ${endings.size} unique ayah endings. Independent full-edition visual alignment and font coverage are separate release checks.`)
