import { commandFetch } from '../lib/commandFetch'
import { existingTraveler, traveler, switchTraveler, canKeepIdentity, localTagKey } from './traveler'
import { portrait, loadProfile, profileKey, type Portrait } from './profile'

export type Device = { id: string; current: boolean; label: string; created: number; expires: number }
export type Account = { rooms?: string[]; hint: string; profile: Portrait; revision: number; devices: Device[] }
export type Options = { enabled: boolean; claimed: boolean }
export type Proof = { intention: 'login' | 'register'; grant: string; localTag: string }
export class AccountError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export const signedIn = () => existingTraveler()?.startsWith('ptd_') === true
let revision = 0
export const profileVersion = () => revision

export async function account<T>(action?: object, token = traveler()): Promise<T> {
  const response = await commandFetch('/account-api', {
    method: action ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: { Authorization: 'Bearer ' + token, ...(action ? { 'Content-Type': 'application/json' } : {}) },
    body: action ? JSON.stringify(action) : undefined,
  })
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error()
  const result = await response.json()
  if (!response.ok) throw new AccountError(result.error, response.status)
  return result
}
export async function enterAccount(challenge: string, proof: Proof, expired: boolean) {
  if (!canKeepIdentity()) throw Error()
  const current = traveler()
  if (expired && signedIn() && localStorage.getItem(localTagKey) !== proof.localTag)
    throw new AccountError('本机草稿属于另一个账号，请使用原邮箱登录。如需切换账号，请先退出本机身份。', 409)
  const result = await account<Account & { id: string; sameGuest: boolean }>(
    {
      action: 'finish',
      challenge,
      intention: proof.intention,
      grant: proof.grant,
      ...(proof.intention === 'register' ? { profile: portrait(loadProfile()) } : {}),
    },
    current,
  )
  // Confirm that the browser accepted the session cookie before replacing
  // the local guest marker. A blocked cookie must never look like a login.
  await account<Account>(undefined, result.id)
  if (existingTraveler() !== current) throw Error()
  switchTraveler(
    result.id,
    result.profile,
    false,
    result.sameGuest ? 'upgrade' : expired ? 'resume' : 'login',
    proof.localTag,
  )
}

export async function refreshAccount(initial: boolean) {
  const token = existingTraveler()
  if (!token || !signedIn()) return
  const value = await account<Account>(undefined, token)
  if (token !== existingTraveler() || value.revision <= revision) return
  const patch = portrait(value.profile)
  if (initial) localStorage.setItem(profileKey, JSON.stringify({ ...loadProfile(), ...patch }))
  else window.dispatchEvent(new CustomEvent('town:account-profile', { detail: patch }))
  revision = value.revision
}
export async function saveAccountProfile(profile: Portrait, version: number) {
  const token = traveler()
  const next = await account<Account>({ action: 'profile', revision: version, profile }, token)
  if (token !== existingTraveler()) throw Error()
  revision = next.revision
}
