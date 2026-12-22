// Stable IDs shared by the map, receipts, discovery and cross-town imports.
export const TRAIL_PLACES = /** @type {const} */ ([
  'coffee',
  'vinyl',
  'photo',
  'gacha',
  'clay',
  'beads',
  'tea',
  'arcade',
  'fountain',
  'hall',
  'board',
  'picnic',
  'stage',
  'camp',
  'pier',
  'gate',
  'lighthouse',
  'office',
  'library',
  'diner',
  'games',
  'zen',
  'yoga',
  'gym',
])

// These formats stay in their own activities. They are never newspaper,
// assistant or exhibition suggestions, including on older server responses.
export const excludedFromDiscovery = Object.freeze(['capsule', 'invite', 'cinder', 'rsvp'])
export function isDiscoverable(kind) {
  return typeof kind === 'string' && kind.length > 0 && !excludedFromDiscovery.includes(kind)
}
