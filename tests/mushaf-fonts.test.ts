import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { prepareMushafPageFonts } from '../lib/mushaf-fonts'

test('neighbor fonts start together, reuse in-flight downloads, and retry failed preloads', async () => {
  const originalFace = globalThis.FontFace
  const originalDocument = globalThis.document
  const requests: string[] = []
  const pending: (() => void)[] = []
  const added: string[] = []
  let defer = true
  let fail = true
  class Face {
    constructor(public family: string) { requests.push(family) }
    load() {
      if (this.family === 'MushafProofV2P202' && fail) { fail = false; return Promise.reject(new Error('Temporary font failure')) }
      return defer ? new Promise<Face>((resolve) => pending.push(() => resolve(this))) : Promise.resolve(this)
    }
  }
  globalThis.FontFace = Face as unknown as typeof FontFace
  globalThis.document = { fonts: { add: (font: FontFace) => added.push(font.family) } } as unknown as Document
  try {
    const first = prepareMushafPageFonts(200)
    const neighbor = prepareMushafPageFonts(201)
    const duplicate = prepareMushafPageFonts(200)
    assert.deepEqual(requests, ['MushafProofV2P200', 'MushafProofSurahNames', 'MushafProofV2P1', 'MushafProofV2P201'])
    pending.forEach((resolve) => resolve())
    await Promise.all([first, neighbor, duplicate])
    assert.equal(added.length, 4)
    defer = false
    await assert.rejects(prepareMushafPageFonts(202), /Temporary font failure/)
    await prepareMushafPageFonts(202)
    assert.equal(requests.filter((family) => family === 'MushafProofV2P202').length, 2)
    assert.equal(added.length, 5)
  } finally {
    globalThis.FontFace = originalFace
    globalThis.document = originalDocument
  }
})
