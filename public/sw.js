/* Offline connection notice only. Never cache Quran pages, data, or fonts. */
const CACHE_PREFIX = 'digital-mushaf-shell-'
const CACHE_NAME = `${CACHE_PREFIX}v1`
const OFFLINE = '/offline.html'
// Bump CACHE_NAME when changing these assets. No runtime cache expansion.
const ASSETS = [
  OFFLINE,
  '/offline.css',
  '/offline.js',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(
    ASSETS.map((path) => new Request(new URL(path, self.location.origin), { cache: 'reload' })),
  )))
  // Let updates wait naturally; do not interrupt an open reading session.
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_next/')) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await fetch(request) }
      catch {
        const cache = await caches.open(CACHE_NAME)
        return await cache.match(OFFLINE) || new Response(
          '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline | Digital Mushaf</title><h1>You’re offline</h1><p>Connect to the internet to read. Offline reading is not available yet.</p><a href="/">Try the index again</a></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
        )
      }
    })())
  } else if (!url.search && ASSETS.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => await cache.match(url.pathname) || fetch(request)))
  }
})
