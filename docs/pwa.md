# Installable PWA and offline connection notice

22 December 2026. This change implements installation and an offline fallback.
It does not implement offline Quran reading or content downloads.

## Application identity

- Static manifest: `/site.webmanifest`, linked globally from `_document.tsx`.
- Name: Digital Mushaf; short name: Mushaf; stable ID, scope and start URL: `/`.
- Standalone display with the reading canvas's paper colour.
- 192px and 512px PNG icons, an opaque 512px maskable icon, and a 180px Apple
  touch icon. All reproduce the existing `public/favicon.svg` artwork.
- Regenerate the PNGs with `python3 scripts/generate-pwa-icons.py` (requires
  ImageMagick). The glyph fits within the maskable icon's central safe circle.

The index About section offers Install app when `beforeinstallprompt` is
available. Otherwise it gives browser-menu instructions, including Share → Add
to Home Screen for iPhone/iPad. Installed standalone windows hide this control.
There is no automatic application install modal or change to the reading screen.

## Worker and cache policy

`PwaRegistration` registers `/sw.js` only in a production secure context, after
window load, using `updateViaCache: 'none'`. Registration failure leaves online
reading usable. HTTPS is required except for localhost/loopback development.

The worker precaches only `/offline.html`, its CSS/JavaScript, and the app icons.
This is a fixed allowlist. Document requests always go to the network and are
never added to the cache. Only rejected network requests receive the cached
connection notice; HTTP errors pass through unchanged. API, Next.js data/assets,
external requests and non-GET requests are not intercepted. The manifest remains
network-only so installation metadata can refresh independently.

No Quran HTML, word records, glyph fonts, full edition or reading history is
written to the service-worker cache. A reader already open in memory may still
be visible while offline. The reader now prepares its two adjacent static pages
and fonts in memory, so a prepared turn may also work during that visit. This
is not a full offline download or a guarantee after closing/reloading the app.
Unprepared pages and fonts still need a connection. Existing client-navigation
failure handling may retain the current page with Retry.

Fallback navigation preserves the requested URL. Try again reloads it; when the
connection notice is opened directly, Retry goes home. An `online` event retries
only the notice, never an active reading page. Local reading-state keys are not
modified by the fallback.

The cache is versioned under `digital-mushaf-shell-`. Bump the worker cache name
when changing cached assets. New workers wait naturally for existing app windows
to close; there is no forced `skipWaiting`, controller-change reload, or reading
interruption. Activation removes only obsolete caches in this namespace and
claims clients. If cached notice content is evicted, a small built-in connection
message is still available.

The worker script is served without HTTP caching, with explicit root scope and
a same-origin script policy. It does not import third-party worker code.

## Verification

Worker tests execute the actual `public/sw.js` against an in-memory worker/cache
harness. They cover installation, non-disruptive updates, scoped cleanup, offline
navigation, HTTP-error passthrough, cache eviction, and exclusions for Quran data,
fonts, APIs and Next.js requests. Manifest tests verify actual PNG dimensions,
file references and the maskable icon's solid background.

Verification completed:

- All 62 tests, type checking, ESLint and the production build pass.
- Production HTTP checks confirm one global manifest link on the index, a
  reading page and a legacy surah route; manifest MIME type, all icon/fallback
  resources, and the worker's scope/cache/security headers pass.
- The in-app browser displays install guidance inside Index → About and opens
  the normal reader successfully.
- With the production server stopped, both unread `/page/604` and previously
  read `/page/3` display the styled cached connection notice at their original
  URLs. Retry while disconnected retains that destination.
- After restarting the server, Retry restores `/page/3` and its working page
  controls. No local reading-state keys were cleared.

Platform installation on physical iOS/Android devices and the native Chromium
install prompt still require a manual check. No hosted deployment was made.

## Sources

- [MDN: Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
- [MDN: Installation controls](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Trigger_install_prompt)
- [MDN: Offline operation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation)
- [Next.js: PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps)

This repository retains its existing Pages Router; no framework migration or
PWA caching package was introduced.
