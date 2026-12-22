import type { ProofPage } from '@/lib/typography-proof'
import { useEffect, useRef, useState } from 'react'
import styles from '@/styles/mushaf-proof.module.css'

const fontOrigin = 'https://verses.quran.foundation/fonts/quran'
const loadedFonts = new Map<string, Promise<void>>()

function loadFont(family: string, url: string) {
  let request = loadedFonts.get(family)
  if (!request) {
    request = new FontFace(family, `url("${url}")`).load().then((font) => {
      document.fonts.add(font)
    }).catch((error) => {
      loadedFonts.delete(family)
      throw error
    })
    loadedFonts.set(family, request)
  }
  return request
}

export function prepareMushafFonts(page: ProofPage): Promise<void[]> {
  const requests = [loadFont(`MushafProofV2P${page.number}`, `${fontOrigin}/hafs/v2/woff2/p${page.number}.woff2`)]
  if (page.currentSurah || page.header || page.lines.some((line) => line.kind === 'surah')) requests.push(loadFont('MushafProofSurahNames', `${fontOrigin}/surah-names/v1/sura_names.woff2`))
  if (page.lines.some((line) => line.kind === 'basmallah')) requests.push(loadFont('MushafProofV2P1', `${fontOrigin}/hafs/v2/woff2/p1.woff2`))
  return Promise.all(requests)
}

