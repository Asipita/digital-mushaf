import type { GetServerSideProps } from 'next'
import { PageReader, PageReaderProps } from '@/components/page-reader'
import { loadReaderPage } from '@/lib/reader-source'
import { parsePage } from '@/lib/reader-state'

export default PageReader

export const getServerSideProps: GetServerSideProps<PageReaderProps> = async ({ params, res }) => {
  res.setHeader('Cache-Control', 'no-store')
  const pageNumber = parsePage(params?.page)
  if (!pageNumber) return { notFound: true }
  try {
    const data = await loadReaderPage(pageNumber)
    return { props: { ...data, pageNumber } }
  } catch {
    return { props: { page: null, pageNumber } }
  }
}
