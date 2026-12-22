// Binary STL in mm. A hollow handle-free turning study with a 3 mm floor.
// Only the silhouette is exported. It never contains any text or contact data.
export function cupMesh(shape) {
  const segments = 64,
    layers = 28,
    height = shape.tall * 1.5
  const faces = []
  const ring = (step, inner) => {
    const fraction = step / layers
    const bottom = inner ? 3 : 0
    const progress = (bottom + (height - bottom) * fraction) / height
    const t = 1 - progress
    const lip = t < 0.52
    const control = lip ? shape.rim : shape.belly * 0.71
    const bend = lip ? (0.52 - t) / 0.52 : (t - 0.52) / 0.48
    const r = (shape.belly + (control - shape.belly) * bend * bend) * 1.5 - (inner ? 2.4 : 0)
    return Array.from({ length: segments }, (_, i) => {
      const angle = (i * Math.PI * 2) / segments,
        x = Math.cos(angle),
        y = Math.sin(angle)
      const distance = shape.rim * Math.abs(x - Math.sign(shape.dent || 0) * 0.58)
      const dip = Math.abs(shape.dent || 0) * Math.max(0, 1 - distance / 8) * Math.max(0, -y)
      const z = height * progress - dip * progress ** 3
      return [x * r + 1.5 * (shape.lean || 0) * progress, y * r, z]
    })
  }
  const rings = []
  for (let i = 0; i <= layers; i++) rings.push(ring(i, false))
  for (let i = layers; i >= 0; i--) rings.push(ring(i, true))
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments
    faces.push([[0, 0, 0], rings[0][j], rings[0][i]], [[0, 0, 3], rings.at(-1)[i], rings.at(-1)[j]])
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k - 1],
        b = rings[k]
      faces.push([a[i], a[j], b[j]], [a[i], b[j], b[i]])
    }
  }
  const buffer = new ArrayBuffer(84 + faces.length * 50),
    view = new DataView(buffer)
  view.setUint32(80, faces.length, true)
  faces.forEach(([a, b, c], i) => {
    const [x, y, z] = b.map((v, k) => v - a[k]),
      [u, v, w] = c.map((q, k) => q - a[k])
    const n = [y * w - z * v, z * u - x * w, x * v - y * u],
      len = Math.hypot(...n)
    const data = [...n.map((q) => q / len), ...a, ...b, ...c]
    data.forEach((f, j) => view.setFloat32(84 + i * 50 + j * 4, f, true))
  })
  return buffer
}
export function beadPlan(grid) {
  if (
    !Array.isArray(grid) ||
    grid.length !== 144 ||
    !grid.every((x) => typeof x === 'string' && (x === '' || /^#[a-f0-9]{6}$/i.test(x)))
  )
    throw Error('Invalid 12×12 grid')
  const cells = grid.map((v) => v.toUpperCase())
  const colors = Array.from(new Set(cells.filter(Boolean)))
  const width = 800,
    height = 640 + Math.ceil(colors.length / 4) * 32
  const out = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="200mm" height="' +
      height / 4 +
      'mm" viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '" font-family="monospace" fill="#402837"><rect width="100%" height="100%" fill="#fff"/><text x="16" y="40" font-size="24">POPTOWN  /  12 × 12</text>',
  ]
  for (let i = 0; i < 12; i++)
    out.push(
      '<text x="' +
        (150 + i * 44) +
        '" y="70">' +
        (i + 1) +
        '</text><text x="104" y="' +
        (104 + i * 44) +
        '">' +
        (i + 1) +
        '</text>',
    )
  cells.forEach((color, i) => {
    const x = 136 + (i % 12) * 44,
      y = 78 + Math.floor(i / 12) * 44
    out.push('<rect x="' + x + '" y="' + y + '" width="44" height="44" stroke="#aaa" fill="#fff"/>')
    if (color)
      out.push(
        '<circle cx="' +
          (x + 22) +
          '" cy="' +
          (y + 22) +
          '" r="19" fill="' +
          color +
          '" stroke="#555"/><text text-anchor="middle" x="' +
          (x + 22) +
          '" y="' +
          (y + 27) +
          '" stroke="#fff" stroke-width="3" paint-order="stroke">' +
          (colors.indexOf(color) + 1) +
          '</text>',
      )
  })
  colors.forEach((color, i) => {
    const x = 16 + 195 * (i % 4),
      y = 640 + Math.floor(i / 4) * 32
    out.push(
      '<rect x="' +
        x +
        '" y="' +
        (y - 16) +
        '" width="20" height="20" fill="' +
        color +
        '" stroke="#555"/><text x="' +
        (x + 26) +
        '" y="' +
        y +
        '">' +
        (i + 1) +
        ' ' +
        color +
        ' × ' +
        cells.filter((v) => v === color).length +
        '</text>',
    )
  })
  return out.join('') + '</svg>'
}
export function saveObject(data, type, filename) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
