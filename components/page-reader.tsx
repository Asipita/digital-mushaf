import { Seo } from './seo'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Touch as ReactTouch, TouchEvent } from 'react'
import { MushafProofPage } from './mushaf-proof-page'
import { prepareMushafFonts, prepareMushafPageFonts } from '@/lib/mushaf-fonts'
import type { ProofPage } from '@/lib/typography-proof'
import { defaultReaderState, lastPageNumber, loadReaderState, ReaderState, ReadingPlace, saveReaderState } from '@/lib/reader-state'
import { beginPageSwipe, finishPageSwipe, movePageSwipe, pageSwipeOffset, PageSwipe, PageSwipeContext, SwipePoint } from '@/lib/page-swipe'
import composition from '@/styles/reading-preview.module.css'
import pageStyles from '@/styles/mushaf-proof.module.css'
import styles from '@/styles/page-reader.module.css'

export type PageReaderProps = { page: ProofPage | null; pageNumber: number }
type View = { page: ProofPage }

export function PageReader({ page, pageNumber }: PageReaderProps) {
  const router = useRouter()
  const [view, setView] = useState<View | null>(null)
  const [state, setState] = useState<ReaderState>(defaultReaderState)
  const [hydrated, setHydrated] = useState(false)
  const [storageAvailable, setStorageAvailable] = useState(true)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [toolsOpen, setToolsOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [browserZoomed, setBrowserZoomed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const menuRef = useRef<HTMLDialogElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const stateRef = useRef(state)
  const viewRef = useRef(view)
  viewRef.current = view
  const readyPageRef = useRef<number | null>(null)
  const placesRef = useRef(new Map<number, ReadingPlace>())
  const storageRef = useRef<Storage | null>(null)
  const navigationRef = useRef(0)
  const pageTurnFocusRef = useRef<HTMLButtonElement | null>(null)
  const swipeSurfaceRef = useRef<HTMLDivElement>(null)
  const swipePaperRef = useRef<HTMLDivElement>(null)
  const swipeRef = useRef<{ identifier: number; path: PageSwipe } | null>(null)
  const swipeDirectionRef = useRef(0)
  const swipeAnimationRef = useRef<Animation | null>(null)
  const reducedMotionRef = useRef(false)
  const current = view?.page.number ?? pageNumber

  const resetSwipe = useCallback(() => {
    swipeRef.current = null
    const paper = swipePaperRef.current
    if (paper) {
      paper.dataset.dragging = 'false'
      paper.style.setProperty('--swipe-offset', '0px')
    }
  }, [])

  useEffect(() => {
    swipeRef.current = null
    if (!swipeDirectionRef.current) resetSwipe()
  }, [current, busy, toolsOpen, browserZoomed, state.settings.magnification, resetSwipe])

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => setBrowserZoomed(viewport.scale > 1.01)
    update()
    viewport.addEventListener('resize', update)
    return () => viewport.removeEventListener('resize', update)
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => { reducedMotionRef.current = media.matches; if (media.matches) { swipeAnimationRef.current?.cancel(); resetSwipe() } }
    update()
    media.addEventListener('change', update)
    return () => { media.removeEventListener('change', update); swipeAnimationRef.current?.cancel() }
  }, [resetSwipe])

  useEffect(() => {
    if (busy || !view) return
    // Next caches both the static route and its JSON. Fonts start independently,
    // so neither request waits for the other and failures remain retryable.
    const neighbors = [view.page.number + 1, view.page.number - 1].filter((number) => number >= 1 && number <= lastPageNumber)
    neighbors.forEach((number) => {
      void Promise.allSettled([router.prefetch(`/page/${number}`), prepareMushafPageFonts(number)])
    })
  }, [busy, view, router])

  const persist = useCallback((next: ReaderState, render = false) => {
    stateRef.current = next
    if (render) setState(next)
    if (storageRef.current) setStorageAvailable(saveReaderState(storageRef.current, next))
  }, [])

  const rememberPlace = useCallback(() => {
    const active = viewRef.current
    if (!active || readyPageRef.current !== active.page.number) return
    const viewport = document.querySelector<HTMLElement>('[data-page-viewport]')
    const place = { page: active.page.number, scrollY: window.scrollY, scrollX: viewport?.scrollLeft ?? 0 }
    placesRef.current.set(place.page, place)
    persist({ ...stateRef.current, progress: place })
  }, [persist])

  useEffect(() => {
    const previous = document.documentElement.style.scrollBehavior
    document.documentElement.style.scrollBehavior = 'auto'
    return () => { document.documentElement.style.scrollBehavior = previous }
  }, [])

  useEffect(() => {
    try {
      storageRef.current = window.localStorage
      const loaded = loadReaderState(storageRef.current)
      stateRef.current = loaded.state
      setState(loaded.state)
      if (loaded.state.progress) placesRef.current.set(loaded.state.progress.page, loaded.state.progress)
    } catch {
      setStorageAvailable(false)
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    const update = () => setIsMobile(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!toolsOpen) return
    if (isMobile) menuRef.current?.showModal()
    else panelRef.current?.focus({ preventScroll: true })
  }, [isMobile, toolsOpen])

  useEffect(() => {
    let cancelled = false
    setBusy(true)
    setError('')
    if (!page) {
      setError(`Page ${pageNumber} could not load.`)
      setBusy(false)
      return
    }
    prepareMushafFonts(page).then(() => {
      if (cancelled) return
      readyPageRef.current = null
      setView({ page })
    }).catch(() => {
      if (!cancelled) {
        swipeDirectionRef.current = 0
        resetSwipe()
        setError(`The font for page ${pageNumber} could not load.`)
        setBusy(false)
      }
    })
    return () => { cancelled = true }
  }, [page, pageNumber, attempt, resetSwipe])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const scroll = () => { clearTimeout(timer); timer = setTimeout(rememberPlace, 180) }
    const visibility = () => { if (document.visibilityState === 'hidden') rememberPlace() }
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('pagehide', rememberPlace)
    document.addEventListener('visibilitychange', visibility)
    router.events.on('routeChangeStart', rememberPlace)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('pagehide', rememberPlace)
      document.removeEventListener('visibilitychange', visibility)
      router.events.off('routeChangeStart', rememberPlace)
    }
  }, [rememberPlace, router.events])

  const closeTools = useCallback(() => {
    setToolsOpen(false)
    menuRef.current?.close()
    menuButtonRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (busy) return
    const button = pageTurnFocusRef.current
    pageTurnFocusRef.current = null
    // Page turns temporarily disable both controls. Restore their focus once
    // enabled, unless the reader deliberately focused something else meanwhile.
    if (button?.isConnected && !button.disabled && (document.activeElement === document.body || document.activeElement === button)) {
      button.focus({ preventScroll: true })
    }
  }, [busy])

  const goTo = useCallback(async (destination: number) => {
    if (destination < 1 || destination > lastPageNumber) return
    rememberPlace()
    placesRef.current.delete(destination)
    const focused = document.activeElement
    pageTurnFocusRef.current = focused instanceof HTMLButtonElement && focused.matches('[data-page-turn]') ? focused : null
    setBusy(true)
    setError('')
    const navigation = ++navigationRef.current
    try {
      const changed = await router.push(`/page/${destination}`, undefined, { scroll: false })
      if (!changed && navigation === navigationRef.current) {
        swipeDirectionRef.current = 0
        resetSwipe()
        setBusy(false)
      }
    }
    catch (failure) {
      if (navigation === navigationRef.current) {
        swipeDirectionRef.current = 0
        resetSwipe()
        if (!(failure && typeof failure === 'object' && 'cancelled' in failure && failure.cancelled)) setError(`Page ${destination} could not load.`)
        setBusy(false)
      }
    }
  }, [rememberPlace, router, resetSwipe])

  const swipeContext = (touches: number): PageSwipeContext => {
    const viewport = swipeSurfaceRef.current?.querySelector<HTMLElement>('[data-page-viewport]')
    return {
      enabled: !busy && !toolsOpen && readyPageRef.current === current,
      page: current,
      width: document.documentElement.clientWidth,
      scrollY: window.scrollY,
      touches,
      magnification: stateRef.current.settings.magnification,
      viewportScale: window.visualViewport?.scale ?? 1,
      hasSelection: window.getSelection()?.isCollapsed === false,
      horizontalOverflow: !!viewport && viewport.scrollWidth > viewport.clientWidth + 1,
    }
  }

  const touchPoint = (touch: ReactTouch, time: number): SwipePoint => ({ x: touch.clientX, y: touch.clientY, time })

  const startSwipe = (event: TouchEvent<HTMLDivElement>) => {
    resetSwipe()
    swipeAnimationRef.current?.cancel()
    if ((event.target as HTMLElement).closest('button, a, input, textarea, select, [contenteditable]')) return
    const touch = event.touches[0]
    if (!touch) return
    const path = beginPageSwipe(touchPoint(touch, event.timeStamp), swipeContext(event.touches.length))
    if (path) {
      swipeRef.current = { identifier: touch.identifier, path }
      if (swipePaperRef.current) swipePaperRef.current.dataset.dragging = 'true'
    }
  }

  const moveSwipe = (event: TouchEvent<HTMLDivElement>) => {
    const active = swipeRef.current
    if (!active) return
    const touch = Array.from(event.touches).find((item) => item.identifier === active.identifier)
    const context = swipeContext(event.touches.length)
    const path = touch ? movePageSwipe(active.path, touchPoint(touch, event.timeStamp), context) : null
    if (!path || !touch) { resetSwipe(); return }
    swipeRef.current = { identifier: active.identifier, path }
    const offset = pageSwipeOffset(path, touchPoint(touch, event.timeStamp), context)
    if (!reducedMotionRef.current) swipePaperRef.current?.style.setProperty('--swipe-offset', `${offset}px`)
  }

  const endSwipe = (event: TouchEvent<HTMLDivElement>) => {
    const active = swipeRef.current
    swipeRef.current = null
    if (!active) return
    const touch = Array.from(event.changedTouches).find((item) => item.identifier === active.identifier)
    if (!touch) { resetSwipe(); return }
    const destination = finishPageSwipe(active.path, touchPoint(touch, event.timeStamp), swipeContext(event.touches.length))
    if (destination !== null) {
      swipeDirectionRef.current = Math.sign(destination - current)
      if (swipePaperRef.current) swipePaperRef.current.dataset.dragging = 'false'
      void goTo(destination)
    } else resetSwipe()
  }

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const interactive = target?.closest('button, a, input, textarea, select, [contenteditable]')
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || busy || (isMobile && toolsOpen) || target?.closest('#page-reader-tools') || (interactive && !interactive.matches('[data-page-turn]'))) return
      if (event.key === 'ArrowLeft' && current < lastPageNumber) { event.preventDefault(); void goTo(current + 1) }
      if (event.key === 'ArrowRight' && current > 1) { event.preventDefault(); void goTo(current - 1) }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [busy, current, goTo, isMobile, toolsOpen])

  const onPageReady = useCallback(() => {
    const active = viewRef.current
    if (!active) return
    const hash = window.location.hash
    const target = /^#ayah-\d+-\d+$/.test(hash) ? document.getElementById(hash.slice(1)) : null
    const place = placesRef.current.get(active.page.number)
    const viewport = document.querySelector<HTMLElement>('[data-page-viewport]')
    if (target) target.scrollIntoView({ block: 'center', behavior: 'auto' })
    else {
      if (viewport) viewport.scrollLeft = place?.scrollX ?? 0
      window.scrollTo({ top: place?.scrollY ?? 0, behavior: 'auto' })
    }
    readyPageRef.current = active.page.number
    const direction = swipeDirectionRef.current
    swipeDirectionRef.current = 0
    resetSwipe()
    if (direction && !reducedMotionRef.current && swipePaperRef.current?.animate) {
      swipeAnimationRef.current = swipePaperRef.current.animate([
        { transform: `translate3d(${-direction * 28}px, 0, 0)`, opacity: 0.7 },
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
      ], { duration: 160, easing: 'ease-out' })
    }
    setBusy(false)
    rememberPlace()
  }, [rememberPlace, resetSwipe])

  const updateSettings = (partial: Partial<ReaderState['settings']>) => {
    persist({ ...stateRef.current, settings: { ...stateRef.current.settings, ...partial } }, true)
  }

  const tools = <>
    <div className={composition.menuHeader}>
      <h2 id="page-reader-menu-title">Options</h2>
      <button type="button" onClick={closeTools}>Close</button>
    </div>
    <div className={styles.appearance}>
      <fieldset>
        <legend>Appearance</legend>
        <div className={styles.choices}>{(['paper', 'dark'] as const).map((theme) => <button key={theme} type="button" aria-pressed={state.settings.theme === theme} onClick={() => updateSettings({ theme })}>{theme === 'paper' ? 'Paper' : 'Dark'}</button>)}</div>
      </fieldset>
      <label htmlFor="reader-magnification">Page size · {Math.round(state.settings.magnification * 100)}%<input id="reader-magnification" type="range" min="1" max="2" step="0.25" value={state.settings.magnification} onChange={(event) => updateSettings({ magnification: Number(event.target.value) })} /></label>
      {!storageAvailable && <p className={styles.storageNotice}>Storage is unavailable. Appearance changes will last for this visit only.</p>}
    </div>
  </>

  return (
    <>
      <Seo title={`Page ${current}`} path={`/page/${current}`} description={`Read page ${current} of the Quran in the Madani Hafs mushaf.`} type="article" noIndex={!page} />
      <main className={`${composition.canvas} ${styles.canvas}`} data-appearance={state.settings.theme}>
        <div className={`${styles.layout} ${toolsOpen && !isMobile ? styles.withTools : ''}`}>
        <div className={`${composition.reader} ${pageStyles.reader}`}>
          <header className={`${composition.toolbar} ${styles.toolbar}`}>
            <Link href="/" className={composition.menuButton} onClick={rememberPlace}>← Index</Link>
            <button ref={menuButtonRef} type="button" aria-haspopup={isMobile ? 'dialog' : undefined} aria-expanded={toolsOpen} aria-controls="page-reader-tools" className={composition.menuButton} onClick={() => { if (toolsOpen) closeTools(); else setToolsOpen(true) }}>
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h14" /></svg>
              Options
            </button>
          </header>
          {busy && <p role="status" className="sr-only">Opening page {pageNumber}…</p>}
          {error && <div role="alert" className={styles.notice}><p>{error}{view ? ` You are still on page ${view.page.number}.` : ''}</p><button type="button" onClick={() => { if (page) setAttempt((value) => value + 1); else void router.replace(router.asPath, undefined, { scroll: false }) }}>Retry</button></div>}
          <div ref={swipeSurfaceRef} className={styles.swipeSurface} data-swipe-enabled={state.settings.magnification === 1 && !browserZoomed} onTouchStart={startSwipe} onTouchMove={moveSwipe} onTouchEnd={endSwipe} onTouchCancel={resetSwipe}>
            <div ref={swipePaperRef} className={styles.swipePaper}>
            {view && hydrated ? <MushafProofPage key={view.page.number} page={view.page} magnification={state.settings.magnification} onReady={onPageReady} onHorizontalScroll={rememberPlace} /> : <div className={styles.loadingPaper}><span className="sr-only">{error ? 'Page unavailable' : 'Loading your page'}</span></div>}
            </div>
          </div>
          <nav className={composition.navigation} aria-label="Mushaf pages">
            <button type="button" data-page-turn="next" className={composition.turnButton} disabled={current === lastPageNumber || busy} onClick={() => void goTo(current + 1)} aria-keyshortcuts="ArrowLeft"><span aria-hidden="true">←</span> Next</button>
            <span className={composition.pageNumber} aria-live="polite" aria-atomic="true"><span className="sr-only">Page </span>{current}</span>
            <button type="button" data-page-turn="previous" className={composition.turnButton} disabled={current === 1 || busy} onClick={() => void goTo(current - 1)} aria-keyshortcuts="ArrowRight">Previous <span aria-hidden="true">→</span></button>
          </nav>
        </div>
        {!isMobile && toolsOpen && <aside ref={panelRef} tabIndex={-1} id="page-reader-tools" className={`${styles.panel} ${styles.inlinePanel}`} data-appearance={state.settings.theme} aria-labelledby="page-reader-menu-title">{tools}</aside>}
        </div>
      </main>
      {isMobile && <dialog ref={menuRef} id="page-reader-tools" className={`${composition.menu} ${styles.panel}`} data-appearance={state.settings.theme} aria-labelledby="page-reader-menu-title" onClose={closeTools}>
        {tools}
      </dialog>}
    </>
  )
}
