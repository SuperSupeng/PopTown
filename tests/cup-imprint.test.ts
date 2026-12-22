import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import type { CupShape } from '../shared/cup-shape.mjs'

const pottery = readFileSync('public/cup/pottery.js', 'utf8')
const shape = { rim: 31, belly: 33, tall: 57, glaze: 0, stamp: 3 }
function paint(p: CupShape, full = true) {
  const browser = {} as { Pottery: { paint(canvas: unknown, p: CupShape, full: boolean): void } }
  runInNewContext(pottery, { window: browser })
  const pixels: string[] = []
  const ctx = {
    fillStyle: '',
    fillRect(x: number, y: number, width: number, height: number) {
      if (x < 0 || y < 0 || x + width > 96 || y + height > 80) throw Error('Canvas clipped')
      for (let i = x; i < x + width; i++)
        for (let j = y; j < y + height; j++) pixels[i + j * 96] = this.fillStyle
    },
  }
  browser.Pottery.paint({ getContext: () => ctx }, p, full)
  return pixels
}

it('fits asymmetric profiles inside the same sprite and renders a custom enamel mark, even when filled', () => {
  const plain = paint(shape)
  expect(paint({ ...shape, lean: 0, dent: 0 })).toEqual(plain)
  expect(paint({ ...shape, lean: -6 })).not.toEqual(plain)
  expect(paint({ ...shape, dent: 6 })).not.toEqual(plain)
  expect(paint({ ...shape, dent: -6, lean: 6 })).not.toEqual(plain)
  const handmade = { ...shape, mark: '01'.repeat(24) + '3' }
  expect(paint(handmade)).not.toEqual(plain)
  expect(paint(handmade, false)).not.toEqual(paint(shape, false))
})
