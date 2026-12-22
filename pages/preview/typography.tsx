import axiosInstance from '@/api'
import { MushafProofPage } from '@/components/mushaf-proof-page'
import { buildProofPage, ProofPage, proofSamples } from '@/lib/typography-proof'
import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useRef, useState } from 'react'
import styles from '@/styles/reading-preview.module.css'
import proofStyles from '@/styles/mushaf-proof.module.css'

type Props = { page: ProofPage | null; pageNumber: number }
const href = (number: number) => `/preview/typography?page=${number}`

export default function TypographyProof({ page, pageNumber }: Props) {
  const router = useRouter()
  const menuRef = useRef<HTMLDialogElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const [magnification, setMagnification] = useState(1)
  const index = proofSamples.findIndex((sample) => sample.number === pageNumber)
  const next = proofSamples[index + 1]
  const previous = proofSamples[index - 1]

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || menuRef.current?.open || target?.closest('input, textarea, select, button, a, [contenteditable]')) return
      const destination = event.key === 'ArrowLeft' ? next : event.key === 'ArrowRight' ? previous : null
      if (destination) {
        event.preventDefault()
        void router.push(href(destination.number))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [next, previous, router])

  return (
    <>
      <Head>
        <title>Typography proof | Digital Mushaf</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <main className={styles.canvas}>
        <div className={`${styles.reader} ${proofStyles.reader}`}>
          <header className={styles.toolbar}>
            <button ref={menuButtonRef} type="button" aria-haspopup="dialog" aria-controls="typography-menu" className={styles.menuButton} onClick={() => menuRef.current?.showModal()}>
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h14" /></svg>
              Menu
            </button>
          </header>
          {page ? <MushafProofPage key={pageNumber} page={page} magnification={magnification} /> : (
            <section className={styles.paper} aria-label="Page unavailable">
              <p role="alert">This sample’s source data could not be verified. The page has not been rendered.</p>
              <button type="button" className={styles.menuButton} onClick={() => router.reload()}>Retry page</button>
            </section>
          )}
          <nav className={styles.navigation} aria-label="Typography samples">
            {next ? <Link href={href(next.number)} prefetch={false} className={styles.turnButton} aria-label={`Next sample, page ${next.number}`}><span aria-hidden="true">←</span> Next sample</Link> : <button type="button" disabled className={styles.turnButton}>← Next sample</button>}
            <span className={styles.pageNumber} aria-live="polite" aria-atomic="true"><span className="sr-only">Page </span>{pageNumber}</span>
            {previous ? <Link href={href(previous.number)} prefetch={false} className={styles.turnButton} aria-label={`Previous sample, page ${previous.number}`}>Previous <span aria-hidden="true">→</span></Link> : <button type="button" disabled className={styles.turnButton}>Previous →</button>}
          </nav>
        </div>
      </main>
      <dialog ref={menuRef} id="typography-menu" className={styles.menu} aria-labelledby="typography-menu-title" onClose={() => menuButtonRef.current?.focus({ preventScroll: true })}>
        <div className={styles.menuHeader}>
          <h2 id="typography-menu-title">Menu</h2>
          <button type="button" onClick={() => menuRef.current?.close()}>Close</button>
        </div>
        <nav aria-label="Typography samples" className={styles.contents}>
          <h3>Typography samples</h3>
          {proofSamples.map((sample) => (
            <button key={sample.number} type="button" aria-current={pageNumber === sample.number ? 'page' : undefined} onClick={() => { menuRef.current?.close(); void router.push(href(sample.number)) }}>
              <span>{sample.label}</span><span>Page {sample.number}</span>
            </button>
          ))}
        </nav>
        <div className={styles.previewNote}>
          <label htmlFor="proof-page-size">Page size · {Math.round(magnification * 100)}%</label>
          <input id="proof-page-size" type="range" min="1" max="2" step="0.25" value={magnification} onChange={(event) => setMagnification(Number(event.target.value))} className="mt-3 block w-full" />
        </div>
        <div className={styles.previewNote}>
          <h3>QCF V2 · 1421H Madani Hafs</h3>
          <p>A seven-page source proof. An-Nisā’s title follows the reference scan above page 77. Full-edition visual verification remains open.</p>
          <p>Quran text and fonts provided by <a href="https://quran.foundation/" target="_blank" rel="noreferrer">Quran Foundation</a>. Layout comparison: <a href="https://qul.tarteel.ai/mushaf_layouts/1" target="_blank" rel="noreferrer">QUL / Tarteel</a>. Calligraphy by King Fahd Glorious Quran Printing Complex.</p>
          <Link href="/preview/reading">Reading composition <span aria-hidden="true">↗</span></Link>
          <Link href="/preview/reader">Open the reader <span aria-hidden="true">↗</span></Link>
        </div>
      </dialog>
    </>
  )
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ query, res }) => {
  if (process.env.NODE_ENV !== 'development') return { notFound: true }
  res.setHeader('Cache-Control', 'no-store')
  const value = query.page ?? '1'
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return { notFound: true }
  const pageNumber = Number(value)
  if (!proofSamples.some((sample) => sample.number === pageNumber)) return { notFound: true }

  try {
    const options = { timeout: 20000, headers: { 'User-Agent': 'Digital-Mushaf-source-review' } }
    const pageRequest = (number: number) => axiosInstance.get<unknown>(
      `/verses/by_page/${number}?mushaf=1&words=true&word_fields=code_v2,text_qpc_hafs,v2_page,line_v2&per_page=50`, options,
    )
    const current = pageRequest(pageNumber)
    const [source, chapters, opening] = await Promise.all([
      current,
      axiosInstance.get<unknown>('/chapters', options),
      pageNumber === 1 ? current : pageRequest(1),
    ])
    return { props: { page: buildProofPage(pageNumber, source.data, chapters.data, opening.data), pageNumber } }
  } catch {
    return { props: { page: null, pageNumber } }
  }
}
