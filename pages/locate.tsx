import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { locateAyah } from '@/lib/reader-source'

export default function LocateError() {
  return <><Head><title>Saved place unavailable | Digital Mushaf</title><meta name="robots" content="noindex,nofollow" /></Head><main className="mx-auto max-w-md p-8"><p role="alert">This saved place could not be opened. Your original bookmark is still saved.</p><button className="my-4 min-h-[44px] underline" onClick={() => window.location.reload()}>Retry saved place</button><p><Link href="/">Return to reading</Link></p></main></>
}

export const getServerSideProps: GetServerSideProps = async ({ query, res }) => {
  res.setHeader('Cache-Control', 'no-store')
  if (typeof query.surah !== 'string' || typeof query.ayah !== 'string' || !/^[1-9]\d{0,2}$/.test(query.surah) || !/^[1-9]\d{0,2}$/.test(query.ayah)) return { notFound: true }
  const chapter = Number(query.surah)
  const ayah = Number(query.ayah)
  if (chapter > 114 || ayah > 286) return { notFound: true }
  try {
    const page = await locateAyah(chapter, ayah)
    return { redirect: { destination: `/page/${page}#ayah-${chapter}-${ayah}`, permanent: false } }
  } catch (error) {
    if (error instanceof RangeError) return { notFound: true }
    res.statusCode = 503
    return { props: {} }
  }
}
