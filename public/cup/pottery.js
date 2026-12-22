// Render the same hand-formed profile on the wheel, shelf and receipt.
// All coordinates below are logical pixels, independent of screen density.
window.Pottery = (() => {
  const glazes = [
    ['海盐蓝', '#3975bc', '#243665', '#a0e7f2'],
    ['杏子橙', '#df753a', '#87333a', '#ffd585'],
    ['青梅绿', '#5eab84', '#1c4f4c', '#d3ed94'],
    ['奶油白', '#f6dba2', '#9d6149', '#fff8d6'],
    ['葡萄紫', '#ad70af', '#5a377b', '#ffb7d8'],
    ['山茶红', '#c94546', '#6e2c41', '#ff9e6c'],
  ]
  const stamps = [
    [
      '小花',
      [
        '..ww...ww..',
        '.wwww.wwww.',
        '.wwwwwwwww.',
        '..wwwwwww..',
        'wwwwoooowww',
        'wwwoyyyowww',
        'wwwwoooowww',
        '..wwwwwww..',
        '.wwww.wwww.',
        '.wwww.wwww.',
        '..ww...ww..',
      ],
    ],
    [
      '爱心',
      [
        '.rrr...rrr.',
        'rwwrr.rrrrr',
        'rwrrrrrrrrr',
        'rrrrrrrrrrr',
        '.rrrrrrrrr.',
        '..rrrrrrr..',
        '...rrrrr...',
        '....rrr....',
        '.....r.....',
      ],
    ],
    [
      '月亮',
      [
        '....yyyy...',
        '..yyyo.....',
        '.yyyo......',
        '.yyo.......',
        'yyyo.......',
        'yyyo.......',
        'yyyyo....yy',
        '.yyyyoyyyy.',
        '..yyyyyyy..',
        '....yyy....',
      ],
    ],
    ['素釉', []],
  ]
  const limit = (x, a, b) => Math.max(a, Math.min(b, x))
  const enamel = ['', '#fff7df', '#ffcc40', '#622b48']
  function tint(hex, light) {
    const v = parseInt(hex.slice(1), 16)
    return 'rgb(' + [16, 8, 0].map((k) => limit(((v >> k) & 255) + light, 0, 255)).join(',') + ')'
  }
  function paint(canvas, p, filled = false) {
    const ctx = canvas.getContext('2d')
    canvas.width = 96
    canvas.height = 80
    ctx.imageSmoothingEnabled = false
    const [, base, dark, bright] = glazes[p.glaze]
    const outline = '#381b26',
      gold = '#f6bb5d',
      ivory = '#ffe7b3'
    const rect = (color, x, y, w, h) => {
      ctx.fillStyle = color
      ctx.fillRect(Math.round(x), Math.round(y), w, h)
    }
    function oval(color, cx, cy, rx, ry, rim = false) {
      for (let y = -ry; y <= ry; y++) {
        const dx = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2))
        if (!rim || !p.dent) rect(color, cx - dx, cy + y, 2 * dx + 1, 1)
        else for (let x = cx - dx; x <= cx + dx; x++) rect(color, x, cy + y + dip(x - axis(0)), 1, 1)
      }
    }
    const head = 70 - p.tall,
      lip = p.rim,
      middle = p.belly,
      cx = 39
    const foot = Math.round(middle * 0.71)
    // Bend toward the lip, leaving the foot on the wheel. Dip the entire
    // stack of rim rings, coffee and upper wall together at the pinch.
    const axis = (t) => cx + Math.round((p.lean || 0) * (1 - t))
    const dip = (i) => p.dent
      ? Math.abs(p.dent) * Math.max(0, 1 - Math.abs(i - Math.sign(p.dent) * lip * 0.58) / 8)
      : 0
    const profile = (t) => {
      const control = t < 0.52 ? lip : foot
      const bend = t < 0.52 ? (0.52 - t) / 0.52 : (t - 0.52) / 0.48
      return Math.round(middle + (control - middle) * bend * bend)
    }
    const hx = axis(0.45) + middle - 2,
      hy = Math.round(head + p.tall * 0.45)
    for (let y = -17; y <= 17; y++)
      for (let x = -5; x <= 20; x++) {
        const d = Math.hypot(x - 6, y * 0.88)
        if (d > 14 || d < 6) continue
        const ink = d > 12.7 || d < 7 ? outline : y > 5 || d < 9 ? dark : y < -8 && d > 11 ? bright : base
        rect(ink, hx + x, hy + y, 1, 1)
      }
    oval(outline, cx, 70, foot, 6)
    oval(dark, cx, 70, foot - 2, 4)
    oval(gold, cx, 69, foot - 2, 3)
    for (let y = p.tall; y >= 0; y--) {
      const t = y / p.tall,
        r = profile(t)
      for (let i = -r; i <= r; i++) {
        const x = i / r,
          arc = Math.round(6 * Math.sqrt(1 - x * x))
        const bump = Math.round(Math.sin(i * 19 + y * 75) * 1.7)
        const level =
          (x < -0.92
            ? -15
            : x < -0.78
              ? 26
              : x < -0.59
                ? 44
                : x < -0.43
                  ? 25
                  : x < 0.17
                    ? 8
                    : x < 0.4
                      ? -5
                      : x < 0.65
                        ? -23
                        : x < 0.86
                          ? -45
                          : -62) -
          Math.round(24 * t * t) +
          bump
        let ink = tint(base, level)
        if (t > 0.92 || Math.abs(x) > 0.94) ink = dark
        if ((t > 0.85 && t < 0.89) || (t > 0.08 && t < 0.112)) ink = x > 0.5 ? '#c58235' : gold
        if (x < -0.62 && x > -0.78 && t > 0.17 && t < 0.36) ink = bright
        if (Math.abs(i) >= r - 1 || y === p.tall) ink = outline
        rect(ink, axis(t) + i, head + y + arc - 3 + dip(i) * Math.max(0, 1 - t * 3), 1, 2)
      }
    }
    const top = axis(0)
    oval(outline, top, head - 2, lip + 1, 7, true)
    oval(gold, top, head - 2, lip, 6, true)
    oval(ivory, top, head - 3, lip - 1, 5, true)
    oval(dark, top, head - 3, lip - 4, 4, true)
    oval(filled ? '#a9592e' : tint(base, -33), top, head - 2, lip - 5, 3, true)
    if (filled) {
      oval('#ffeacc', top, head - 2, 7, 2, true)
      oval('#ffeacc', top - 6, head - 3, 5, 1, true)
      oval('#ffeacc', top + 6, head - 3, 5, 1, true)
    }
    const glyph = stamps[p.stamp][1],
      center = axis(0.56),
      dy = Math.round(head + p.tall * 0.56)
    if (typeof p.mark === 'string' && /^[0-3]{49}$/.test(p.mark)) {
      Array.from(p.mark).forEach((v, i) => {
        if (v !== '0') rect(enamel[v], center - 10 + 3 * (i % 7), dy - 9 + 3 * Math.floor(i / 7), 3, 3)
      })
      return
    }
    const colors = { w: '#fff7df', r: '#fa574c', o: '#b96b32', y: '#ffdb51' }
    glyph.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (colors[ch]) rect(colors[ch], center - 11 + x * 2, dy - 9 + y * 2, 2, 2)
      }),
    )
    if (p.stamp !== 3)
      for (const side of [-1, 1]) {
        const x = center + side * 17
        rect(ivory, x - 2, dy, 5, 1)
        rect(ivory, x, dy - 2, 1, 5)
        rect(bright, x - 1, dy - 6, 2, 2)
      }
  }
  return { paint, glazes, stamps, limit, enamel }
})()
