import { createServer } from 'node:http'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { expect, it } from 'vitest'
import { attachBay } from '../server/bay-room.mjs'
import type { Board } from '../shared/pairs.mjs'
import type { Neighbor } from '../src/game/townLife'

type Update = {
  festival: { id: string; pets: number; helpers: number; goal: number; outcome: string }
  type: string
  board: Board
  person: Neighbor
  people: Neighbor[]
  notes: { body: string }[]
  invites: { id: string; going: string[]; at: number }[]
}
it('shares focus seats, invitations, chat and cards only inside the same live space', async () => {
  const server = createServer()
  attachBay(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  const sockets: WebSocket[] = []
  async function connect(space: string, name: string) {
    const ws = new WebSocket('ws://127.0.0.1:' + port + '/bay-live?space=' + space)
    sockets.push(ws)
    const messages: Update[] = []
    const send = (msg: object) => ws.send(JSON.stringify(msg))
    ws.onmessage = (e) => messages.push(JSON.parse(e.data))
    await once(ws, 'open')
    async function get(type = 'room') {
      await expect.poll(() => messages.some((m) => m.type === type)).toBe(true)
      return messages.splice(
        messages.findIndex((m) => m.type === type),
        1,
      )[0]
    }
    send({ type: 'hello', name })
    await get('welcome')
    await get()
    return { get, send, ws, messages }
  }
  try {
    const a = await connect('river', 'A'),
      b = await connect('river', 'B'),
      c = await connect('hill', 'C')
    expect((await a.get()).people).toHaveLength(2)
    a.send({ type: 'festival', action: 'start' })
    const visit = (await b.get('festival')).festival
    expect(visit).toMatchObject({ pets: 0, goal: 20, outcome: 'playing' })
    await a.get('festival')
    a.send({ type: 'festival', action: 'pet', id: visit.id })
    expect((await b.get('festival')).festival.pets).toBe(1)
    await a.get('festival')
    b.send({ type: 'festival', action: 'pet', id: visit.id })
    expect((await a.get('festival')).festival).toMatchObject({ pets: 2, helpers: 2 })
    await b.get('festival')
    a.send({ type: 'move', area: 'commons', x: 420, y: 350, step: 2, facing: 'right' })
    expect((await b.get('move')).person).toMatchObject({ name: 'A', x: 420, area: 'commons' })
    const end = Date.now() + 60000
    const cup = { rim: 28, belly: 25, tall: 43, glaze: 1, stamp: 2 }
    const pet = Array(144).fill('#ffcc77')
    a.send({ type: 'status', activity: 'office', task: 'Sketch', end, desk: 1, cup, pet })
    expect((await b.get()).people[0]).toMatchObject({ end, desk: 1, task: 'Sketch', cup, pet })
    b.send({ type: 'status', activity: 'office', task: 'Write', end, desk: 1 })
    expect((await b.get()).people[1].desk).not.toBe(1)
    a.send({ type: 'chat', body: 'Meet at the table?' })
    expect((await b.get()).notes.at(-1)?.body).toBe('Meet at the table?')
    a.send({ type: 'invite', dest: 'games', delay: 300000 })
    const invite = (await b.get()).invites[0]
    expect(invite.at).toBeGreaterThan(Date.now() + 295000)
    b.send({ type: 'rsvp', id: invite.id })
    expect((await b.get()).invites[0].going).toHaveLength(2)
    a.send({ type: 'status', activity: 'games' })
    await b.get()
    b.send({ type: 'status', activity: 'games' })
    await b.get()
    a.send({ type: 'flip', index: 4 })
    expect((await a.get('table')).board).toEqual((await b.get('table')).board)
    b.send({ type: 'flip', index: 12 })
    const update = (await a.get('table')).board
    expect(update.turns).toBe(1)
    expect(update).toEqual((await b.get('table')).board)
    a.ws.close()
    expect((await b.get()).invites).toHaveLength(0)
    expect(c.messages).toEqual([])
  } finally {
    for (const ws of sockets) ws.close()
    server.close()
  }
})
