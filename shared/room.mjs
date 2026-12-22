// Only an omitted space opts into the public town. Empty, duplicate and malformed
// values must never change which shelf, table or audience the player selected.
export function readSpace(params) {
  const values = params.getAll('space')
  if (!values.length) return 'town'
  return values.length === 1 && /^[a-zA-Z0-9_-]{1,48}$/.test(values[0]) ? values[0] : ''
}
