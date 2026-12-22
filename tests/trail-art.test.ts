import { describe, it, expect } from 'vitest'
import { artGift, crop, importClay, prepareArt, readArt, scenes } from '../src/game/trails/trailArtwork'
import { scoreFor } from '../src/game/trails/trailScore'

describe('town photo and craft relays', () => {
  it('frames the selected area inside local town art at every zoom', () => {
    for (const [scene] of scenes.entries())
      for (const x of [-100, 970, 9999])
        for (const zoom of [0, 1, 2, 3, 4]) {
          const photo = readArt({ kind: 'photo', scene, x, y: x, zoom })
          if (photo?.kind !== 'photo') throw Error('missing photo')
          const rect = crop(photo)
          expect(Math.min(rect.x, rect.y)).toBeGreaterThanOrEqual(0)
          expect(rect.x + rect.w).toBeLessThanOrEqual(1670)
          expect(rect.y + rect.h).toBeLessThanOrEqual(941)
        }
  })
  it('carries a 16-step score through the photo and bead shops', () => {
    const source = { ...scoreFor('stage'), kind: 'desk' }
    const photo = artGift(prepareArt('photo', source), source)
    const beads = artGift(prepareArt('beads', photo), photo)
    const song = scoreFor('camp', beads)
    expect(song.notes).toEqual(source.notes)
    expect(song.beat).toEqual(source.beat)
    expect(song.bpm).toBe(source.bpm)
  })
  it('converts book art to a stamp without author or title, rejecting arbitrary CSS', () => {
    const grid = Array(144).fill('#123456')
    grid[0] = 'url(secret.example)'
    const bookmark = { kind: 'bookmark', title: 'private title', author: 'private author', grid }
    const photo = prepareArt('photo', bookmark)
    if (photo.kind !== 'photo') throw Error('missing photo')
    expect(photo.motif?.slice(0, 2)).toEqual(['', '#123456'])
    const encoded = JSON.stringify(artGift(photo, bookmark))
    expect(encoded).not.toContain('private')
    expect(encoded).not.toContain('secret')
  })
  it('imports only the shape of an old sculpture and strips sticker identifiers', () => {
    const shelf = {
      id: 'private id',
      title: 'private title',
      makers: ['private author'],
      colorHex: '#234567',
      radii: Array(24).fill(1.2),
      stickers: [{ id: 'private sticker', kind: 'eyes', x: 0, y: -0.2 }, { kind: 'unknown' }],
    }
    const shape = importClay(shelf)
    expect(shape.stickers).toEqual([{ kind: 'eyes', x: 0, y: -0.2, id: 's0' }])
    expect(shape.radii).toEqual(shelf.radii)
    expect(JSON.stringify(artGift(shape))).not.toContain('private')
  })
})
