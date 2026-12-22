import { isPage, isCloudRequest } from './routes.mjs'

export function checkOrigin(request, env) {
  const domain =
    typeof env.POPTOWN_PUBLIC_DOMAIN === 'string' ? env.POPTOWN_PUBLIC_DOMAIN.trim().toLowerCase() : ''
  const project =
    typeof env.POPTOWN_PAGES_HOST === 'string' ? env.POPTOWN_PAGES_HOST.trim().toLowerCase() : ''
  const url = new URL(request.url)
  const host = url.hostname.toLowerCase()
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(host)
  if (!local && domain && host !== domain && (!project || host !== project))
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
  // Browser identities and private drafts live under one canonical origin.
  if (!local && ((domain && project && host === project) || url.protocol !== 'https:')) {
    url.protocol = 'https:'
    if (domain) url.host = domain
    return Response.redirect(url.href, 308)
  }

  return null
}

const notFound = () =>
  Response.json({ error: 'Not found' }, { status: 404, headers: { 'cache-control': 'no-store' } })

export default {
  async fetch(request, env) {
    const rejection = checkOrigin(request, env)
    if (rejection) return rejection
    const url = new URL(request.url)
    const path = url.pathname
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (isCloudRequest(path)) {
      const origin = request.headers.get('origin')
      if (origin && origin !== url.origin) return new Response('Invalid origin', { status: 403 })
      if (!env.TOWN_BACKEND) {
        return Response.json(
          { error: '小镇服务暂未连接。' },
          { status: 503, headers: { 'cache-control': 'no-store' } },
        )
      }
      return env.TOWN_BACKEND.fetch(request)
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return notFound()
    const controller = path === '/controller/build.html' || path === '/controller/build'
    const cafe = path === '/cup/index.html' || path === '/cup/'
    if (path === '/cup') return Response.redirect(url.origin + '/cup/' + url.search, 302)
    if (path === '/index.html') return Response.redirect(url.origin + '/town' + url.search, 302)
    if (
      !isPage(path) &&
      !controller &&
      !cafe &&
      !/^\/(assets|cup|controller)\/[^.]/.test(path) &&
      path !== '/favicon.svg'
    )
      return notFound()
    if (isPage(path)) url.pathname = '/'
    if (controller) url.pathname = '/controller/build'
    if (cafe) url.pathname = '/cup/'
    const asset = await env.ASSETS.fetch(new Request(url.href, request))
    if (!asset.ok && asset.status !== 304) return notFound()
    const headers = new Headers(asset.headers)
    headers.set('x-content-type-options', 'nosniff')
    headers.set('referrer-policy', 'same-origin')
    headers.set('x-frame-options', 'SAMEORIGIN')
    headers.set('permissions-policy', 'camera=(self), microphone=(self), serial=(self), geolocation=()')
    if (controller || cafe || isPage(path)) {
      const scripts = controller ? (env.CONTROLLER_HASHES ?? '__CONTROLLER_HASHES__') : "'wasm-unsafe-eval'"
      const socket = local ? 'ws://' : 'wss://'
      headers.set(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "object-src 'none'",
          "base-uri 'none'",
          "frame-ancestors 'self'",
          "script-src 'self' " + scripts,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "media-src 'self' blob:",
          "worker-src 'self' blob:",
          "connect-src 'self' " + socket + url.host,
          "form-action 'self'",
        ].join('; '),
      )
      headers.set('cache-control', 'no-cache')
    }
    if (/\.(py|hex)$/.test(path)) headers.set('Content-Disposition', 'attachment')
    if (path.endsWith('.mjs')) headers.set('Content-Type', 'text/javascript')
    if (path.endsWith('.wasm')) headers.set('Content-Type', 'application/wasm')
    return new Response(asset.body, { status: asset.status, headers })
  },
}
