import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useRef, useState } from 'react'
import { Seo } from './seo'
import { PwaInstall } from './pwa-install'
import { OfflineReading } from './offline-reading'
import type { ReaderChapter } from '@/lib/typography-proof'
import { defaultReaderState, LegacyBookmark, loadReaderState, normalizeReaderSearch, parsePage, ReaderState, saveReaderState } from '@/lib/reader-state'
import palette from '@/styles/page-reader.module.css'
import styles from '@/styles/mushaf-index.module.css'

export type MushafIndexProps = { chapters: ReaderChapter[]; unavailable: boolean }
type Utility = 'search' | 'page' | 'saved'

export function MushafIndex({ chapters, unavailable }: MushafIndexProps) {
  const router = useRouter()
  const [state, setState] = useState<ReaderState>(defaultReaderState)
  const [legacyProgress, setLegacyProgress] = useState<LegacyBookmark | null>(null)
  const [legacyBookmarks, setLegacyBookmarks] = useState<LegacyBookmark[]>([])
  const [storageAvailable, setStorageAvailable] = useState(true)
  const [utility, setUtility] = useState<Utility | null>(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState('')
  const [pageError, setPageError] = useState('')
  const [savedPage, setSavedPage] = useState('')
  const [savedError, setSavedError] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const stateRef = useRef(state)
  const storageRef = useRef<Storage | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const pageRef = useRef<HTMLInputElement>(null)
  const savedHeadingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const refresh = () => {
      try {
        storageRef.current = window.localStorage
        const loaded = loadReaderState(storageRef.current)
        stateRef.current = loaded.state
        setState(loaded.state)
        setLegacyProgress(loaded.legacyProgress)
        setLegacyBookmarks(loaded.legacyBookmarks)
      } catch { setStorageAvailable(false) }
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('storage', refresh) }
  }, [])

  useEffect(() => {
    if (utility === 'search') searchRef.current?.focus()
    if (utility === 'page') pageRef.current?.focus()
    if (utility === 'saved') savedHeadingRef.current?.focus({ preventScroll: true })
  }, [utility])

  const closeUtility = () => {
    setUtility(null)
    setQuery('')
    setPageError('')
    triggerRef.current?.focus({ preventScroll: true })
  }

  const toggleUtility = (next: Utility, trigger: HTMLButtonElement) => {
    triggerRef.current = trigger
    setUtility(utility === next ? null : next)
    setQuery('')
    setPageError('')
  }

  const updateSavedPages = (savedPages: number[]) => {
    const next = { ...stateRef.current, savedPages: Array.from(new Set(savedPages)).sort((a, b) => a - b) }
    stateRef.current = next
    setState(next)
    setStorageAvailable(storageRef.current ? saveReaderState(storageRef.current, next) : false)
  }

  const markPage = (number: number) => {
    updateSavedPages([...stateRef.current.savedPages, number])
    setSavedMessage(`Page ${number} saved.`)
  }

  const removePage = (number: number) => {
    updateSavedPages(stateRef.current.savedPages.filter((item) => item !== number))
    setSavedMessage(`Page ${number} removed.`)
    savedHeadingRef.current?.focus({ preventScroll: true })
  }

  const resume = state.progress
    ? { href: `/page/${state.progress.page}`, label: `Page ${state.progress.page}` }
    : legacyProgress
      ? { href: `/locate?surah=${legacyProgress.chapterId}&ayah=${legacyProgress.verseNumber}`, label: `${legacyProgress.chapterName} · Ayah ${legacyProgress.verseNumber}` }
      : null
  const normalized = normalizeReaderSearch(query)
  const visible = chapters.filter((chapter) => normalizeReaderSearch(`${chapter.id} ${chapter.name} ${chapter.arabic}`).includes(normalized))

  return <>
    <Seo title="Index" description="Find a surah or page, continue reading, and return to your saved places in the Quran." noIndex={unavailable} />
    <main className={`${palette.canvas} ${styles.canvas}`} data-appearance={state.settings.theme}>
      <div className={styles.index}>
        <header className={styles.heading}>
          <h1>Index</h1>
          <div className={styles.actions}>
            <button type="button" aria-label="Search surahs" title="Search surahs" aria-expanded={utility === 'search'} aria-controls="index-search" className={styles.iconButton} onClick={(event) => toggleUtility('search', event.currentTarget)}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
            </button>
            <button type="button" aria-label="Go to page" title="Go to page" aria-expanded={utility === 'page'} aria-controls="index-jump" className={styles.iconButton} onClick={(event) => toggleUtility('page', event.currentTarget)}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 13h8m-8 4h5" /></svg>
            </button>
            <button type="button" aria-label="Saved places" title="Saved places" aria-expanded={utility === 'saved'} aria-controls="index-saved" className={styles.iconButton} onClick={(event) => toggleUtility('saved', event.currentTarget)}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
            </button>
          </div>
        </header>
        <Link href={resume?.href ?? '/page/1'} prefetch={false} className={styles.continue}>
          <span>{resume ? 'Continue reading' : 'Begin reading'}</span><span>{resume?.label ?? 'Page 1'} <span aria-hidden="true">→</span></span>
        </Link>
        {utility && <div className={styles.utility} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); closeUtility() } }}>
          {utility === 'search' && <div id="index-search">
            <label className="sr-only" htmlFor="index-query">Find a surah</label>
            <input ref={searchRef} id="index-query" type="search" placeholder="Name or surah number" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>}
          {utility === 'page' && <form id="index-jump" className={styles.jump} onSubmit={(event) => { event.preventDefault(); const number = parsePage(page.trim()); if (!number) setPageError('Enter a page from 1 to 604.'); else void router.push(`/page/${number}`) }}>
            <label htmlFor="index-page">Go to page</label>
            <div><input ref={pageRef} id="index-page" inputMode="numeric" placeholder="1–604" value={page} onChange={(event) => { setPage(event.target.value); setPageError('') }} aria-describedby={pageError ? 'index-page-error' : undefined} /><button type="submit">Go <span aria-hidden="true">→</span></button></div>
            {pageError && <p id="index-page-error" role="alert">{pageError}</p>}
          </form>}
          {utility === 'saved' && <section id="index-saved" aria-labelledby="index-saved-title" className={styles.saved}>
            <h2 ref={savedHeadingRef} tabIndex={-1} id="index-saved-title">Saved places</h2>
            {state.progress && <button type="button" className={styles.markCurrent} aria-pressed={state.savedPages.includes(state.progress.page)} onClick={() => { const number = state.progress!.page; if (state.savedPages.includes(number)) removePage(number); else markPage(number) }}>{state.savedPages.includes(state.progress.page) ? 'Unmark' : 'Mark'} page {state.progress.page}</button>}
            <form className={styles.jump} onSubmit={(event) => { event.preventDefault(); const number = parsePage(savedPage.trim()); if (!number) setSavedError('Enter a page from 1 to 604.'); else { setSavedError(''); markPage(number) } }}>
              <label htmlFor="index-save-page">Mark a page</label>
              <div><input id="index-save-page" inputMode="numeric" placeholder="1–604" value={savedPage} onChange={(event) => { setSavedPage(event.target.value); setSavedError('') }} aria-describedby={savedError ? 'index-save-error' : undefined} /><button type="submit">Mark</button></div>
              {savedError && <p id="index-save-error" role="alert">{savedError}</p>}
            </form>
            {!storageAvailable && <p>Storage is unavailable. Changes may not be kept.</p>}
            {savedMessage && <p role="status">{savedMessage}</p>}
            {!state.savedPages.length && !legacyBookmarks.length && <p>No marked pages yet.</p>}
            <nav aria-label="Saved places">
              {state.savedPages.map((number) => <div key={number} className={styles.savedRow}><Link href={`/page/${number}`} prefetch={false}>Page {number}</Link><button type="button" aria-label={`Remove page ${number}`} onClick={() => removePage(number)}>Remove</button></div>)}
              {legacyBookmarks.length > 0 && <h3>Earlier ayah bookmarks</h3>}
              {legacyBookmarks.map((bookmark) => <Link key={`${bookmark.chapterId}:${bookmark.verseNumber}`} href={`/locate?surah=${bookmark.chapterId}&ayah=${bookmark.verseNumber}`} prefetch={false}>{bookmark.chapterName} · Ayah {bookmark.verseNumber}<span aria-hidden="true">→</span></Link>)}
            </nav>
          </section>}
        </div>}
        {unavailable ? <div className={styles.unavailable}><p role="alert">The surah index could not load.</p><button type="button" onClick={() => router.reload()}>Retry index</button></div> : <nav aria-label="Surah index">
          <div className={styles.columns} aria-hidden="true"><span>Surah</span><span>Page</span></div>
          <ol className={styles.surahs}>
            {visible.map((chapter) => <li key={chapter.id}><Link href={`/page/${chapter.page}`} prefetch={false}>
              <span className={styles.number}>{chapter.id}</span><span className={styles.name}>{chapter.name}<span lang="ar" dir="rtl">{chapter.arabic}</span></span><span className={styles.page}><span className="sr-only">Page </span>{chapter.page}</span>
            </Link></li>)}
          </ol>
          {!visible.length && <p className={styles.empty}>No surahs found.</p>}
        </nav>}
        <footer className={styles.footer}>
          <p>Digital Mushaf · Madani Hafs · 604 pages</p>
          <details><summary>About</summary>
            <p>Quran text and fonts provided by <a href="https://quran.foundation/" target="_blank" rel="noreferrer">Quran Foundation</a>. Layout comparison: <a href="https://qul.tarteel.ai/mushaf_layouts/1" target="_blank" rel="noreferrer">QUL / Tarteel</a>. Calligraphy by King Fahd Glorious Quran Printing Complex.</p>
            <p>Full-edition visual review is ongoing. The An-Nisā heading follows the reference scans.</p>
            <PwaInstall />
            <OfflineReading />
          </details>
        </footer>
      </div>
    </main>
  </>
}
