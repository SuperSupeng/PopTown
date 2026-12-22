// Identical in-flight submissions share one request. After an uncertain result
// only a short-lived fingerprint and random key remain, never a response body,
// chat message or credential. A confirmed result ends this logical operation.
type Retry = { key: string; until: number }
const unknown = new Map<string, Retry>()
const active = new Map<string, Promise<Response>>()

async function submit(url: string, init: RequestInit, headers: Headers, signature: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(signature))
  const fingerprint = Array.from(new Uint8Array(bytes), (v) => v.toString(16).padStart(2, '0')).join('')
  const now = Date.now()
  for (const [id, retry] of unknown) if (retry.until <= now) unknown.delete(id)
  const key = unknown.get(fingerprint)?.key || crypto.randomUUID()
  headers.set('Idempotency-Key', key)
  const uncertain = () => {
    if (unknown.size >= 64) unknown.delete(unknown.keys().next().value!)
    unknown.set(fingerprint, { key, until: Date.now() + 120_000 })
  }
  try {
    const response = await fetch(url, { ...init, headers })
    // Reading the body is part of delivery. A dropped stream after headers
    // must preserve the original key for a manual retry.
    const body = await response.arrayBuffer()
    if (response.status >= 500 || response.status === 408) uncertain()
    else unknown.delete(fingerprint)
    return new Response(body.byteLength ? body : null, { status: response.status, headers: response.headers })
  } catch (error) {
    uncertain()
    throw error
  }
}

export async function commandFetch(url: string, init: RequestInit): Promise<Response> {
  const response = await perform(url, init)
  if (
    response.status === 401 &&
    typeof window !== 'undefined' &&
    /^\/(?:world|market|cup|trail|harbor|meet|play|scout)-api(?:\?|$)/.test(url)
  ) {
    const marker = new Headers(init.headers).get('Authorization')
    if (
      marker &&
      marker === 'Bearer ' + localStorage.getItem('poptown.cup.token') &&
      response.headers.get('X-PopTown-Identity') === 'expired'
    )
      window.dispatchEvent(new Event('town:identity-expired'))
  }
  return response
}

async function perform(url: string, init: RequestInit): Promise<Response> {
  const options: RequestInit = {
    ...init,
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: init.signal ?? AbortSignal.timeout(20_000),
  }
  if (init.method !== 'POST') return fetch(url, options)
  const headers = new Headers(init.headers)
  const signature = JSON.stringify([url, headers.get('Authorization'), init.body])
  const current = active.get(signature)
  if (current) return (await current).clone()
  const pending = submit(url, options, headers, signature)
  active.set(signature, pending)
  try {
    return (await pending).clone()
  } finally {
    active.delete(signature)
  }
}
