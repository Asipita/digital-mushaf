import { strict as assert } from 'node:assert'
import { readFileSync, existsSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const origin = 'https://mushaf.test'
const workerSource = readFileSync('public/sw.js', 'utf8')
type WorkerRequest = { url: string; method: string; mode: string }

function worker(network: (request: WorkerRequest) => Promise<Response> = async () => { throw new TypeError('offline') }) {
  const handlers = new Map<string, (event: unknown) => void>()
  const stores = new Map<string, Map<string, Response>>()
  let claims = 0
  let forcedUpdates = 0
  const key = (request: string | Request) => {
    const url = new URL(typeof request === 'string' ? request : request.url, origin)
    return url.pathname + url.search
  }
  const cache = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const entries = stores.get(name)!
    return {
      addAll: async (requests: Request[]) => { for (const request of requests) entries.set(key(request), new Response(`cached:${key(request)}`)) },
      match: async (request: string | Request) => entries.get(key(request))?.clone(),
    }
  }
  runInNewContext(workerSource, {
    self: {
      location: new URL('/sw.js', origin),
      clients: { claim: async () => { claims++ } },
      skipWaiting: async () => { forcedUpdates++ },
      addEventListener: (name: string, callback: (event: unknown) => void) => handlers.set(name, callback),
    },
    caches: { open: cache, keys: async () => Array.from(stores.keys()), delete: async (name: string) => stores.delete(name) },
    fetch: network, URL, Request, Response,
  })
  return {
    stores,
    claims: () => claims,
    forcedUpdates: () => forcedUpdates,
    lifecycle: async (name: string) => {
      let pending: Promise<unknown> | undefined
      handlers.get(name)!({ waitUntil: (promise: Promise<unknown>) => { pending = promise } })
      assert.ok(pending)
      await pending
    },
    request: async (path: string, changes: Partial<WorkerRequest> = {}) => {
      let pending: Promise<Response> | undefined
      handlers.get('fetch')!({
        request: { url: new URL(path, origin).href, method: 'GET', mode: 'navigate', ...changes },
        respondWith: (promise: Promise<Response>) => { pending = promise },
      })
      return pending ? await pending : null
    },
  }
}

test('PWA manifest launches the index and has valid PNG and maskable icons', () => {
  const manifest = JSON.parse(readFileSync('public/site.webmanifest', 'utf8'))
  assert.equal(manifest.id, '/')
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.scope, '/')
  assert.equal(manifest.display, 'standalone')
  assert.notEqual(manifest.prefer_related_applications, true)
  for (const size of ['192x192', '512x512']) assert.ok(manifest.icons.some((icon: { sizes: string; purpose?: string }) => icon.sizes === size && !icon.purpose))
  assert.ok(manifest.icons.some((icon: { purpose?: string }) => icon.purpose === 'maskable'))
  for (const icon of manifest.icons) {
    const png = readFileSync(`public${icon.src}`)
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes)
    if (icon.purpose === 'maskable') assert.equal(png[25], 2, 'Maskable PNG has a solid RGB background')
  }
})

test('installation only caches existing offline-notice assets and does not force an update', async () => {
  const app = worker()
  await app.lifecycle('install')
  const paths = Array.from(app.stores.values()).flatMap((store) => Array.from(store.keys()))
  for (const path of ['/offline.html', '/offline.css', '/offline.js', '/favicon.svg']) assert.ok(paths.includes(path))
  for (const path of paths) {
    assert.ok(existsSync(`public${path}`))
    assert.doesNotMatch(path, /\/page\/|\/api\/|\/_next\/|\/fonts\/|\.woff/)
  }
  assert.ok(!paths.includes('/site.webmanifest'), 'Manifest stays fresh on the network')
  assert.equal(app.forcedUpdates(), 0)
  assert.equal(app.claims(), 0)
})

test('activation removes only obsolete Mushaf fallback caches', async () => {
  const app = worker()
  app.stores.set('digital-mushaf-shell-old', new Map())
  app.stores.set('another-app-cache', new Map())
  await app.lifecycle('install')
  await app.lifecycle('activate')
  assert.equal(app.stores.has('digital-mushaf-shell-old'), false)
  assert.equal(app.stores.has('another-app-cache'), true)
  assert.equal(app.stores.size, 2)
  assert.equal(app.claims(), 1)
})

test('offline document navigation receives the cached notice, including previously read pages', async () => {
  const app = worker()
  await app.lifecycle('install')
  for (const path of ['/', '/page/3', '/page/604', '/locate?surah=2&ayah=255']) {
    const response = await app.request(path)
    assert.equal(await response?.text(), 'cached:/offline.html')
  }
  for (const store of Array.from(app.stores.values())) assert.ok(!store.has('/page/3'))
})

test('online documents and HTTP errors pass through without being cached', async () => {
  const app = worker(async () => new Response('source unavailable', { status: 503 }))
  await app.lifecycle('install')
  const before = Array.from(app.stores.values()).map((store) => store.size)
  const response = await app.request('/page/3')
  assert.equal(response?.status, 503)
  assert.equal(await response?.text(), 'source unavailable')
  assert.deepEqual(Array.from(app.stores.values()).map((store) => store.size), before)
})

test('API requests, Next.js data, fonts, cross-origin requests and writes are not intercepted', async () => {
  const app = worker()
  for (const path of ['/api/hello', '/_next/data/build/page/3.json', '/_next/static/chunk.js']) assert.equal(await app.request(path), null)
  assert.equal(await app.request('https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p3.woff2', { mode: 'cors' }), null)
  assert.equal(await app.request('https://api.quran.com/api/v4/verses/by_page/3', { mode: 'cors' }), null)
  assert.equal(await app.request('/page/3', { mode: 'cors' }), null)
  assert.equal(await app.request('/page/3', { method: 'POST' }), null)
  assert.equal(app.stores.size, 0)
})

test('the notice stylesheet and script remain available offline without caching arbitrary assets', async () => {
  const app = worker()
  await app.lifecycle('install')
  for (const path of ['/offline.css', '/offline.js']) assert.equal(await (await app.request(path, { mode: 'no-cors' }))?.text(), `cached:${path}`)
  assert.equal(await app.request('/unrelated.js', { mode: 'no-cors' }), null)
  assert.equal(await app.request('/site.webmanifest', { mode: 'cors' }), null)
})

test('cache eviction still yields an honest connection notice', async () => {
  const response = await worker().request('/page/3')
  assert.equal(response?.status, 503)
  assert.match(await response!.text(), /Offline reading is not available yet/)
})
