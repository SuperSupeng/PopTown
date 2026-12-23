// Exercise the production bundle against a private Node test server using Chrome.
// Uses two temporary browser contexts, never the developer's account.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { createSite } from '../server/site.mjs'

const load = createRequire(resolve(process.env.POPTOWN_BROWSER_DIR || '.', 'package.json'))
const { chromium } = load('playwright-core')
const dir = mkdtempSync(join(tmpdir(), 'poptown-street-'))
const site = createSite({ dbFile: join(dir, 'town.sqlite'), craftFile: join(dir, 'crafts.json') })
const errors = []
let browser
try {
  site.server.listen(0, '127.0.0.1')
  await once(site.server, 'listening')
  const origin = 'http://127.0.0.1:' + site.server.address().port
  const town = origin + '/town?lang=zh&space=two'
  const owner = randomUUID()
  const response = await fetch(origin + '/world-api?space=two', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + owner, 'content-type': 'application/json' },
    body: JSON.stringify({
      action: 'open',
      rule: {
        site: 'coffee',
        game: 'gallery',
        theme: 'sun',
        medium: 'text',
        title: '海风小屋',
        prompt: '留下你的故事',
        at: 0,
        hours: 3,
        cycle: 'always',
      },
    }),
  })
  assert.equal(response.status, 200)
  const {
    detail: { id },
  } = await response.json()
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  async function visit(token, width, height, query = '') {
    const context = await browser.newContext({
      viewport: { width, height },
      locale: 'zh-CN',
      hasTouch: width < 600,
    })
    await context.addInitScript((value) => localStorage.setItem('poptown.cup.token', value), token)
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(45000)
    await page.goto(town + query)
    await page.locator('.west .eye-toggle:not(:disabled)').waitFor({ state: 'attached' })
    return page
  }
  const button = (page, name) => page.getByRole('button', { name, exact: true })
  const ownerPage = await visit(owner, 1280, 800)
  const menu = (page) => page.locator('.west-tools [aria-expanded=false]').click()
  await ownerPage.locator('.eye-toggle').click()
  await ownerPage.locator('main[data-view=eye]').waitFor()
  await ownerPage.keyboard.press('v')
  await ownerPage.locator('main[data-view=map]').waitFor()
  await menu(ownerPage)
  const settings = ownerPage.locator('.west-settings')
  await settings.locator('select').first().selectOption('winter')
  await settings.locator('select').last().selectOption('snow')
  await settings.locator('button[aria-pressed]').click()
  await settings.locator('button[aria-pressed=true]').waitFor()
  await settings.locator('.district-version').click()
  await ownerPage.locator('[data-edition=classic] .eye-toggle:not(:disabled)').waitFor()
  await ownerPage.reload()
  await ownerPage.locator('[data-edition=classic] .eye-toggle:not(:disabled)').waitFor()
  await menu(ownerPage)
  await ownerPage.locator('.district-version').click()
  await ownerPage.locator('[data-edition=current] .eye-toggle:not(:disabled)').waitFor()
  await menu(ownerPage)
  await ownerPage.locator('.street-destinations button').filter({ hasText: '咖啡' }).click()
  await button(ownerPage, '切换店铺').click()
  await ownerPage.locator('dialog button').filter({ hasText: '海风小屋' }).click()
  await button(ownerPage, '布置').click()
  await ownerPage.locator('.decor-swatches [data-palette=indigo]').click()
  await ownerPage.locator('.decor-plan select').first().selectOption('lamp')
  await button(ownerPage, '保存布置').click()
  await ownerPage.locator('.shop-decor').waitFor({ state: 'hidden' })
  await ownerPage.locator('.indoor-use').click()
  await ownerPage.locator('dialog .lv-panorama').waitFor()
  const visitor = await visit(randomUUID(), 390, 844, '&place=' + id)
  await button(visitor, '走进这家店').tap()
  const room = visitor.locator('.indoor:not([hidden])')
  await room.waitFor()
  assert.equal(await room.locator('strong').innerText(), '海风小屋')
  assert.equal(await button(visitor, '布置').count(), 0)
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await visitor.setViewportSize({ width, height })
    for (const el of await room.locator('button,canvas').all()) {
      const box = await el.boundingBox()
      assert.ok(
        box &&
          box.x >= -1 &&
          box.y >= -1 &&
          box.x + box.width <= width + 1 &&
          box.y + box.height <= height + 1,
      )
    }
  }
  const canvas = room.locator('canvas')
  const box = await canvas.boundingBox()
  await canvas.tap({ position: { x: box.width * 0.2, y: box.height * 0.4 } })
  await room.getByText('灯熄了。').waitFor()
  await button(visitor, '离开').tap()
  await menu(visitor)
  await visitor.locator('.street-destinations button').filter({ hasText: '溪畔工坊' }).tap()
  await visitor.locator('[data-district=commons] .eye-toggle:not(:disabled)').waitFor()
  await menu(visitor)
  await visitor.locator('.street-destinations button').filter({ hasText: '图书馆' }).tap()
  await visitor.locator('.indoor-use').tap()
  await visitor.locator('dialog[open]').waitFor()
  await visitor.locator('dialog[open] .pt-modal-close').tap()
  await button(visitor, '离开').tap()
  await visitor.locator('main.west:not([hidden])').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS Chrome district rollback, audio, decor and two visitors with touch and keyboard')
} finally {
  await browser?.close()
  await site.shutdown()
  rmSync(dir, { recursive: true, force: true })
}
