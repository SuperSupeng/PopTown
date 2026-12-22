import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import Remote from '../src/game/remote/Remote'
import { RemoteGames } from '../src/game/remote/RemoteGames'
import RemotePhone from '../src/game/remote/RemotePhone'
import { games, type Game } from '../src/game/remote/remotePad'

it('renders the unpaired phone safely and exposes the seven host games without granting sensor access', () => {
  vi.stubGlobal('location', new URL('https://town.example/remote?lang=en'))
  try {
    expect(renderToStaticMarkup(createElement(RemotePhone))).toContain('Scan the code')
    const host = renderToStaticMarkup(createElement(Remote, { lang: 'en', close() {} }))
    for (const mode of Object.keys(games) as Game[]) {
      expect(host).toContain(games[mode][1])
      const output = renderToStaticMarkup(createElement(RemoteGames, {
        mode, en: true, controller: { current() {} }, send: () => true, cells: '', setCells() {}, close() {},
      }))
      expect(output).not.toContain('<video')
      expect(output).toMatch(/<(?:input|button)/)
    }
  } finally {
    vi.unstubAllGlobals()
  }
})
