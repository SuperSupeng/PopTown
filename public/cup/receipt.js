import { qrMatrix } from './qr.js'

// Repaint only the ceramic and pixels. Never capture a dialog, letter or order.
export function receiptCanvas(shape, cells, url) {
  const card = document.createElement('canvas')
  card.width = 1080
  card.height = 1440
  const c = card.getContext('2d')
  c.scale(2, 2)
  c.imageSmoothingEnabled = false
  const ink = '#482538', cream = '#fff1cd', honey = '#ffbd5d'
  const glaze = shape ? Pottery.glazes[shape.glaze][1] : '#995341'
  function box(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function text(value, x, y, size, color, width, align = 'left') {
    c.fillStyle = color
    c.textAlign = align
    c.textBaseline = 'middle'
    c.font = '800 ' + size + 'px "PingFang SC","Noto Sans SC",system-ui,sans-serif'
    c.fillText(value, x, y, width)
  }
  function star(x, y, size) {
    box(x - size, y - 2, size * 2, 4, honey)
    box(x - 2, y - size, 4, size * 2, honey)
    box(x - 4, y - 4, 8, 8, cream)
  }
  box(0, 0, 540, 720, ink)
  box(14, 14, 512, 692, honey)
  box(18, 18, 504, 684, ink)
  box(24, 24, 492, 672, cream)
  box(32, 32, 476, 59, ink)
  star(58, 61, 10)
  text('P O P T O W N', 85, 61, 20, cream, 200)
  text('晴光咖啡馆', 483, 61, 18, honey, 170, 'right')
  box(32, 99, 476, 329, '#edb06b')
  for (let y = 101; y < 427; y += 20) box(32, y, 476, 2, '#e6a160')
  box(52, 118, 436, 275, ink)
  box(58, 124, 424, 263, '#477072')
  box(58, 337, 424, 50, '#335059')
  star(99, 175, 11)
  star(450, 282, 6)
  star(389, 155, 8)
  star(139, 283, 6)
  if (shape) {
    const sprite = document.createElement('canvas')
    Pottery.paint(sprite, shape, !!cells)
    box(110, 341, 300, 14, ink)
    box(139, 355, 243, 6, ink)
    c.drawImage(sprite, cells ? 75 : 150, 135, 288, 240)
  }
  if (cells) {
    const scale = shape ? 14 : 22, top = shape ? 222 : 159, left = shape ? 310 : 171
    const n = 9 * scale
    box(left - 16, top - 16, n + 32, n + 32, ink)
    box(left - 12, top - 12, n + 24, n + 24, glaze)
    box(left - 6, top - 6, n + 12, n + 12, cream)
    const palette = ['#884333', '#fff1bd', '#ffc082', '#a3ca84']
    cells.forEach((v, i) => box(left + i % 9 * scale, top + Math.floor(i / 9) * scale, scale, scale, palette[v]))
  }
  text(cells ? '窗边的拉花' : '我在海湾捏了一只杯子', 270, 461, 30, ink, 433, 'center')
  for (let x = 45; x < 495; x += 12) box(x, 493, 6, 2, '#b36e48')
  const qr = url && qrMatrix(url)
  if (qr) {
    box(343, 518, 135, 135, '#ffffff')
    qr.forEach((row, y) => row.forEach((dark, x) => {
      if (dark) box(355 + 3 * x, 530 + 3 * y, 3, 3, '#231829')
    }))
    text(cells ? '晴光咖啡 → 溪畔工坊' : '海湾陶艺馆 → 晴光咖啡', 54, 548, 18, '#94432f', 272)
    text(cells ? '带它去布置一张桌子' : '你想用它喝点什么？', 54, 588, 22, ink, 271)
    text(cells ? '扫码接着画  →' : '扫码选这只杯子  →', 54, 633, 16, '#407365', 263)
  } else {
    text(url ? '打开链接，接着玩' : '这一口，留给今天。', 270, 548, 22, ink, 406, 'center')
    if (url) url.match(/.{1,55}/g).forEach((line, i) => text(line, 270, 583 + i * 20, 14, ink, 422, 'center'))
    else text('晴光咖啡馆   ×   樱花海湾', 270, 601, 18, '#407365', 406, 'center')
  }
  for (let x = 34; x < 508; x += 16) box(x, 676, 8, 6, glaze)
  return card
}

export async function downloadCard(shape, cells, url) {
  const card = receiptCanvas(shape, cells, url)
  const blob = await new Promise((resolve) => card.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('图片暂时没能生成。')
  const link = document.createElement('a')
  link.download = cells ? 'PopTown-拉花小票.png' : 'PopTown-选杯小票.png'
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
