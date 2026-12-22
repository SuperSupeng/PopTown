import { describe, expect, it, vi, afterEach } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { sketch } from '../shared/blueprint.mjs'
import { WorldPlace } from '../src/game/living/WorldPlace'
import { Studio } from '../src/game/living/WorldStudio'
import { Home, Post } from '../src/game/living/WorldHome'
import { type PlaceDetail, type World } from '../src/game/living/worldClient'
import { Visual } from '../src/game/living/WorldArt'

const rule = sketch('在海边「陌生朋友」开交换小店，换一句话')
const p: PlaceDetail = {
  id: '1',
  rule,
  requests: 0,
  count: 0,
  mine: false,
  created: 1,
  archived: false,
  requested: false,
  following: false,
  open: true,
  items: [],
}
const world: World = { now: 1, places: [p], houses: [], screened: [], collection: [], inbox: [] }
const empty = () => {}
const props = {
  world,
  lang: 'zh' as const,
  send: async () => world,
  busy: false,
  visit: empty,
  back: empty,
  leave: empty,
  focus: '',
  goHome: empty,
}
afterEach(() => vi.unstubAllGlobals())
describe('residents can enter real views', () => {
  it('previews a non-executing imported rule at the correct location in the shop editor', () => {
    const html = render(
      createElement(Studio, {
        ...props,
        initial: { ...rule, title: '<script>alert()</script>' },
        submit: empty,
      }),
    )
    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('<script>')
    expect(html).toContain('确认，在镇上开店')
    expect(html).toContain('匿名交换')
  })
  it('renders every supported game and loads a private table without public copy controls', () => {
    vi.stubGlobal('location', { origin: 'https://example.org' })
    for (const game of ['swap', 'gallery', 'relay', 'guess', 'garden'] as const) {
      const privateGame = game === 'swap' || game === 'guess'
      const html = render(
        createElement(WorldPlace, {
          ...props,
          p: {
            ...p,
            rule: { ...rule, game },
            items: [
              {
                id: 'c',
                text: 'note',
                cells: null,
                mine: false,
                created: 1,
                place: p.id,
                watered: 0,
                saved: 0,
                medium: 'text',
              },
            ],
          },
        }),
      )
      expect(html).toContain('邀请朋友')
      expect(html.includes('摆在家里')).toBe(!privateGame)
      expect(html.includes('给自己取个临时化名')).toBe(game === 'guess')
    }
  })
  it('defaults to a private house and a pass-free inbox, with no fabricated receipt', () => {
    vi.stubGlobal('location', { origin: 'https://example.org' })
    const home = render(createElement(Home, props))
    expect(home).toContain('只有自己')
    expect(home).not.toContain('checked=')
    const post = render(createElement(Post, { ...props, review: empty }))
    expect(post).toContain('签发 7 天寻访证')
    expect(post).not.toContain('pt.visit.')
    expect(post).not.toContain('有人给花浇了水')
  })
  it('renders the actual 64 cell artwork on wall, shelf and shop surfaces', () => {
    const html = render(
      createElement(Visual, {
        art: {
          id: 'a',
          text: 'art',
          cells: Array(64).fill(1),
          mine: false,
          created: 1,
          place: p.id,
          watered: 0,
          saved: 0,
          medium: 'pixel',
        },
      }),
    )
    expect(html.match(/<rect/g)).toHaveLength(64)
  })
})
