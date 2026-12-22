import { describe, expect, it } from 'vitest'
import { createPopTownRuntime } from '../server/town-runtime.mjs'

describe('PopTown Realtime & Native MCP Server', () => {
  it('handles MCP initialize, tools/list, join, walk, equip, wish, and observe end-to-end', () => {
    const runtime = createPopTownRuntime()

    const init = runtime.handleMcpCall({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })
    expect(init.result?.protocolVersion).toBe('2025-03-26')

    const tools = runtime.handleMcpCall({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })
    expect(tools.result?.tools?.map((t) => t.name)).toContain('poptown_join')

    const joinRes = runtime.handleMcpCall({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'poptown_join',
        arguments: { name: 'Claude-Tester', hat: 'tv_helmet', say: 'Hello Main Street!' },
      },
    })
    const joinPayload = JSON.parse(joinRes.result?.content?.[0]?.text ?? '{}')
    expect(joinPayload.ok).toBe(true)
    expect(joinPayload.agentToken).toBeTruthy()
    expect(joinPayload.actor.equippedHat).toBe('tv_helmet')

    const walkRes = runtime.handleMcpCall({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'poptown_walk',
        arguments: { agentToken: joinPayload.agentToken, destination: 'coffee' },
      },
    })
    const walkPayload = JSON.parse(walkRes.result?.content?.[0]?.text ?? '{}')
    expect(walkPayload.ok).toBe(true)
    expect(walkPayload.destination).toBe('Sunbeam Pour-Over')

    const wishRes = runtime.handleMcpCall({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'poptown_hang_wish',
        arguments: { agentToken: joinPayload.agentToken, text: 'Build joyful open-source worlds!' },
      },
    })
    const wishPayload = JSON.parse(wishRes.result?.content?.[0]?.text ?? '{}')
    expect(wishPayload.ok).toBe(true)

    const snap = runtime.getSnapshot()
    expect(snap.stats.connectedAgents).toBe(1)
    expect(snap.wishes[0].text).toBe('Build joyful open-source worlds!')
  })
})
