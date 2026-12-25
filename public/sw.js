/* Complete, opt-in offline editions. Never mix data from different builds. */
const SHELL_PREFIX = 'digital-mushaf-shell-'
const SHELL = `${SHELL_PREFIX}v2`
const PACK_PREFIX = 'digital-mushaf-reader-'
const CONTROL = 'digital-mushaf-offline-control-v1'
const STATE = '/__mushaf_offline_state__'
const INVENTORY = '/__mushaf_offline_inventory__'
const SHELL_ASSETS = ['/offline.html', '/offline.css', '/offline.js', '/favicon.svg', '/apple-touch-icon.png', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png']
const PUBLIC_ASSETS = [...SHELL_ASSETS, '/favicon.ico', '/site.webmanifest', '/offline-legacy.html', '/offline-legacy.js', '/offline-ayahs.json']
let latest = null
let running = null
let controller = null
let progress = null
let removing = false
let lastNotice = 0
let lastError = ''
const absolute = (url) => new URL(url, self.location.origin).href
const json = (value) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } })
async function state() { return await (await (await caches.open(CONTROL)).match(STATE))?.json() || {} }
async function save(value) { await (await caches.open(CONTROL)).put(STATE, json(value)) }
async function inventory(version) {
  if (!version) return null
  return await (await (await caches.open(`${PACK_PREFIX}${version}`)).match(INVENTORY))?.json() || null
}
function validate(manifest) {
  if (manifest?.schema !== 1 || !/^[\w-]+$/.test(manifest.version) || manifest.pages !== 604 || manifest.fonts !== 605 || !Array.isArray(manifest.assets) || manifest.assets.length > 5000) throw new Error('Invalid offline inventory')
  const urls = new Set()
  let bytes = 0
  for (const asset of manifest.assets) {
    const allowed = asset.url === '/' || /^\/page\/[1-9]\d{0,2}$/.test(asset.url)
      || asset.url.startsWith(`/_next/data/${manifest.version}/`) || asset.url.startsWith('/_next/static/')
      || /^\/fonts\/quran\/[a-f0-9]{20}\/(hafs\/v2\/woff2\/p[1-9]\d{0,2}\.woff2|surah-names\/v1\/sura_names\.woff2)$/.test(asset.url)
      || PUBLIC_ASSETS.includes(asset.url)
    if (!allowed || asset.url.includes('..') || /[?#\\]/.test(asset.url) || !/^[a-f0-9]{64}$/.test(asset.sha256) || !Number.isSafeInteger(asset.bytes) || asset.bytes <= 0 || asset.bytes > 50000000 || urls.has(asset.url)) throw new Error('Invalid offline resource')
    urls.add(asset.url); bytes += asset.bytes
  }
  for (const url of ['/', `/_next/data/${manifest.version}/index.json`, ...PUBLIC_ASSETS]) if (!urls.has(url)) throw new Error('Incomplete offline inventory')
  for (let page = 1; page <= 604; page++) if (!urls.has(`/page/${page}`) || !urls.has(`/_next/data/${manifest.version}/page/${page}.json`) || !manifest.assets.some((asset) => asset.url.endsWith(`/hafs/v2/woff2/p${page}.woff2`))) throw new Error('Incomplete offline edition')
  if (manifest.assets.filter((asset) => asset.kind === 'font').length !== 605 || !manifest.assets.some((asset) => asset.url.endsWith('/surah-names/v1/sura_names.woff2')) || bytes !== manifest.totalBytes) throw new Error('Incomplete offline fonts')
  return manifest
}
async function refresh(signal) {
  return consumeFetch('/offline-manifest.json', { cache: 'no-store', signal }, async (response) => {
    if (!response.ok) throw new Error('The offline edition could not be reached.')
    latest = validate(await response.json())
    return latest
  })
}
async function consumeFetch(url, options, consume) {
  const timeout = new AbortController()
  const abort = () => timeout.abort()
  options.signal?.addEventListener('abort', abort, { once: true })
  if (options.signal?.aborted) abort()
  const timer = setTimeout(abort, 30000)
  try { return await consume(await fetch(url, { ...options, signal: timeout.signal })) }
  finally { clearTimeout(timer); options.signal?.removeEventListener('abort', abort) }
}
async function count(manifest) {
  if (!manifest) return { done: 0, bytes: 0, complete: false }
  const keys = new Set((await (await caches.open(`${PACK_PREFIX}${manifest.version}`)).keys()).map((request) => new URL(request.url).pathname))
  const stored = manifest.assets.filter((asset) => keys.has(asset.url))
  return { done: stored.length, bytes: stored.reduce((sum, asset) => sum + asset.bytes, 0), complete: stored.length === manifest.assets.length }
}
async function status(checkLatest = false) {
  if (checkLatest) { try { await refresh() } catch {} }
  const current = await state()
  const active = await inventory(current.active)
  const activeCount = await count(active)
  const pending = await inventory(current.pending)
  const manifest = progress?.manifest || latest || pending || active
  const stored = progress || await count(pending || (manifest?.version === active?.version ? active : null))
  const error = current.error || lastError
  return {
    ready: !!active && activeCount.complete,
    phase: running ? 'downloading' : error ? 'error' : pending ? 'paused' : activeCount.complete ? 'ready' : 'idle',
    downloaded: stored.done || 0, total: manifest?.assets.length || 0,
    bytes: stored.bytes || 0, totalBytes: manifest?.totalBytes || 0,
    updateAvailable: !!active && !!latest && active.version !== latest.version,
    hasDownload: !!current.active || !!current.pending || (await caches.keys()).some((name) => name.startsWith(PACK_PREFIX)), error,
  }
}
async function notify(force = false) {
  if (!force && Date.now() - lastNotice < 300) return
  lastNotice = Date.now()
  const value = await status()
  for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) client.postMessage({ type: 'MUSHAF_OFFLINE_STATUS', status: value })
}
async function transfer(asset, cache, signal) {
  if (await cache.match(asset.url)) return
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal.aborted) throw new Error('paused')
    try {
      const { bytes, headers, responseStatus } = await consumeFetch(asset.url, { cache: 'reload', signal }, async (response) => {
        if (!response.ok || response.type === 'opaque') throw new Error('download')
        return { bytes: await response.arrayBuffer(), headers: new Headers(response.headers), responseStatus: response.status }
      })
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map((byte) => byte.toString(16).padStart(2, '0')).join('')
      if (bytes.byteLength !== asset.bytes || digest !== asset.sha256) throw new Error('edition-changed')
      headers.delete('Content-Encoding'); headers.set('Content-Length', String(bytes.byteLength))
      await cache.put(absolute(asset.url), new Response(bytes, { status: responseStatus, headers }))
      return
    } catch (error) {
      if (signal.aborted || error.name === 'QuotaExceededError' || error.message === 'edition-changed') throw error
      if (attempt === 2) throw new Error('download')
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)))
    }
  }
}
async function download(signal) {
  const manifest = await refresh(signal)
  const current = await state()
  if (current.pending && current.pending !== manifest.version && current.pending !== current.active) await caches.delete(`${PACK_PREFIX}${current.pending}`)
  const cache = await caches.open(`${PACK_PREFIX}${manifest.version}`)
  await cache.put(INVENTORY, json(manifest))
  await save({ active: current.active, pending: manifest.version })
  progress = { manifest, ...await count(manifest) }
  await notify(true)
  let cursor = 0
  let failure
  await Promise.allSettled(Array.from({ length: 4 }, async () => {
    while (cursor < manifest.assets.length && !signal.aborted) {
      const asset = manifest.assets[cursor++]
      const existed = !!await cache.match(asset.url)
      try { await transfer(asset, cache, signal) }
      catch (error) { failure ||= error; controller.abort(); throw error }
      if (!existed) { progress.done++; progress.bytes += asset.bytes }
      await notify()
    }
  }))
  if (failure) throw failure
  if (signal.aborted) throw new Error('paused')
  if (!(await count(manifest)).complete) throw new Error('incomplete')
  // Publish only after every verified resource is stored. The old edition stays usable until then.
  await save({ active: manifest.version })
  for (const key of await caches.keys()) if (key.startsWith(PACK_PREFIX) && key !== `${PACK_PREFIX}${manifest.version}`) await caches.delete(key)
}
function start() {
  if (running || removing) return running || Promise.resolve()
  lastError = ''
  controller = new AbortController()
  running = download(controller.signal).catch(async (error) => {
    const current = await state()
    const message = error.name === 'QuotaExceededError' ? 'Not enough storage. Free some space and retry.'
      : error.message === 'edition-changed' ? 'The app changed during download. Reconnect and retry.'
      : error.message === 'paused' || error.name === 'AbortError' ? '' : 'Download interrupted. Check your connection and resume.'
    lastError = message
    // A full disk can also reject the tiny status write. Still report the
    // failure to open windows; completed cache entries remain resumable.
    try { await save({ ...current, error: message }) } catch {}
  }).finally(async () => { running = null; progress = null; await notify(true) })
  return running
}
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(SHELL_ASSETS.map((url) => new Request(absolute(url), { cache: 'reload' })))))
})
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(SHELL_PREFIX) && name !== SHELL) await caches.delete(name)
    await self.clients.claim()
  })())
})
self.addEventListener('message', (event) => {
  const reply = (value) => event.ports?.[0]?.postMessage(value)
  event.waitUntil((async () => {
    try {
      if (event.data?.type === 'MUSHAF_OFFLINE_STATUS') reply({ ok: true, status: await status(true) })
      else if (event.data?.type === 'MUSHAF_OFFLINE_START') { const job = start(); reply({ ok: true }); await job }
      else if (event.data?.type === 'MUSHAF_OFFLINE_PAUSE') { controller?.abort(); await running; reply({ ok: true, status: await status() }) }
      else if (event.data?.type === 'MUSHAF_OFFLINE_REMOVE') {
        removing = true
        try {
          controller?.abort(); await running
          for (const name of await caches.keys()) if (name.startsWith(PACK_PREFIX) || name === CONTROL) await caches.delete(name)
          lastError = ''
        } finally { removing = false }
        reply({ ok: true, status: await status() }); await notify(true)
      } else if (event.data?.type === 'MUSHAF_ACTIVATE_UPDATE') { await self.skipWaiting(); reply({ ok: true }) }
    } catch { reply({ ok: false, error: 'Offline storage is unavailable. Try again or check your browser storage settings.' }) }
  })())
})
async function cached(request) {
  const current = await state()
  if (!current.active) return null
  const url = new URL(request.url)
  const cache = await caches.open(`${PACK_PREFIX}${current.active}`)
  if (request.mode === 'navigate' && !(await count(await inventory(current.active))).complete) return null
  let response = await cache.match(absolute(url.pathname))
  // Browsers encode dynamic-route chunk names such as [page]. Match editions
  // created with literal names too, without mixing build IDs or query data.
  if (!response && url.pathname.includes('%')) {
    try { response = await cache.match(absolute(decodeURI(url.pathname))) } catch {}
  }
  if (!response && request.mode === 'navigate' && (/^\/[1-9]\d{0,2}$/.test(url.pathname) || url.pathname === '/locate')) response = await cache.match('/offline-legacy.html')
  if (response && request.method === 'HEAD') return new Response(null, { status: response.status, headers: response.headers })
  return response
}
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (!['GET', 'HEAD'].includes(request.method) || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  const asset = url.pathname.startsWith('/_next/') || url.pathname.startsWith('/fonts/quran/') || PUBLIC_ASSETS.includes(url.pathname)
  if (request.mode !== 'navigate' && !asset) return
  event.respondWith((async () => {
    if (request.mode !== 'navigate') {
      const stored = await cached(request)
      if (stored) return stored
      if (SHELL_ASSETS.includes(url.pathname)) { const shell = await (await caches.open(SHELL)).match(url.pathname); if (shell) return shell }
      try { return await fetch(request) } catch { return new Response('Connect to download this resource.', { status: 503 }) }
    }
    let response
    try { response = await fetch(request); if (response.status < 500) return response } catch {}
    const stored = await cached(request)
    if (stored) return stored
    if (response) return response
    return await (await caches.open(SHELL)).match('/offline.html') || new Response('<!doctype html><title>Offline | Digital Mushaf</title><h1>You’re offline</h1><p>Connect and download the mushaf from Index → About for offline reading.</p><a href="/">Open index</a>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  })())
})