export function MushafProofPage({ page, magnification, onReady, onHorizontalScroll }: { page: ProofPage; magnification: number; onReady?: () => void; onHorizontalScroll?: (value: number) => void }) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [fontSize, setFontSize] = useState(30)
  const family = `MushafProofV2P${page.number}`
  const firstLine = page.lines[0]
  const openingTitle = firstLine?.kind === 'surah' && firstLine.chapter === page.currentSurah?.chapter
  const header = page.header ?? (!openingTitle ? page.currentSurah : undefined)
  const readyRef = useRef(onReady)
  const announcedRef = useRef(false)
  readyRef.current = onReady
  const scale = width / 600 * magnification
  const ayahAnchors = new Map<string, string>()
  page.lines.forEach((line) => {
    if (line.kind === 'ayah') line.words.forEach((word) => {
      const reference = word.location.split(':').slice(0, 2).join('-')
      if (!ayahAnchors.has(reference)) ayahAnchors.set(reference, word.location)
    })
  })

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const observer = new ResizeObserver(() => setWidth(viewport.clientWidth))
    observer.observe(viewport)
    setWidth(viewport.clientWidth)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    announcedRef.current = false
    setStatus('loading')
    prepareMushafFonts(page).then(() => {
      if (cancelled || !sheetRef.current) return
      // One size for the whole page. Only inter-word space justifies a line.
      // No word stretching, letter spacing, wrapping or per-line resizing.
      const rows = sheetRef.current.querySelectorAll<HTMLElement>('[data-ayah-line]')
      const context = document.createElement('canvas').getContext('2d')
      if (!context) throw new Error('Font measurement unavailable')
      context.font = `30px "${family}"`
      let pageFontSize = 32
      rows.forEach((row) => {
        const spans = Array.from(row.querySelectorAll<HTMLElement>('[data-unicode]'))
        const natural = spans.reduce((sum, span) => sum + context.measureText(span.textContent ?? '').width, 0)
        const gap = row.classList.contains(styles.centered) ? 7 : 5
        pageFontSize = Math.min(pageFontSize, 30 * (528 - Math.max(0, spans.length - 1) * gap) / Math.max(1, natural))
      })
      setFontSize(pageFontSize)
      setStatus('ready')
    }).catch(() => { if (!cancelled) setStatus('error') })
    return () => { cancelled = true }
  }, [attempt, family, page])

  // Restore scroll only after React has committed the scaled canvas dimensions.
  // A font promise can resolve before that layout exists on a reload.
  useEffect(() => {
    if (status !== 'ready' || width <= 0 || announcedRef.current) return
    const frame = requestAnimationFrame(() => {
      announcedRef.current = true
      readyRef.current?.()
    })
    return () => cancelAnimationFrame(frame)
  }, [status, width])

  useEffect(() => {
    const copyUnicode = (event: ClipboardEvent) => {
      const selection = window.getSelection()
      const sheet = sheetRef.current
      if (!selection || selection.isCollapsed || !selection.rangeCount || !sheet) return
      const range = selection.getRangeAt(0)
      const selected = Array.from(sheet.querySelectorAll<HTMLElement>('[data-unicode]'))
        .filter((element) => range.intersectsNode(element))
      if (!selected.length) return
      event.preventDefault()
      event.clipboardData?.setData('text/plain', selected.map((element) => element.dataset.unicode).join(' '))
    }
    document.addEventListener('copy', copyUnicode)
    return () => document.removeEventListener('copy', copyUnicode)
  }, [])

  return (
    <article aria-label={`Mushaf page ${page.number}`} className={styles.page}>
      <div className="sr-only" lang="ar" dir="rtl">
        {header && <h2>{header.unicode}</h2>}
        {page.lines.map((line) => (
          <p key={line.number}>
            {line.kind === 'ayah' ? line.words.map((word) => word.unicode).join(' ') : line.kind === 'surah' ? line.unicode : line.unicode.join(' ')}
          </p>
        ))}
      </div>
      <div ref={viewportRef} data-page-viewport className={styles.viewport} aria-busy={status === 'loading'} onScroll={(event) => onHorizontalScroll?.(event.currentTarget.scrollLeft)}>
        <div className={styles.sizer} style={{ width: width * magnification, height: 840 * scale }}>
          <div
            ref={sheetRef}
            aria-hidden="true"
            lang="ar"
            dir="rtl"
            className={`${styles.sheet} ${page.lines.length === 8 ? styles.opening : ''} ${page.header ? styles.withHeader : ''}`}
            style={{ transform: `scale(${scale})`, visibility: status === 'ready' && width > 0 ? 'visible' : 'hidden', fontSize }}
          >
            {header && <div className={`${styles.heading} ${styles.pageHeader} ${!page.header ? styles.runningHeader : ''}`}><span data-current-surah={header.chapter} data-unicode={header.unicode}>{String(header.chapter).padStart(3, '0')}</span></div>}
            <div className={styles.lines} style={{ gridTemplateRows: `repeat(${page.lines.length}, 1fr)` }}>
              {page.lines.map((line) => {
                if (line.kind === 'surah') return (
                  <div key={line.number} data-line={line.number} className={styles.heading}>
                    <span data-current-surah={line === firstLine && openingTitle ? line.chapter : undefined} data-unicode={line.unicode}>{String(line.chapter).padStart(3, '0')}</span>
                  </div>
                )
                if (line.kind === 'basmallah') return (
                  <div key={line.number} data-line={line.number} className={styles.basmallah}>
                    {line.glyphs.map((code, index) => <span key={index} data-unicode={line.unicode[index]}>{code}</span>)}
                  </div>
                )
                return (
                  <div key={line.number} data-line={line.number} data-ayah-line className={`${styles.line} ${line.centered ? styles.centered : ''}`} style={{ fontFamily: family }}>
                    {line.words.map((word) => {
                      const reference = word.location.split(':').slice(0, 2).join('-')
                      return <span key={word.id} id={ayahAnchors.get(reference) === word.location ? `ayah-${reference}` : undefined} data-location={word.location} data-unicode={word.unicode}>{word.glyph}</span>
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
      {status !== 'ready' && (
        <div className={styles.status}>
          <p role="status">{status === 'loading' ? 'Loading page typography…' : 'The page font could not load.'}</p>
          {status === 'error' && <button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry font loading</button>}
        </div>
      )}
    </article>
  )
}
