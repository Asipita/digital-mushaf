import { readFile, writeFile, readdir, copyFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

const version = (await readFile('.next/BUILD_ID', 'utf8')).trim()
if (!/^[\w-]+$/.test(version)) throw new Error('Invalid build ID')
const assets = []
async function add(url, file, kind) {
  const bytes = await readFile(file)
  assets.push({ url: encodeURI(url), bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), kind })
}
await copyFile('.mushaf-build/ayah-pages.json', 'public/offline-ayahs.json')
for (const route of ['/', ...Array.from({ length: 604 }, (_, index) => `/page/${index + 1}`)]) {
  const file = route === '/' ? 'index' : route.slice(1)
  await add(route, `.next/server/pages/${file}.html`, 'document')
  await add(`/_next/data/${version}/${file}.json`, `.next/server/pages/${file}.json`, 'data')
}
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) await walk(file)
    else if (!file.endsWith('.map')) await add(`/_next/${file.slice('.next/'.length).split(path.sep).join('/')}`, file, 'asset')
  }
}
await walk('.next/static')
const fonts = JSON.parse(await readFile('.mushaf-build/fonts.json', 'utf8'))
for (const font of fonts.files) {
  const url = `/fonts/quran/${fonts.version}/${font.name}`
  await add(url, `public${url}`, 'font')
}
for (const file of ['offline.html', 'offline.css', 'offline.js', 'offline-legacy.html', 'offline-legacy.js', 'offline-ayahs.json', 'site.webmanifest', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png']) await add(`/${file}`, `public/${file}`, 'asset')
if (new Set(assets.map((asset) => asset.url)).size !== assets.length || fonts.files.length !== 605) throw new Error('Incomplete offline inventory')
await writeFile('public/offline-manifest.json', JSON.stringify({ schema: 1, version, pages: 604, fonts: 605, totalBytes: assets.reduce((sum, asset) => sum + asset.bytes, 0), assets }))
console.log(`PASS: offline inventory contains all 604 pages, fonts and app assets (${assets.length} files).`)
