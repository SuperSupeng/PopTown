// Exact HTTP paths. The room handler, both production adapters and the Pages
// gateway use this list. Registering a route does not grant authorization.
export const roomHttp = Object.freeze([
  '/account-api',
  '/care-api',
  '/cup-api',
  '/trail-api',
  '/play-api',
  '/market-api',
  '/meet-api',
  '/scout-api',
  '/world-api',
  '/harbor-api',
  '/scout-mcp',
  '/wall-api',
])
export const streetDocuments = Object.freeze(['/llms.txt', '/agent-skill.md'])
const pages = /^\/(?:index\.html|(?:town|main|screen|west|remote|window)\/?)?$/

export function isPage(path) {
  return pages.test(path)
}

export function isRoomRequest(path) {
  return path === '/bay-live' || roomHttp.includes(path)
}

export function isSocket(path) {
  return path === '/ws' || path === '/bay-live'
}

export function isStreetHttp(path) {
  return path.startsWith('/api/') || path === '/mcp' || streetDocuments.includes(path)
}

export function isCloudRequest(path) {
  if (path === '/mcp' || path.startsWith('/api/agent/')) return false
  return path === '/readyz' || path === '/ws' || isRoomRequest(path) || isStreetHttp(path)
}
