import gateway from '../shared/site.mjs'
import backend from './index'
export { PopTownRoomDO } from './index'

// Wrangler substitutes these literals when bundling the tested site.
declare const POPTOWN_BUILD: string
declare const POPTOWN_CONTROLLER_CSP: string

export default {
  async fetch(request, env) {
    const response = await gateway.fetch(request, {
      ASSETS: env.ASSETS,
      CONTROLLER_HASHES: POPTOWN_CONTROLLER_CSP,
      TOWN_BACKEND: { fetch: () => backend.fetch(request, env) },
    })
    // Never reconstruct WebSocket upgrades or responses carrying cookies.
    const path = new URL(request.url).pathname
    if (response.status !== 200 || (path !== '/readyz' && path !== '/town')) return response
    const result = new Response(response.body, response)
    result.headers.set('x-poptown-commit', POPTOWN_BUILD)
    return result
  },
} satisfies ExportedHandler<Env & { ASSETS: Fetcher }>
