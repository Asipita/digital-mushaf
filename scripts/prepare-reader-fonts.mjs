import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

const cache = '.mushaf-font-cache'
const names = [...Array.from({ length: 604 }, (_, index) => `hafs/v2/woff2/p${index + 1}.woff2`), 'surah-names/v1/sura_names.woff2']
const files = new Array(names.length)
let cursor = 0
let completed = 0
await mkdir(cache, { recursive: true })
const valid = (bytes) => bytes.length > 48 && bytes.toString('ascii', 0, 4) === 'wOF2' && bytes.readUInt32BE(8) === bytes.length
async function font(name) {
  const file = path.join(cache, name)
  try { const bytes = await readFile(file); if (valid(bytes)) return bytes } catch {}
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(`https://verses.quran.foundation/fonts/quran/${name}`, { signal: AbortSignal.timeout(30000) })
      if (!response.ok) throw new Error(`Font response ${response.status}: ${name}`)
      const bytes = Buffer.from(await response.arrayBuffer())
      if (!valid(bytes)) throw new Error(`Invalid WOFF2: ${name}`)
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, bytes)
      return bytes
    } catch (error) {
      if (attempt === 2) throw error
      await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 1000))
    }
  }
}
await Promise.all(Array.from({ length: 4 }, async () => {
  while (cursor < names.length) {
    const index = cursor++
    const name = names[index]
    const bytes = await font(name)
    files[index] = { name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
    if (++completed % 100 === 0 || completed === names.length) console.log(`Prepared ${completed}/605 Quran fonts.`)
  }
}))
const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 20)
for (const file of files) {
  const target = path.join('public/fonts/quran', version, file.name)
  await mkdir(path.dirname(target), { recursive: true })
  await copyFile(path.join(cache, file.name), target)
}
await writeFile('.mushaf-build/fonts.json', JSON.stringify({ version, files }))
console.log(`PASS: 604 page fonts and surah-name font, ${(files.reduce((sum, file) => sum + file.bytes, 0) / 1048576).toFixed(1)} MB.`)
