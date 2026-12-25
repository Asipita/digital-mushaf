import type { ProofPage } from './typography-proof'

const fontOrigin = process.env.NEXT_PUBLIC_MUSHAF_FONT_VERSION
  ? `/fonts/quran/${process.env.NEXT_PUBLIC_MUSHAF_FONT_VERSION}`
  : 'https://verses.quran.foundation/fonts/quran'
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

export function prepareMushafPageFonts(number: number): Promise<void[]> {
  return Promise.all([
    loadFont(`MushafProofV2P${number}`, `${fontOrigin}/hafs/v2/woff2/p${number}.woff2`),
    loadFont('MushafProofSurahNames', `${fontOrigin}/surah-names/v1/sura_names.woff2`),
    loadFont('MushafProofV2P1', `${fontOrigin}/hafs/v2/woff2/p1.woff2`),
  ])
}

export const prepareMushafFonts = (page: ProofPage) => prepareMushafPageFonts(page.number)
