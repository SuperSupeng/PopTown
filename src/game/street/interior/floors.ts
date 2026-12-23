import type { Context } from '../streetActors'
import type { Destination } from '../../../packs/districts'

// The walk mask ends at the inner edge of the sill. Textiles, light pools
// and court markings sit under the feet and never become obstacles.
export function flooring(c: Context, site: Destination) {
  c.save()
  c.beginPath()
  c.rect(27, 212, 762, 347)
  c.clip()
  const block = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function oval(x: number, y: number, w: number, h: number, color: string, line = 0) {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    if (line) {
      c.strokeStyle = color
      c.lineWidth = line
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  function carpet(x: number, y: number, w: number, h: number, color: string, edge: string) {
    block('#390e235c', x - 3, y + 4, w + 6, h + 2)
    for (let i = 0; i < w; i += 7) block(edge, x + i, y - 4, 3, h + 10)
    block(color, x, y, w, h)
    block(edge, x + 5, y + 4, w - 10, h - 8)
    block(color, x + 8, y + 6, w - 16, h - 12)
    for (let i = 0; i < h; i += 4) block('#3a152221', x, y + i, w, 1)
    for (let i = 17; i < w - 10; i += 20) for (const j of [11, h - 14]) block(edge, x + i, y + j, 4, 3)
  }
  function tiles(a: string, b: string, w = 56, h = 34) {
    for (let y = 0; y <= 350 / h; y++)
      for (let x = 0; x <= 770 / w; x++) {
        block((x + y) % 2 ? a : b, 28 + x * w, 212 + y * h, w - 2, h - 2)
        block('#fff6c735', 28 + x * w, 212 + y * h, w - 2, 2)
      }
  }
  function round(x: number, y: number, r: number, color: string, gold = '#ebba73') {
    oval(x, y, r + 4, r * 0.58 + 3, '#330e244d')
    oval(x, y, r, r * 0.58, color)
    for (const d of [4, 14, 18]) oval(x, y, r - d, (r - d) * 0.58, gold, 2)
    for (let i = 0; i < 52; i++) {
      const a = (i * Math.PI) / 26
      block(
        gold,
        Math.round(x + Math.cos(a) * (r - 9)) - 2,
        Math.round(y + Math.sin(a) * (r - 9) * 0.58) - 2,
        4,
        4,
      )
    }
  }
  switch (site) {
    case 'office':
      for (const x of [84, 512]) carpet(x, 245, 220, 293, '#34665f', '#e3b97a')
      for (let i = 0; i < 6; i++) block('#fff5b834', 308 + i * 22, 242, 13, 283)
      break
    case 'library':
      round(409, 388, 259, '#6d3441')
      break
    case 'zen':
    case 'tea': {
      const zen = site === 'zen'
      for (let x = 0; x < 5; x++)
        for (let y = 0; y < 4; y++) {
          const u = 28 + x * 152,
            v = 215 + y * 93
          block(zen ? '#53624d' : '#964942', u, v, 152, 93)
          block(zen ? (x % 2 ? '#aeb483' : '#c6c48f') : x % 2 ? '#dab385' : '#ebc894', u + 4, v + 2, 144, 89)
          for (let i = 0; i < 88; i += 3) block('#75533230', u + 4, v + 2 + i, 144, 1)
          for (let i = 6; i < 84; i += 8) block('#f8db84a8', u, v + i, 2, 2)
        }
      if (zen) {
        round(408, 399, 179, '#486b62', '#d0cb87')
        for (let i = 0; i < 5; i++) oval(409, 409, 57 + i * 19, 32 + i * 11, '#bbd5a949', 2)
      } else {
        for (const x of [199, 619]) carpet(x - 88, 375, 176, 124, '#903448', '#ffcd90')
        carpet(300, 236, 216, 138, '#903448', '#ffcd90')
      }
      break
    }
    case 'arcade':
      tiles('#2d2750', '#392e57', 64, 39)
      for (let i = 0; i < 4; i++)
        for (const x of [63, 548]) {
          const col = ['#fb578a', '#ffcc6c', '#6eeadd', '#c485ff'][i]
          block(col, x, 476 + i * 9, 200, 3)
          block(col, x + i * 8, 212, 3, 265 + i * 9)
        }
      round(409, 350, 148, '#3b2e63', '#93f6ec')
      break
    case 'gym':
      tiles('#45565a', '#46575c', 92, 57)
      carpet(326, 249, 294, 232, '#32637d', '#fcddba')
      oval(471, 362, 87, 55, '#fff2d8a0', 4)
      block('#fff2d87a', 470, 268, 3, 191)
      break
    case 'stage':
      block('#552238', 26, 216, 766, 156)
      for (let x = 26; x < 790; x += 18) block('#873245', x, 216, 15, 136)
      for (let i = 0; i < 3; i++) {
        block('#46202c', 26, 352 + 9 * i, 766, 9)
        block('#e7ad66', 26, 352 + 9 * i, 766, 3)
        for (let x = 46; x < 780; x += 45) block('#fff1ad', x, 356 + 9 * i, 7, 4)
      }
      carpet(334, 380, 148, 175, '#7d2a45', '#efc984')
      break
    case 'vinyl':
      oval(405, 378, 182, 112, '#2e2238')
      for (let i = 0; i < 22; i++)
        oval(405, 378, 79 + 4.6 * i, 49 + 2.84 * i, i % 3 ? '#735064' : '#503951', 1)
      oval(405, 378, 69, 43, '#c65056')
      oval(405, 378, 59, 36, '#fece7f', 3)
      oval(405, 378, 10, 6, '#ffda96')
      break
    case 'diner':
      tiles('#bc5c46', '#edc98e')
      break
    case 'coffee':
      round(214, 426, 159, '#883f35')
      round(601, 446, 145, '#883f35')
      break
    case 'photo':
      carpet(227, 248, 363, 286, '#ab4265', '#f9c896')
      oval(408, 391, 145, 86, '#fff5bc44')
      break
    case 'games':
      carpet(215, 244, 382, 230, '#195845', '#ffcd76')
      break
    case 'hall':
      tiles('#9e6645', '#bc8e67', 95, 59)
      carpet(330, 223, 156, 333, '#433860', '#e4c080')
      break
    case 'clay':
      tiles('#b57457', '#bb825d', 76, 52)
      round(309, 370, 192, '#6c4241')
      break
    case 'beads':
      tiles('#df9a87', '#da887b', 45, 34)
      for (let x = 0; x < 13; x++)
        for (let y = 0; y < 6; y++) {
          const u = 63 + x * 56,
            v = 256 + y * 55
          oval(u, v, 6, 4, ['#3c9a91', '#ffcd75', '#fae1b3', '#db4958'][(x + y * 3) % 4])
          oval(u, v, 2, 1, '#985948')
        }
      break
  }
  c.restore()
}
