import { boardPlans, localMeeting, meetingTime } from '../src/game/boardPlans'
import { describe, expect, it, vi, afterEach } from 'vitest'
import { mountStreet, type StreetState } from '../src/game/street/streetController'
import { districts } from '../src/game/street/streetMaps'
import { continuations, sourceFor, type Item } from '../src/game/trails/trailMap'
import { persistTimer, restoreTimer, storedTimer } from '../src/game/trails/deskMemory'
import {
  brewFromSteps,
  civicRoute,
  imprint,
  initialExhibit,
  inviteTopic,
  meetingPlaces,
  relayNotes,
} from '../src/game/trails/trailRelay'
import { valleyPattern, valleyGift } from '../src/game/trails/TrailWellness'
import { scoreFor } from '../src/game/trails/trailScore'
import { lights } from '../src/game/trails/TrailToys'

const item: Item = {
  id: 'a',
  kind: 'mat',
  from: 'picnic',
  to: 'board',
  data: { cells: [8, 1, 10] },
  mine: false,
  parentId: null,
  author: '',
  text: 'lunch',
  title: 'noon',
  createdAt: 1,
  stars: 0,
}
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Material arriving at a different shop', () => {
  it('shows multi-step public remixes in pocket order without inferring missing or private links', () => {
    const source = { ...item, mine: true }
    const reply = { ...item, id: 'b', parentId: 'a' }
    const next = { ...item, id: 'c', parentId: 'b' }
    const privateCopy = { ...item, id: 'd', parentId: 'b', local: true, mine: true }
    const other = { ...item, id: 'e', parentId: 'd' }
    expect(continuations([next, other, privateCopy, reply, source])).toEqual([next, reply])
    expect(continuations([next, source])).toEqual([])
  })
  it('uses the work itself in exhibitions, itineraries and appointment cards', () => {
    const collection = [
      item,
      { ...item, id: 'b', from: 'library' as const },
      { ...item, id: 'c', from: 'zen' as const },
    ]
    const incoming = sourceFor(item)
    expect(meetingPlaces[inviteTopic(incoming)]).toBe('picnic')
    expect(initialExhibit(incoming, collection)).toEqual(['a'])
    expect(civicRoute({ exhibit: ['a', 'c', 'b'] }, collection)).toEqual(['picnic', 'zen', 'library'])
    expect(civicRoute({ route: ['office', 'pier', 'coffee'] }, [])).toEqual(['office', 'pier', 'coffee'])
    expect(relayNotes({ kind: 'invite', at: '18:15' })).not.toEqual(
      relayNotes({ kind: 'invite', at: '18:30' }),
    )
    expect(relayNotes({ route: ['office', 'pier', 'coffee'] })).not.toEqual(
      relayNotes({ route: ['office', 'zen', 'tea'] }),
    )
    const local = sourceFor({ ...item, local: true })
    expect(local).toMatchObject({ sourceTitle: '', sourceText: '', sourceId: '' })
    expect(initialExhibit(local, collection)).toEqual([])
  })
  it('turns each contributor to a three-part monster into a visible stamp and carries bookmark pixels into a signal', () => {
    const pixels = Array(24).fill('000000000000')
    pixels[0] = '100000000000'
    pixels[11] = '020000000000'
    pixels[23] = '003000000000'
    const motif = imprint({ pixels })
    expect(motif?.filter(Boolean)).toEqual(['#3d2939', '#ee7863', '#f4ba47'])
    expect(imprint({ pixels: [{}] })).toBeUndefined()
    const grid = motif?.slice() ?? []
    expect(lights({ kind: 'bookmark', book: 1, page: 3, grid })).not.toEqual(
      lights({ kind: 'bookmark', book: 2, page: 2, grid }),
    )
    grid[0] = ''
    expect(relayNotes({ grid })).not.toEqual(relayNotes({ motif }))
  })
  it('keeps the original melody while every valley stop responds to the last player’s chosen steps', () => {
    const base = scoreFor('vinyl')
    const trace = (petal: number) => {
      const pond = valleyGift('zen', base, Array(16).fill(petal))
      const yoga = valleyPattern('yoga', scoreFor('camp', pond), pond)
      const poses = valleyGift('yoga', base, yoga)
      const gym = valleyPattern('gym', scoreFor('stage', poses), poses)
      const drum = valleyGift('gym', base, gym)
      expect(drum.notes).toEqual(base.notes)
      return { yoga, gym, recipe: brewFromSteps(drum) }
    }
    const a = trace(1),
      b = trace(4)
    expect(a.yoga).not.toEqual(b.yoga)
    expect(a.gym).not.toEqual(b.gym)
    expect(a.recipe).not.toEqual(b.recipe)
    expect(brewFromSteps({ beat: ['bad'] })).toBeUndefined()
  })
})

