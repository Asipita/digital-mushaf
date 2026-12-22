import type { GetServerSideProps } from 'next'
import { MushafIndex, MushafIndexProps } from '@/components/mushaf-index'
import { loadReaderIndex } from '@/lib/reader-source'

export default MushafIndex

export const getServerSideProps: GetServerSideProps<MushafIndexProps> = async ({ res }) => {
  res.setHeader('Cache-Control', 'no-store')
  try {
    return { props: { chapters: await loadReaderIndex(), unavailable: false } }
  } catch {
    res.statusCode = 503
    return { props: { chapters: [], unavailable: true } }
  }
}
