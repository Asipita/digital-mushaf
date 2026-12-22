import type { GetStaticProps } from 'next'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MushafIndex, MushafIndexProps } from '@/components/mushaf-index'
import { loadReaderIndex } from '@/lib/reader-source'

export default MushafIndex

export const getStaticProps: GetStaticProps<MushafIndexProps> = async () => {
  const chapters = process.env.NODE_ENV === 'development' ? await loadReaderIndex()
    : JSON.parse(await readFile(path.join(process.cwd(), '.mushaf-build', 'chapters.json'), 'utf8'))
  return { props: { chapters, unavailable: false } }
}
