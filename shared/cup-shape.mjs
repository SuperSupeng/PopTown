const bounds = {
  rim: [18, 31], belly: [19, 33], tall: [38, 57], glaze: [0, 5], stamp: [0, 3],
  lean: [-6, 6], dent: [-6, 6],
}
export function cupShape(input) {
  const shape = {}
  for (const [key, [lo, hi]] of Object.entries(bounds)) {
    const value = input?.[key]
    if (value === undefined && (key === 'lean' || key === 'dent')) continue
    if (!Number.isInteger(value) || value < lo || value > hi) return null
    shape[key] = value
  }
  if (input.mark !== undefined) {
    if (typeof input.mark !== 'string' || !/^[0-3]{49}$/.test(input.mark)) return null
    shape.mark = input.mark
  }
  return shape
}

export function petGrid(input) {
  return Array.isArray(input) &&
    input.length === 144 &&
    input.every((cell) => typeof cell === 'string' && (cell === '' || /^#[a-f0-9]{6}$/i.test(cell)))
    ? input
    : null
}
