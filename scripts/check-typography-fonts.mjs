// Read-only, live source check. Keeps Quran responses and font bytes in memory.
// Run: node scripts/check-typography-fonts.mjs (requires network access).
const pages = [1, 2, 3, 5, 76, 77, 187, 604]
const api = process.env.NEXT_PUBLIC_QURAN_API_URL ?? 'https://api.quran.com/api/v4'
const fonts = 'https://verses.quran.foundation/fonts/quran'

async function download(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Digital-Mushaf-source-review' },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`Source request failed (${response.status}): ${url}`)
  return response
}

function table(buffer, tag) {
  for (let index = 0; index < buffer.readUInt16BE(4); index++) {
    const offset = 12 + index * 16
    if (buffer.toString('ascii', offset, offset + 4) === tag) return buffer.readUInt32BE(offset + 8)
  }
  throw new Error(`Missing TrueType ${tag} table`)
}

// TrueType cmap formats 4 and 12. A zero glyph index means missing coverage.
function containsGlyph(buffer, codePoint) {
  const cmap = table(buffer, 'cmap')
  for (let index = 0; index < buffer.readUInt16BE(cmap + 2); index++) {
    const record = cmap + 4 + index * 8
    const platform = buffer.readUInt16BE(record)
    const encoding = buffer.readUInt16BE(record + 2)
    if (platform !== 0 && !(platform === 3 && [1, 10].includes(encoding))) continue
    const subtable = cmap + buffer.readUInt32BE(record + 4)
    const format = buffer.readUInt16BE(subtable)
    if (format === 12) {
      for (let group = 0; group < buffer.readUInt32BE(subtable + 12); group++) {
        const row = subtable + 16 + group * 12
        const first = buffer.readUInt32BE(row)
        const last = buffer.readUInt32BE(row + 4)
        if (codePoint >= first && codePoint <= last && buffer.readUInt32BE(row + 8) + codePoint - first !== 0) return true
      }
    } else if (format === 4 && codePoint <= 0xffff) {
      const count = buffer.readUInt16BE(subtable + 6) / 2
      const ends = subtable + 14
      const starts = ends + 2 * count + 2
      const deltas = starts + 2 * count
      const ranges = deltas + 2 * count
      for (let segment = 0; segment < count; segment++) {
        const first = buffer.readUInt16BE(starts + segment * 2)
        if (codePoint < first || codePoint > buffer.readUInt16BE(ends + segment * 2)) continue
        const delta = buffer.readInt16BE(deltas + segment * 2)
        const range = buffer.readUInt16BE(ranges + segment * 2)
        const rawGlyph = range === 0 ? codePoint : buffer.readUInt16BE(ranges + segment * 2 + range + (codePoint - first) * 2)
        if (rawGlyph && ((rawGlyph + delta) & 0xffff) !== 0) return true
      }
    }
  }
  return false
}

let checkedWords = 0
for (const page of pages) {
  const [source, font] = await Promise.all([
    download(`${api}/verses/by_page/${page}?mushaf=1&words=true&word_fields=code_v2,text_qpc_hafs,v2_page,line_v2&per_page=50`).then((response) => response.json()),
    download(`${fonts}/hafs/v2/ttf/p${page}.ttf`).then(async (response) => Buffer.from(await response.arrayBuffer())),
  ])
  if (source.pagination?.next_page !== null || source.pagination?.total_records !== source.verses?.length) throw new Error(`Incomplete source page ${page}`)
  const words = source.verses.flatMap((verse) => verse.words).filter((word) => word.v2_page === page)
  const codes = new Set(words.flatMap((word) => Array.from(word.code_v2, (character) => character.codePointAt(0))))
  // The source uses literal ASCII space inside some compound glyph strings.
  // Preserve that layout whitespace; it does not require an ink glyph in cmap.
  // Every non-space source code point must still exist in the page font.
  const glyphCodes = [...codes].filter((code) => code !== 0x20)
  const missing = glyphCodes.filter((code) => !containsGlyph(font, code))
  if (missing.length) throw new Error(`Page ${page} missing glyphs: ${missing.map((code) => code.toString(16)).join(', ')}`)
  if (containsGlyph(font, 0x10ffff)) throw new Error('Invalid missing-glyph check')
  checkedWords += words.length
  console.log(`Page ${page}: ${words.length} source word/ending records, ${glyphCodes.length} glyph code points${codes.has(0x20) ? ' plus preserved source whitespace' : ''}, matching TTF cmap coverage OK.`)
}

const headings = Buffer.from(await (await download(`${fonts}/surah-names/v1/sura_names.ttf`)).arrayBuffer())
if (![...'001002004009112113114'].every((character) => containsGlyph(headings, character.codePointAt(0)))) throw new Error('Surah-name font is missing input digits')
console.log(`PASS: ${pages.length} page-font counterparts, ${checkedWords} source records, and surah-name input coverage. Browser WOFF2 shaping and visual comparison are separate checks.`)
