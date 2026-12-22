import axiosInstance from '../api'
import { buildReaderPage, parseReaderChapters, proofSamples, readSourceRows } from './typography-proof'
import { joinSourcePage } from './source-envelope'

const options = { timeout: 20000, headers: { 'User-Agent': 'Digital-Mushaf-source-review' } }
const rawPageRequest = async (number: number): Promise<unknown> => (
  await axiosInstance.get<unknown>(`/verses/by_page/${number}?mushaf=1&words=true&word_fields=code_v2,text_qpc_hafs,v2_page,line_v2&per_page=50`, options)
).data

const rawPages = new Map<number, { expires: number; data: Promise<unknown> }>()
function rawPage(number: number): Promise<unknown> {
  const cached = rawPages.get(number)
  if (cached && cached.expires > Date.now()) return cached.data
  const data = rawPageRequest(number)
  rawPages.set(number, { expires: Date.now() + 30000, data })
  while (rawPages.size > 6) rawPages.delete(rawPages.keys().next().value!)
  void data.catch(() => { if (rawPages.get(number)?.data === data) rawPages.delete(number) })
  return data
}

async function pageRequest(number: number): Promise<unknown> {
  const numbers = [number, number - 1, number + 1].filter((page) => page >= 1 && page <= 604)
  const [current, ...neighbors] = await Promise.all(numbers.map(rawPage))
  return joinSourcePage(number, current, neighbors)
}

async function requestIndex() {
  const { data: metadata } = await axiosInstance.get<unknown>('/chapters', options)
  return { metadata, chapters: parseReaderChapters(metadata) }
}

let chapterIndex: { expires: number; data: ReturnType<typeof requestIndex> } | undefined
function indexSource() {
  if (!chapterIndex || chapterIndex.expires < Date.now()) {
    const data = requestIndex()
    chapterIndex = { expires: Date.now() + 60000, data }
    void data.catch(() => { if (chapterIndex?.data === data) chapterIndex = undefined })
  }
  return chapterIndex.data
}

export async function loadReaderIndex() {
  return (await indexSource()).chapters
}

async function requestCommon() {
  const [index, opening] = await Promise.all([indexSource(), pageRequest(1)])
  return { ...index, opening }
}

// Short-lived process memory only. No offline snapshot, disk cache or bundle.
let common: { expires: number; data: ReturnType<typeof requestCommon> } | undefined
function commonSource() {
  if (!common || common.expires < Date.now()) {
    const data = requestCommon()
    common = { expires: Date.now() + 60000, data }
    void data.catch(() => { if (common?.data === data) common = undefined })
  }
  return common.data
}

export async function loadReaderPage(number: number) {
  const shared = commonSource()
  const [source, index] = await Promise.all([number === 1 ? shared.then((data) => data.opening) : pageRequest(number), shared])
  let following: unknown
  if (number < 604 && !proofSamples.some((sample) => sample.number === number) && !readSourceRows(number, source).has(15)) following = await pageRequest(number + 1)
  return { page: buildReaderPage(number, source, index.metadata, index.opening, following) }
}

export async function locateAyah(chapter: number, ayah: number): Promise<number> {
  const shared = await commonSource()
  const surah = shared.chapters.find((item) => item.id === chapter)
  if (!surah || !Number.isInteger(ayah) || ayah < 1 || ayah > surah.ayahs) throw new RangeError('Invalid ayah reference')
  const { data } = await axiosInstance.get(`/verses/by_key/${chapter}:${ayah}?words=true&word_fields=v2_page`, options)
  const page = data?.verse?.words?.[0]?.v2_page
  if (!Number.isInteger(page) || page < 1 || page > 604) throw new Error('Missing ayah page mapping')
  return page
}
