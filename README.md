# Digital Mushaf

An existing Next.js Pages Router Quran reader. The redesign goal is to make
opening the app feel like opening a physical mushaf: open, read, turn a page,
and return to your place.

The homepage is a compact surah index with page numbers and Continue reading.
Search, page navigation and saved places expand inline from labelled icons.
Saved pages can be marked and removed there. It never redirects into reading
automatically.
Direct page URLs run from `/page/1` to `/page/604`. It includes continuous page
turning, magnification and paper/dark appearance. Reader Options contains only
appearance and page size; navigation and saved places live on the index.
Options opens beside the page on desktop; a compact modal is used only below 768px.
Every reading page has an Index link back home.
At normal page size, touch swipes turn pages: right advances and left returns.
Zoomed pages keep native panning; vertical scrolling and pinch zoom remain native.
The page routes are enabled in development and production. Existing surah URLs
and ayah links resolve into the new reader. `/preview/reader` redirects home.

- [Active redesign plan](docs/redesign-plan.md)
- [Reader implementation and verification](docs/reader-implementation.md)
- [Reading composition preview and limitations](docs/reading-composition.md)
- [Typography source decision and verification](docs/typography-proof.md)

The previous redesign and its source checklist have been abandoned and moved to
`docs/archive/` for historical reference. Their edition, source selections and
architecture are not requirements for the new plan. The existing `lib/mushaf/`
modules and structural tests belong to that preparatory work; they do not contain
or validate a complete Quran dataset and are not integrated into the reader.

Use pnpm, matching the existing lockfile:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Validation commands:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Development output lives in `.next-dev`; production build/start use `.next`.
This keeps a running development server from overwriting production assets.

The tests compile with the existing TypeScript dependency and run with Node's
built-in test runner (Node 18 or newer). Fixtures contain structural test tokens,
not Quran content. The reader has been checked in desktop and mobile
browser viewports, with representative source/scan comparisons. Full-edition
visual review, assistive-technology coverage and content-source hardening remain
open. The reader uses live QCF V2 data and runtime page fonts; reading needs
network access to the configured Quran API and Quran Foundation font CDN.
Authenticated source integration and any retained-data distribution policy
remain follow-up work.

## Configuration

Copy `.env.sample` to `.env.local` if you need to override the existing Quran API
URL. `NEXT_PUBLIC_SITE_URL` controls canonical and social URLs; its default is
`https://digital-mushaf.vercel.app`.

The homepage reads progress to offer Continue reading; it stays on the index
until a destination is selected. Explicit page and ayah destinations take
precedence. `/page/1` through
`/page/604` use fresh server-side content. Surah URLs (`/1` through `/114`)
preserve old `#ayah-N` fragments through a source-backed `/locate` lookup.
The composition and typography proof routes remain development-only.

Social previews use the checked-in 1200 × 630, opaque 8-bit PNG at
`public/og-image.png`. The artwork keeps the name and short description centered
for cropped previews. Edit `public/og-image.svg`, then run
`python3 scripts/generate-social-preview.py` with Python 3 and ImageMagick.
The exporter uses Georgia/Arial on macOS; other systems can set
`SOCIAL_SERIF_FONT` and `SOCIAL_SANS_FONT` to font-file paths. Bump the image's
`?v=` in `components/seo.tsx` after replacing it so crawlers see a fresh image URL.
Open Graph and X card metadata are included in server-rendered page HTML.

## Installable app

The manifest opens the index in a standalone window. Installation is available
through supporting browsers; the index's About section provides an install
button when the browser offers a prompt, plus menu instructions otherwise.
HTTPS is required outside localhost/loopback development.

Production registers `/sw.js` after loading. It retains only the connection
notice and its static assets. Failed document navigation shows an offline page
with Retry; reconnecting retries the original destination. Quran pages, API
responses, Next.js bundles/data and Quran fonts are not stored by this worker.
Full offline reading remains future work. Existing reading state stays in its
current storage keys.

Test using `pnpm build` and `pnpm start`; worker registration is disabled in
development. See [PWA implementation and checks](docs/pwa.md). Development and
production output directories remain separate.
