import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { generateOvernightGazette } from '../src/core/gazette'
import { POCKET_CATALOG } from '../src/core/pocket'

describe('Pocket Wearables & Overnight Gazette', () => {
  it('has generated procedural PNG sprites for every wearable hat and handheld item', () => {
    const assetDir = resolve(process.cwd(), 'public', 'assets', 'poptown')
    const wearables = POCKET_CATALOG.filter((item) => item.slot === 'hat' || item.slot === 'handheld')
    expect(wearables.length).toBeGreaterThanOrEqual(10)
    for (const item of wearables) {
      expect(item.spriteKey).toBeTruthy()
      expect(existsSync(resolve(assetDir, `${item.spriteKey}.png`)), `Missing ${item.spriteKey}.png`).toBe(true)
    }
  })

  it('generates a complete bilingual Overnight Gazette with souvenir drop', async () => {
    const issue = await generateOvernightGazette({
      residentName: 'Mina',
      residentAvatar: 'hacker_lime',
      equippedHat: 'tv_helmet',
      neighbors: [],
      issueNumber: 3,
      seed: 12345,
    })
    expect(issue.issueNumber).toBe(3)
    expect(issue.events).toHaveLength(3)
    expect(issue.souvenirItemId).toBeTruthy()
    expect(issue.headline.zh).toContain('Mina')
    expect(issue.headline.en).toContain('Mina')
  })
})
