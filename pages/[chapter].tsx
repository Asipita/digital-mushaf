import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect } from 'react'
import styles from '@/styles/reading-preview.module.css'

type Props = { chapter: number; ayah: string }

// Fragments are not sent to the server. Resolve old /2#ayah-255 links here
// before redirecting, so an explicit saved ayah always wins over progress.
export default function PreviousSurahLink({ chapter, ayah }: Props) {
  const router = useRouter()
  useEffect(() => {
    const match = /^#ayah-([1-9]\d{0,2})$/.exec(window.location.hash)
    void router.replace(`/locate?surah=${chapter}&ayah=${match?.[1] ?? ayah}`)
  }, [chapter, ayah, router])

  return <><Head><title>Open surah | Digital Mushaf</title><meta name="robots" content="noindex,follow" /></Head><main className={styles.canvas}><p className="mx-auto max-w-xl py-12 text-center text-sm" role="status">Opening your surah…</p><noscript><Link href={`/locate?surah=${chapter}&ayah=${ayah}`}>Open surah {chapter}</Link></noscript></main></>
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, query, res }) => {
  res.setHeader('Cache-Control', 'no-store')
  const chapter = params?.chapter
  const ayah = query.ayah ?? '1'
  if (typeof chapter !== 'string' || !/^[1-9]\d{0,2}$/.test(chapter) || Number(chapter) > 114 || typeof ayah !== 'string' || !/^[1-9]\d{0,2}$/.test(ayah) || Number(ayah) > 286) return { notFound: true }
  return { props: { chapter: Number(chapter), ayah } }
}
