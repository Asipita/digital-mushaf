import type { GetStaticPaths, GetStaticProps } from 'next'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { PageReader, PageReaderProps } from '@/components/page-reader'
import { loadReaderPage } from '@/lib/reader-source'
import { parsePage } from '@/lib/reader-state'

export default PageReader

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: Array.from({ length: 604 }, (_, index) => ({ params: { page: String(index + 1) } })),
  fallback: false,
})

export const getStaticProps: GetStaticProps<PageReaderProps> = async ({ params }) => {
  const pageNumber = parsePage(params?.page)
  if (!pageNumber) return { notFound: true }
  // Development stays live. Production reads only the complete, validated
  // snapshot prepared by pnpm build; failures must fail the build.
  if (process.env.NODE_ENV === 'development') return { props: { ...await loadReaderPage(pageNumber), pageNumber } }
  const props: PageReaderProps = JSON.parse(await readFile(path.join(process.cwd(), '.mushaf-build', `${pageNumber}.json`), 'utf8'))
  if (props.pageNumber !== pageNumber || props.page?.number !== pageNumber) throw new Error(`Invalid built page ${pageNumber}`)
  return { props }
}
