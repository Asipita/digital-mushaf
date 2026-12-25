import { strict as assert } from 'node:assert'
import { createHash, webcrypto } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const origin = 'https://mushaf.test'
const source = readFileSync('public/sw.js', 'utf8')
const publicAssets = ['/offline.html', '/offline.css', '/offline.js', '/favicon.svg', '/apple-touch-icon.png', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/favicon.ico', '/site.webmanifest', '/offline-legacy.html', '/offline-legacy.js', '/offline-ayahs.json']
const fontBase = `/fonts/quran/${'a'.repeat(20)}`
const body = (version: string, url: string) => url.startsWith('/fonts/') || publicAssets.includes(url) ? `body:${url}` : `${version}:${url}`
function edition(version: string) {
  const paths = [
    ['/', 'document'], [`/_next/data/${version}/index.json`, 'data'],
    ...Array.from({ length: 604 }, (_, i) => [`/page/${i + 1}`, 'document']),
    ...Array.from({ length: 604 }, (_, i) => [`/_next/data/${version}/page/${i + 1}.json`, 'data']),
    ...Array.from({ length: 604 }, (_, i) => [`${fontBase}/hafs/v2/woff2/p${i + 1}.woff2`, 'font']),
    [`${fontBase}/surah-names/v1/sura_names.woff2`, 'font'],
    [`/_next/static/${version}/reader.js`, 'asset'], [`/_next/static/${version}/pages/[page]-reader.js`, 'asset'], ...publicAssets.map((url) => [url, 'asset']),
  ]
  const assets = paths.map(([url, kind]) => ({ url, kind, bytes: Buffer.byteLength(body(version, url)), sha256: createHash('sha256').update(body(version, url)).digest('hex') }))
  return { schema: 1, version, pages: 604, fonts: 605, assets, totalBytes: assets.reduce((sum, asset) => sum + asset.bytes, 0) }
}
type Store = Map<string, Map<string, Response>>
function worker(stores: Store = new Map()) {
  const handlers = new Map<string, (event: any) => void>()
  const network = { online: true, version: 'first', corrupt: '', quota: '', quotaState: false, block: '', blockBody: '', bodyStarted: false, release: () => {} }
  const requests: string[] = []
  const notices: any[] = []
  let claims = 0
  let forced = 0
  const key = (request: string | Request | {url: string}) => new URL(typeof request === 'string' ? request : request.url, origin).href
  const cache = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const entries = stores.get(name)!
    return {
      addAll: async (requests: Request[]) => { for (const request of requests) entries.set(key(request), new Response(body(network.version, new URL(request.url).pathname))) },
      match: async (request: string | Request) => entries.get(key(request))?.clone(),
      put: async (request: string | Request, response: Response) => {
        if ((network.quota && key(request).endsWith(network.quota)) || (network.quotaState && name.includes('control') && requests.includes('/page/25'))) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
        entries.set(key(request), response.clone())
      },
      keys: async () => Array.from(entries.keys(), (url) => new Request(url)),
    }
  }
  runInNewContext(source, {
    self: { location: new URL('/sw.js', origin), clients: { claim: async () => { claims++ }, matchAll: async () => [{ postMessage: (message: unknown) => notices.push(message) }] }, skipWaiting: async () => { forced++ }, addEventListener: (name: string, callback: (event: any) => void) => handlers.set(name, callback) },
    caches: { open: cache, keys: async () => Array.from(stores.keys()), delete: async (name: string) => stores.delete(name) },
    fetch: async (request: string | {url: string}, options?: RequestInit) => {
      const url = new URL(typeof request === 'string' ? request : request.url, origin).pathname
      requests.push(url)
      if (!network.online) throw new TypeError('offline')
      if (url === '/offline-manifest.json') return new Response(JSON.stringify(edition(network.version)))
      if (url === network.block) await new Promise<void>((resolve, reject) => {
        network.release = resolve
        options?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true })
      })
      if (url === network.blockBody) return new Response(new ReadableStream({ start(stream) {
        network.bodyStarted = true
        options?.signal?.addEventListener('abort', () => stream.error(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true })
      } }))
      return new Response(url === network.corrupt ? 'corrupt' : body(network.version, url))
    },
    crypto: webcrypto, URL, Request, Response, Headers, AbortController,
    setTimeout: (callback: () => void, delay: number) => setTimeout(callback, delay < 2000 ? 0 : delay), clearTimeout,
  })
  const command = async (action: string) => {
    const pending: Promise<unknown>[] = []
    let reply!: (value: any) => void
    const response = new Promise<any>((resolve) => { reply = resolve })
    handlers.get('message')!({ data: { type: `MUSHAF_OFFLINE_${action}` }, ports: [{ postMessage: reply }], waitUntil: (promise: Promise<unknown>) => pending.push(promise) })
    return { reply: await response, done: Promise.all(pending) }
  }
  return {
    stores, network, requests, notices, command, claims: () => claims, forced: () => forced,
    status: async () => (await command('STATUS')).reply.status,
    download: async () => { const task = await command('START'); await task.done },
    lifecycle: async (name: string) => { let pending!: Promise<unknown>; handlers.get(name)!({ waitUntil: (promise: Promise<unknown>) => { pending = promise } }); await pending },
    request: async (path: string, changes = {}) => {
      let pending: Promise<Response> | undefined
      handlers.get('fetch')!({ request: { url: new URL(path, origin).href, method: 'GET', mode: 'navigate', ...changes }, respondWith: (promise: Promise<Response>) => { pending = promise } })
      return pending ? await pending : null
    },
  }
}

