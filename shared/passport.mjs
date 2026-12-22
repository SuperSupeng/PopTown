// A recovery code must never be mistaken for a temporary device handoff.
export function parsePassportCode(input) {
  if (typeof input !== 'string' || input.length > 80) return null
  const code = input.trim().toUpperCase().replace(/[\s-]/g, '')
  if (/^[0-9A-F]{32}$/.test(code)) return { action: 'redeem', hex: code }
  if (/^PTR[0-9A-F]{32}$/.test(code)) return { action: 'recover', hex: code.slice(3) }
  return null
}

export const passportFields = Object.freeze({
  passport: '',
  issue: 'profile',
  redeem: 'code',
  revoke: '',
  backup: 'profile',
  recover: 'code',
  received: '',
  forgetBackup: '',
})

export const returnsSecret = (action) => ['issue', 'redeem', 'backup', 'recover'].includes(action)

export const profileAvatars = Object.freeze(
  /** @type {const} */ ([
    'hacker_lime',
    'founder_lilac',
    'builder_cyan',
    'designer_indigo',
    'maker_amber',
    'explorer_coral',
    'researcher_sage',
    'artist_rose',
    'nomad_teal',
    'investor_noir',
    'musician_gold',
    'robot_mint',
  ]),
)
export const profileMoods = Object.freeze(['strolling', 'coffee_break', 'vibing', 'open_to_chat', 'creating'])