describe('Same-tab focus recovery', () => {
  it('restores active timers and never brings a cancelled timer back', () => {
    const map = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => map.get(k),
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
    })
    const saved = { end: Date.now() + 100000, task: 'Quiet time', desk: 2 }
    persistTimer(saved)
    expect(restoreTimer()).toEqual(saved)
    expect(storedTimer(saved, saved.end)).toEqual({ ...saved, task: '' })
    expect(storedTimer({ ...saved, desk: 999 })).toBeUndefined()
    expect(storedTimer({ ...saved, end: Infinity })).toBeUndefined()
    persistTimer()
    expect(restoreTimer()).toBeUndefined()
  })
})

it('can walk the avatar behind a workshop and deliver a carried work exactly once, without opening the legacy store', async () => {
  let frame: FrameRequestCallback = () => {}
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), { devicePixelRatio: 1, matchMedia: () => ({ matches: false }) }),
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
    frame = f
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 840,
    clientHeight: 472,
    getContext: () => ({ setTransform() {} }),
  })
  const state = { paused: true, enter: vi.fn() } as unknown as StreetState
  const arrived = vi.fn(),
    deliver = vi.fn()
  const map = { ...districts.commons, load: async () => () => {} }
  const scene = mountStreet(
    map,
    canvas as unknown as HTMLCanvasElement,
    { style: {} } as HTMLElement,
    () => state,
    () => {},
    () => {},
  )
  try {
    await Promise.resolve()
    let now = performance.now()
    const advance = () => {
      for (let n = 0; n < 180; n++) frame((now += 50))
    }
    scene.visit('office', arrived, true)
    advance()
    expect(arrived).toHaveBeenCalledTimes(1)
    scene.visit('library', deliver)
    advance()
    expect(deliver).not.toHaveBeenCalled()
    state.paused = false
    advance()
    expect(deliver).toHaveBeenCalledTimes(1)
    expect(state.enter).not.toHaveBeenCalled()
    scene.visit('games', deliver)
    scene.visit('diner')
    advance()
    expect(deliver).toHaveBeenCalledTimes(1)
    expect(state.enter).toHaveBeenCalledWith('diner')
  } finally {
    scene.destroy()
  }
})

describe('Board reminders', () => {
  const meeting: Item = {
    ...item,
    kind: 'invite',
    from: 'board',
    id: 'post',
    data: { day: '2030-06-08', at: '18:30', startsAt: 1907145000000 },
  }
  const join: Item = { ...item, kind: 'rsvp', from: 'board', id: 'reply', mine: true, parentId: meeting.id }
  it('records the host clock once and rejects impossible calendar dates', () => {
    expect(localMeeting('2030-06-08', '18:30')).toBe(+new Date(2030, 5, 8, 18, 30))
    expect(localMeeting('2030-02-30', '18:30')).toBeUndefined()
    expect(localMeeting('2030-06-08', '26:30')).toBeUndefined()
    expect(meetingTime(meeting.data)).toBe(meeting.data.startsAt)
    expect(meetingTime({ day: '2030-06-08', at: '18:30' })).toBe(+new Date(2030, 5, 8, 18, 30))
  })
  it('rebuilds reminders from a fresh shelf for the host and their registered guests only', () => {
    expect(boardPlans([{ ...meeting, mine: true }])).toEqual([
      expect.objectContaining({ id: 'post', host: true }),
    ])
    expect(boardPlans([meeting, join])).toEqual([
      expect.objectContaining({ id: 'post', host: false, at: meeting.data.startsAt }),
    ])
    expect(boardPlans([meeting])).toEqual([])
    expect(boardPlans([join])).toEqual([])
    expect(boardPlans([meeting, { ...join, mine: false }])).toEqual([])
    expect(boardPlans([meeting, { ...join, local: true }])).toEqual([])
    expect(boardPlans([{ ...meeting, mine: true, local: true }])).toEqual([])
  })
})
