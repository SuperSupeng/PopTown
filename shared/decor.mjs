export const palettes = /** @type {const} */ (['honey', 'sage', 'rose', 'indigo'])
export const furnitureKinds = /** @type {const} */ (['chair', 'plant', 'table', 'lamp', 'shelf', 'rug'])

// The street and the room only consume a fixed set of published choices.
// Never store free-form graphics, markup, coordinates or any extra fields.
export function validDecor(data) {
  if (!data || !palettes.includes(data.palette) || Object.keys(data).length !== 2) return false
  const { furniture } = data
  if (!Array.isArray(furniture) || furniture.length > 6) return false
  const used = new Set()
  for (const item of furniture) {
    if (!item || Object.keys(item).length !== 2 || !furnitureKinds.includes(item.kind)) return false
    if (!Number.isInteger(item.slot) || item.slot < 0 || item.slot >= 6 || used.has(item.slot)) return false
    used.add(item.slot)
  }
  return true
}
