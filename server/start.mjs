import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSite } from './site.mjs'

process.umask(0o077)
const base = fileURLToPath(new URL('../', import.meta.url))
const folder = resolve(process.env.POPTOWN_DATA_DIR || resolve(base, '.wrangler/state/poptown'))
const port = Number(process.env.PORT || 4173)
const host = process.env.POPTOWN_HOST || '127.0.0.1'
const publicOrigin = process.env.POPTOWN_PUBLIC_ORIGIN
if (!['localhost', '127.0.0.1', '::1'].includes(host) && !publicOrigin) {
  throw Error('Configure POPTOWN_PUBLIC_ORIGIN before exposing this server beyond localhost')
}
const dbFile = process.env.POPTOWN_CUP_DB || resolve(folder, '.env.town.sqlite')
const craftFile = process.env.POPTOWN_CRAFT_FILE || resolve(folder, 'crafts.json')
const { server, shutdown } = createSite({
  dist: resolve(base, 'dist'),
  dbFile,
  craftFile,
  publicOrigin,
  realtimeLimit: Number(process.env.POPTOWN_REALTIME_LIMIT || 768),
  mcpKey: process.env.POPTOWN_MCP_KEY,
})
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void shutdown())
server.listen(port, host, () =>
  console.log('PopTown ready at ' + (publicOrigin || 'http://' + host + ':' + port)),
)
