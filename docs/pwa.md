# Installable PWA and complete offline reading

25 December 2026. The index provides **About → Offline reading → Download
complete mushaf**. Installation and downloading are independent. No automatic
corpus download or new reader controls are added.

## Installation

The root-scoped manifest opens the index as Digital Mushaf in a standalone
window. Icons reproduce the existing favicon, with 192/512px PNGs, a maskable
512px icon and a 180px Apple touch icon. The About section offers the native
install prompt where available and browser-menu instructions otherwise.
Worker registration requires production and HTTPS (loopback is permitted).

New workers wait for open app windows to close. An explicit **Update app** action
on the index can activate a waiting worker and reload that window. Reading
windows are never automatically reloaded. No installation modal is added.

## Build inventory

`pnpm build` runs the validated source import, downloads 604 page WOFF2 fonts and
the surah-name font, and generates every reading page and the index. Font files
must have a WOFF2 signature and matching declared length. Transfer failures have
bounded retries; a failure stops the build. A local ignored font cache permits
reuse. Production font paths contain a fingerprint of the complete font set;
development still uses the upstream CDN.

The final build step creates `public/offline-manifest.json` with the build ID,
byte sizes and SHA-256 fingerprints of all 605 documents (index + 604 pages),
their Next.js data files, compiled static assets, local fonts and fallback/icons.
The validated source also supplies a 6,236-ayah page lookup for old saved links.
Generated font files and inventories are ignored by Git. The inventory is
served without HTTP caching; content-versioned font paths are immutable.

## Download behaviour

The index shows the complete download size before the user starts. It checks
available quota when the browser exposes it and requests persistent storage.
Four resources download concurrently. Every response must succeed and match its
expected size and fingerprint before being cached. Downloads are resumable:
completed resources stay stored through interruption or worker termination.
Pause aborts active transfers; Resume checks the current inventory and skips
already verified files. Quota failures have a specific message. The user is told
to keep the app open until completion; mobile browsers may suspend background
work, so completion in the background is not promised.

Only after all listed resources are stored does a single control record publish
the edition as complete. A previous complete edition remains available during
an update or failed replacement. Obsolete editions are removed after successful
publication. Removing the offline download deletes only this feature's caches,
leaving reading progress, preferences, bookmarks and unrelated caches intact.

The ready status checks every expected cache key on reopening/focusing the index.
Missing resources clear the ready claim and can be repaired with Resume. Browser
eviction, clearing site data and private browsing can limit retention; persistent
storage is best effort and does not override an explicit user deletion.

## Offline navigation and version consistency

Navigation is network-first, with cached edition documents used after network
failure or server errors. Immutable assets, matching-build Next.js JSON and
fonts use the completed edition cache first. Query strings on static data
requests are normalized; HEAD freshness checks work without a connection.
New-build JSON is never substituted with old-build JSON. If an open newer app
loses its connection while the downloaded edition is older, a failed route-data
request can fall back to a full navigation into the coherent older edition.

All 604 page URLs, the index, its search/navigation and saved-page controls work
without a server. Old chapter/ayah document URLs use a cached small resolver
which preserves their query or fragment and resolves through the validated
offline ayah map. No ayah or page is guessed. Online lookup routes retain their
normal server behaviour. API requests, external URLs and writes are untouched.

Without a complete edition, failed navigations retain the connection notice.
The small notice/icon cache is installed automatically; the corpus is opt-in.
The worker contains no third-party code and uses the same-origin assets only.

## Verification

Worker tests execute the actual script with a cache/network harness. They cover
every page, JSON file and font after a simulated cold worker restart; query/HEAD
handling; mismatched build IDs; interrupted/corrupt downloads; resume; missing
files; quota exhaustion; pause; removal; and atomic replacement. A separate test
checks legacy ayah query/fragment precedence and missing references.

All 68 tests, type checking, lint and the production build pass. The generated
inventory has 1,851 resources, approximately 112.2 MiB (113 MB displayed). An
HTTP check fetched every resource and verified its exact size and fingerprint,
including all 605 self-hosted fonts. Dynamic-route chunk filenames are URL
encoded to match browser requests, with compatible cache lookup for literal
names. The regression suite covers both forms.

The production browser upgraded from the old fallback-only worker through the
explicit Update app action, completed the full download, then removed and
re-downloaded it while preserving the original Page 3 reading place. With all
app tabs closed and the production server stopped, a fresh tab opened page 604
with correct Arabic typography, turned to page 603, and resolved `/2#ayah-255`
to page 42 and its ayah anchor. Index search, page jump back to page 3, and the
ready status also worked offline. The mobile 390 × 844 layout has no horizontal
document overflow. The production preview was restarted afterwards.

These are browser/runtime and structural checks, not independent religious or
full-edition visual review. Native installation, OS storage eviction and mobile
background suspension still need physical-device coverage.

## References

- [MDN CacheStorage](https://developer.mozilla.org/en-US/docs/Web/API/CacheStorage)
- [MDN persistent storage](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist)
- [MDN service worker messages](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/message_event)
