import { getCupArt } from '../../keepsakes'
import type { Context } from '../streetActors'
import { drawDisplays, type Display } from '../streetShowcase'
import { surface } from './terrain'
import { panel, type Texture } from './visibility'

// A display is a small plane attached to the glass, with the same perspective
// and depth rule as the wall. Keep the authored pixel grid sharp on zoom.
export function shopWindows() {
  const cache = new WeakMap<Display, { drawing: Context; texture: Texture; beat: number }>()
  return (p: Display, t: number) => {
    const beat = p.notes ? Math.floor(t * 6) % 16 : 0
    const previous = cache.get(p)
    if (previous && beat === previous.beat) return previous.texture
    const c = previous?.drawing ?? surface(192, 192)
    c.setTransform(3, 0, 0, 3, 96, 96)
    c.fillStyle = '#422737'
    c.fillRect(-32, -32, 64, 64)
    c.fillStyle = '#995238'
    c.fillRect(-30, -30, 60, 60)
    c.fillStyle = '#ffcf80'
    c.fillRect(-30, -30, 60, 1)
    c.fillRect(-30, 26, 60, 2)
    c.fillStyle = '#274755'
    c.fillRect(-28, -28, 56, 54)
    c.fillStyle = '#41737b'
    c.fillRect(-28, -21, 56, 47)
    const cup = p.mug && getCupArt(p.mug.shape)
    if (cup) {
      c.fillStyle = '#fbdb91'
      c.fillRect(-28, 18, 56, 3)
      c.fillStyle = '#8a4536'
      c.fillRect(-28, 21, 56, 5)
      c.fillStyle = '#2d253b88'
      c.fillRect(-16, 16, 29, 3)
      c.imageSmoothingEnabled = false
      c.drawImage(cup, -25, -22, 50, 42)
    } else {
      c.scale(0.94, 0.94)
      // Cancel the map pin bounce so the piece stays fixed to the sill.
      drawDisplays(c, [{ ...p, x: 0, y: -Math.round(Math.sin(t * 2.8) * 2) }], t)
    }
    const texture = previous?.texture ?? panel(c.canvas)
    cache.set(p, { drawing: c, texture, beat: p.mug && !cup ? -1 : beat })
    return texture
  }
}
