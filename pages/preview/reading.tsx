import axiosInstance from '@/api'
import { Chapter, ChapterByVerse } from '@/schema/interfaces'
import type { GetStaticProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import styles from '@/styles/reading-preview.module.css'

type PreviewVerse = Pick<
  ChapterByVerse['verses'][number],
  'verse_key' | 'verse_number' | 'text_uthmani'
>

type PreviewPage = {
  number: number
  chapterName: string
  heading: string | null
  basmallah: string | null
  verses: PreviewVerse[]
}

type ReadingPreviewProps = { pages: PreviewPage[] }

const arabicNumber = (number: number) => number.toLocaleString('ar-u-nu-arab')

export default function ReadingPreview({ pages }: ReadingPreviewProps) {
  const [pageIndex, setPageIndex] = useState(0)
  const menuRef = useRef<HTMLDialogElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const page = pages[pageIndex]

  const turnTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= pages.length) return
      setPageIndex(index)
      window.scrollTo({ top: 0, behavior: 'auto' })
    },
    [pages.length],
  )

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        menuRef.current?.open ||
        target?.closest('input, textarea, select, button, a, [contenteditable]')
      ) {
        return
      }

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        turnTo(pageIndex + (event.key === 'ArrowLeft' ? 1 : -1))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pageIndex, turnTo])

  return (
    <>
      <Head>
        <title>Reading composition preview | Digital Mushaf</title>
        <meta name="robots" content="noindex,nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <main className={styles.canvas}>
        <div className={styles.reader}>
          <header className={styles.toolbar}>
            <button
              ref={menuButtonRef}
              type="button"
              aria-haspopup="dialog"
              aria-controls="reading-preview-menu"
              className={styles.menuButton}
              onClick={() => menuRef.current?.showModal()}
            >
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                <path d="M3 6h14M3 10h14M3 14h14" />
              </svg>
              Menu
            </button>
          </header>

          <article
            className={`${styles.paper} ${page.number === 1 ? styles.opening : ''}`}
            aria-label={`${page.chapterName}, sample page ${page.number}`}
            lang="ar"
            dir="rtl"
          >
            {page.heading && <h1 className={styles.heading}>{page.heading}</h1>}
            {page.basmallah && <p className={styles.basmallah}>{page.basmallah}</p>}
            <p className={styles.text}>
              {page.verses.map((verse) => (
                <span key={verse.verse_key} id={`preview-ayah-${verse.verse_key}`}>
                  {verse.text_uthmani}
                  <span className={styles.ayahNumber}>
                    <span className="sr-only">الآية </span>
                    {arabicNumber(verse.verse_number)}
                  </span>{' '}
                </span>
              ))}
            </p>
          </article>

          <nav className={styles.navigation} aria-label="Sample pages">
            <button
              type="button"
              className={styles.turnButton}
              disabled={pageIndex === pages.length - 1}
              onClick={() => turnTo(pageIndex + 1)}
              aria-keyshortcuts="ArrowLeft"
            >
              <span aria-hidden="true">←</span> Next
            </button>
            <span className={styles.pageNumber} aria-live="polite" aria-atomic="true">
              <span className="sr-only">Page </span>
              {page.number}
            </span>
            <button
              type="button"
              className={styles.turnButton}
              disabled={pageIndex === 0}
              onClick={() => turnTo(pageIndex - 1)}
              aria-keyshortcuts="ArrowRight"
            >
              Previous <span aria-hidden="true">→</span>
            </button>
          </nav>
        </div>
      </main>

      <dialog
        ref={menuRef}
        id="reading-preview-menu"
        className={styles.menu}
        aria-labelledby="reading-preview-menu-title"
        aria-describedby="reading-preview-note"
        onClose={() => menuButtonRef.current?.focus({ preventScroll: true })}
        onClick={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect()
          if (
            event.target === event.currentTarget &&
            (event.clientX < bounds.left ||
              event.clientX > bounds.right ||
              event.clientY < bounds.top ||
              event.clientY > bounds.bottom)
          ) {
            menuRef.current?.close()
          }
        }}
      >
        <div className={styles.menuHeader}>
          <h2 id="reading-preview-menu-title">Menu</h2>
          <button type="button" onClick={() => menuRef.current?.close()}>
            Close
          </button>
        </div>
        <nav aria-label="Preview contents" className={styles.contents}>
          <h3>Preview pages</h3>
          {pages.map((sample, index) => (
            <button
              key={sample.number}
              type="button"
              aria-current={pageIndex === index ? 'page' : undefined}
              onClick={() => {
                turnTo(index)
                menuRef.current?.close()
              }}
            >
              <span>{sample.chapterName}</span>
              <span>Page {sample.number}</span>
            </button>
          ))}
        </nav>
        <div className={styles.previewNote}>
          <h3>Reading composition preview</h3>
          <p id="reading-preview-note">
            Three sample pages using the current reader’s unmodified text. Lines
            reflow in this layout study; a verified physical-edition layout comes
            next. Progress and saved places are unchanged.
          </p>
          <Link href="/">Return to the current reader <span aria-hidden="true">↗</span></Link>
          <Link href="/preview/typography">Compare source typography <span aria-hidden="true">↗</span></Link>
          <Link href="/preview/reader">Open the reader <span aria-hidden="true">↗</span></Link>
        </div>
      </dialog>
    </>
  )
}

export const getStaticProps: GetStaticProps<ReadingPreviewProps> = async () => {
  // Keep the composition study out of production until the reader is validated.
  if (process.env.NODE_ENV !== 'development') return { notFound: true }

  const [chapterResponse, openingResponse, baqarahResponse] = await Promise.all([
    axiosInstance.get<{ chapters: Chapter[] }>('/chapters'),
    axiosInstance.get<ChapterByVerse>(
      '/verses/by_chapter/1/?fields=text_uthmani&page=1&per_page=all',
    ),
    axiosInstance.get<ChapterByVerse>(
      '/verses/by_chapter/2/?fields=text_uthmani&page=1&per_page=all',
    ),
  ])

  const verses = [...openingResponse.data.verses, ...baqarahResponse.data.verses]
  const pages = [1, 2, 3].map((number): PreviewPage => {
    const pageVerses = verses.filter((verse) => verse.page_number === number)
    const firstVerse = pageVerses[0]
    const chapter = chapterResponse.data.chapters.find(
      (item) => item.id === Number(firstVerse?.verse_key.split(':')[0]),
    )

    if (!chapter || !pageVerses.length || pageVerses.some((verse) => !verse.text_uthmani)) {
      throw new Error(`Reading preview is missing source text for sample page ${number}`)
    }

    return {
      number,
      chapterName: chapter.name_complex,
      heading: firstVerse.verse_number === 1 ? chapter.name_arabic : null,
      basmallah:
        chapter.bismillah_pre && firstVerse.verse_number === 1
          ? openingResponse.data.verses[0].text_uthmani
          : null,
      verses: pageVerses.map(({ verse_key, verse_number, text_uthmani }) => ({
        verse_key,
        verse_number,
        text_uthmani,
      })),
    }
  })

  return { props: { pages } }
}
