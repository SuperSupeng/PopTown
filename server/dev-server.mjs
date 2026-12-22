import { createServer } from 'node:http'
import { createPopTownRuntime } from './town-runtime.mjs'

const PORT = Number(process.env.POPTOWN_PORT || 8790)
const runtime = createPopTownRuntime({
  craftFile: process.env.POPTOWN_CRAFT_FILE || '.wrangler/state/poptown/crafts.json',
})

const server = createServer(async (req, res) => {
  const handled = await runtime.handleApi(req, res)
  if (!handled) {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'Not found' }))
  }
})

runtime.attachWebSocket(server)

server.listen(PORT, '127.0.0.1', () => {
  console.log(`🏘️  PopTown realtime + MCP server running at http://127.0.0.1:${PORT}`)
  console.log(`   ├─ MCP endpoint: http://127.0.0.1:${PORT}/mcp`)
  console.log(`   └─ Agent skill:  http://127.0.0.1:${PORT}/agent-skill.md`)
})