test('PWA identity has valid installation icons', () => {
  const manifest = JSON.parse(readFileSync('public/site.webmanifest', 'utf8'))
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.scope, '/')
  assert.equal(manifest.display, 'standalone')
  for (const size of ['192x192', '512x512']) assert.ok(manifest.icons.some((icon: any) => icon.sizes === size && !icon.purpose))
  for (const icon of manifest.icons) {
    const png = readFileSync(`public${icon.src}`)
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes)
    if (icon.purpose === 'maskable') assert.equal(png[25], 2)
  }
})
test('installation stays small, activation preserves downloaded editions and unrelated caches', async () => {
  const app = worker()
  app.stores.set('digital-mushaf-shell-old', new Map())
  app.stores.set('digital-mushaf-reader-existing', new Map())
  app.stores.set('other-app', new Map())
  await app.lifecycle('install'); await app.lifecycle('activate')
  const shell = app.stores.get('digital-mushaf-shell-v2')!
  for (const url of Array.from(shell.keys())) { const path = new URL(url).pathname; assert.ok(existsSync(`public${path}`)); assert.doesNotMatch(path, /\/page\/|\/fonts\/|\/_next\//) }
  assert.equal(app.stores.has('digital-mushaf-shell-old'), false)
  assert.equal(app.stores.has('digital-mushaf-reader-existing'), true)
  assert.equal(app.stores.has('other-app'), true)
  assert.equal(app.forced(), 0); assert.equal(app.claims(), 1)
})
test('a complete download survives worker restart and serves every page, data file and font offline', async () => {
  const app = worker()
  await app.download()
  assert.equal((await app.status()).ready, true)
  const cold = worker(app.stores)
  cold.network.online = false
  assert.equal((await cold.status()).ready, true)
  for (const asset of edition('first').assets) {
    const response = await cold.request(asset.url, { mode: asset.kind === 'document' ? 'navigate' : 'cors' })
    assert.equal(response?.status, 200, asset.url)
    assert.equal(await response?.text(), body('first', asset.url), asset.url)
  }
  assert.equal(await (await cold.request('/_next/data/first/page/301.json?page=301', { mode: 'cors' }))?.text(), body('first', '/_next/data/first/page/301.json'))
  assert.equal(await (await cold.request('/_next/static/first/pages/%5Bpage%5D-reader.js', { mode: 'no-cors' }))?.text(), body('first', '/_next/static/first/pages/[page]-reader.js'))
  assert.equal(await (await cold.request('/_next/data/first/page/301.json?page=301', { mode: 'cors', method: 'HEAD' }))?.text(), '')
  assert.equal((await cold.request('/_next/data/new-build/page/301.json', { mode: 'cors' }))?.status, 503)
  assert.equal(await (await cold.request('/locate?surah=2&ayah=255'))?.text(), body('first', '/offline-legacy.html'))
})
test('interrupted downloads never report ready, resume verified files, and detect missing resources', async () => {
  const app = worker()
  app.network.corrupt = '/page/25'
  await app.download()
  assert.equal((await app.status()).ready, false)
  assert.match((await app.status()).error, /changed/)
  const rootRequests = app.requests.filter((url) => url === '/').length
  app.network.corrupt = ''
  await app.download()
  assert.equal((await app.status()).ready, true)
  assert.equal(app.requests.filter((url) => url === '/').length, rootRequests)
  app.stores.get('digital-mushaf-reader-first')!.delete(new URL(`${fontBase}/hafs/v2/woff2/p604.woff2`, origin).href)
  assert.equal((await app.status()).ready, false)
  await app.download()
  assert.equal((await app.status()).ready, true)
})
test('updates retain the old complete edition until the replacement is complete', async () => {
  const app = worker()
  await app.download()
  app.network.version = 'second'; app.network.corrupt = '/page/25'
  await app.download()
  assert.equal((await app.status()).ready, true)
  assert.equal((await app.status()).updateAvailable, true)
  app.network.online = false
  assert.equal(await (await app.request('/page/25'))?.text(), body('first', '/page/25'))
  assert.equal((await app.request('/_next/data/second/page/25.json', { mode: 'cors' }))?.status, 503)
  app.network.online = true; app.network.corrupt = ''
  await app.download()
  assert.equal(app.stores.has('digital-mushaf-reader-first'), false)
  app.network.online = false
  assert.equal(await (await app.request('/page/25'))?.text(), body('second', '/page/25'))
})
test('storage exhaustion is reported and removal deletes only offline editions', async () => {
  const app = worker()
  app.network.quota = '/page/25'
  app.network.quotaState = true
  app.stores.set('other-app', new Map())
  await app.download()
  assert.equal((await app.status()).ready, false)
  assert.match((await app.status()).error, /storage/)
  const remove = await app.command('REMOVE'); await remove.done
  assert.equal((await app.status()).hasDownload, false)
  assert.equal(app.stores.has('other-app'), true)
  assert.ok(!Array.from(app.stores.keys()).some((key) => key.startsWith('digital-mushaf-reader-')))
})
test('pause aborts in-flight fetches and survives a worker restart', async () => {
  const app = worker()
  app.network.block = '/'
  const start = await app.command('START')
  while (!app.requests.includes('/')) await new Promise((resolve) => setTimeout(resolve, 1))
  const pause = await app.command('PAUSE'); await pause.done; await start.done
  const cold = worker(app.stores)
  assert.equal((await cold.status()).phase, 'paused')
  assert.equal((await cold.status()).ready, false)
  await cold.download()
  assert.equal((await cold.status()).ready, true)
})
test('pause also aborts a response whose headers arrived but body stalled', { timeout: 3000 }, async () => {
  const app = worker()
  app.network.blockBody = '/'
  const start = await app.command('START')
  while (!app.network.bodyStarted) await new Promise((resolve) => setTimeout(resolve, 1))
  const pause = await app.command('PAUSE')
  await pause.done; await start.done
  assert.equal((await app.status()).ready, false)
  assert.equal((await app.status()).phase, 'paused')
})
test('without a download, fallback stays honest and APIs, external requests and writes are untouched', async () => {
  const app = worker()
  await app.lifecycle('install')
  app.network.online = false
  assert.equal(await (await app.request('/page/604'))?.text(), body('first', '/offline.html'))
  assert.equal(await app.request('/api/hello'), null)
  assert.equal(await app.request('https://example.com/file', { mode: 'cors' }), null)
  assert.equal(await app.request('/page/3', { method: 'POST' }), null)
  assert.equal((await worker().status()).ready, false)
})
