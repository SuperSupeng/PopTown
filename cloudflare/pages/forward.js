import { checkOrigin } from '../../shared/site.mjs'

// The public Pages origin stays fixed between Worker releases.
export default {
  async fetch(request, env) {
    const rejection = checkOrigin(request, env)
    if (rejection) return rejection
    if (!env.TOWN_BACKEND) return new Response('Unavailable', { status: 503 })
    return env.TOWN_BACKEND.fetch(request)
  },
}
