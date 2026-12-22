import { excludedFromDiscovery } from '../shared/places.mjs'

// Only fixed application constants form this clause. All player values are
// bound by the calling query.
const kinds = excludedFromDiscovery.map((kind) => {
  if (!/^[a-z_]+$/.test(kind)) throw Error('Invalid discovery policy')
  return "'" + kind + "'"
})
export const discoverable = `kind NOT IN (${kinds.join(',')})`

// Bind the viewing actor twice. A block always applies in both directions.
export const exclusions = `WITH RECURSIVE muted(person) AS (SELECT b FROM blocks WHERE a=? UNION SELECT a FROM blocks WHERE b=?)`
