// Real browser smoke test against an ephemeral localhost town. No saved user
// profiles, production hosts, screenshots or trace files containing codes.
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import { accountMail, signInMessage } from '../server/account-mail.mjs'
import { createSite } from '../server/site.mjs'

const load = createRequire(resolve(process.env.POPTOWN_BROWSER_DIR || '.', 'package.json'))
const { chromium } = load('playwright-core')
const directory = mkdtempSync(join(tmpdir(), 'pt-resident-'))
let latest
const mail = accountMail({ POPTOWN_IDENTITY_KEY: randomBytes(32).toString('hex') }, async ({ code }) => {
  latest = code
})
const sitePath = join(directory, 'town.sqlite')
const site = createSite({
  mail,
  craftFile: join(directory, 'art.json'),
  dbFile: sitePath,
})
let browser
try {
  site.server.listen(0, '127.0.0.1')
  await once(site.server, 'listening')
  const origin = 'http://127.0.0.1:' + site.server.address().port
  const url = origin + '/town?lang=zh&space=river'
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const preview = await browser.newPage()
  for (const width of [320, 375, 1024]) {
    await preview.setViewportSize({ width, height: 720 })
    for (const lang of ['zh', 'en']) {
      const digits = '003721'
      await preview.setContent(signInMessage(digits, lang).html)
      const pin = preview.getByText(digits, { exact: true })
      assert.equal(await pin.innerText(), digits)
      assert.ok(await pin.evaluate((el) => el.scrollWidth <= el.clientWidth && el.offsetHeight <= 48))
      assert.ok(await preview.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.equal(await preview.locator('img, a, script').count(), 0)
    }
  }
  await preview.close()
  console.log('PASS Chinese and English email layouts at 320, 375 and 1024px')
  const button = (page, name) => page.getByRole('button', { name, exact: true })
  const me = (page) => button(page, '我的 · 个人资料和镇民护照')
  async function device(width, height) {
    const context = await browser.newContext({
      viewport: { width, height },
      locale: 'zh-CN',
      hasTouch: width < 500,
    })
    const page = await context.newPage()
    page.setDefaultTimeout(30000)
    await page.goto(url)
    await button(page, '取个昵称').waitFor()
    const bar = await page.locator('.west-tools').boundingBox()
    const profile = await me(page).boundingBox()
    assert.ok(bar && profile && profile.x + profile.width <= width && profile.x >= 0)
    assert.ok(await page.locator('.west-tools').evaluate((node) => node.scrollWidth <= node.clientWidth + 1))
    return page
  }
  // Exercise the actual canvas and observe the public minimap marker.
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    const walk = await device(width, height)
    const errors = []
    walk.on('pageerror', (err) => errors.push(err.name))
    await button(walk, '收起提示').click()
    await walk.locator('.west-loading').waitFor({ state: 'hidden' })
    const canvas = walk.locator('main.west canvas')
    await canvas.waitFor()
    const pin = walk.locator('.west-map span')
    const start = await pin.evaluate((node) => parseFloat(node.style.top))
    assert.ok(start > 80 && start < 83)
    const shot = () =>
      canvas.evaluate((node) => {
        const { a, e, f } = node.getContext('2d').getTransform()
        return { a, e, f, w: node.width / a, h: node.height / a }
      })
    const before = await shot()
    assert.ok(before.w < 1260 && before.h < 850)
    assert.ok(before.w > (width < 500 ? 370 : 1150) && before.h > 650)
    assert.ok(54 / before.h < 0.09, 'walker should leave room for the plaza')
    // Sample the harbor water while the avatar and camera are stationary.
    const movingWater = await canvas.evaluate(async (node) => {
      const ctx = node.getContext('2d')
      const { a, e, f } = ctx.getTransform()
      const sample = () => ctx.getImageData(740 * a + e, 895 * a + f, 190 * a, 42 * a).data
      const pixels = sample()
      for (let n = 0; n < 12; n++) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        if (sample().some((v, i) => Math.abs(pixels[i] - v) > 12)) return true
      }
      return false
    })
    assert.ok(movingWater, 'the water should move while standing still')
    const box = await canvas.boundingBox()
    const tapCanvas = async (x, y) => {
      const device = width < 500 ? walk.touchscreen : walk.mouse
      const px = box.x + box.width * x,
        py = box.y + box.height * y
      if (width < 500) await device.tap(px, py)
      else await device.click(px, py)
    }
    const mode = async (name) => walk.locator('main.west[data-view=' + name + ']').waitFor()
    const position = () => pin.evaluate((n) => [n.style.left, n.style.top])
    const initial = await position()
    await tapCanvas(
      (830 * before.a + before.e) / (before.w * before.a),
      (737 * before.a + before.f) / (before.h * before.a),
    )
    await mode('eye')
    await walk.waitForFunction(
      () => document.querySelector('.west-map span').style.getPropertyValue('--yaw') === '0rad',
    )
    assert.deepEqual(await position(), initial)
    if (width < 500) await button(walk, '返回俯视').click()
    else await walk.keyboard.press('Escape')
    await mode('map')
    assert.deepEqual(await position(), initial)
    if (width < 500) {
      // Aim for the road below the spring regardless of the camera crop.
      await tapCanvas(0.5, (608 + before.f / before.a) / before.h)
      const target = (608 * 100) / 941
      await walk.waitForFunction(
        (y) => Math.abs(parseFloat(document.querySelector('.west-map span').style.top) - y) < 0.4,
        target,
      )
    } else {
      await walk.keyboard.down('ArrowUp')
      await walk.waitForFunction(
        (y) => parseFloat(document.querySelector('.west-map span').style.top) < y - 18,
        start,
      )
      await walk.keyboard.up('ArrowUp')
      assert.ok((await shot()).f > before.f + 8)
    }
    await button(walk, '切换全景与近景').click()
    await walk.waitForFunction(
      (a) =>
        Math.abs(document.querySelector('main.west canvas').getContext('2d').getTransform().a - a) < 0.004,
      Math.max(width / 1672, height / 941),
    )
    if (width >= 500) {
      const ready = (zone) =>
        walk.locator('main.west canvas[data-ready=ready][data-area=' + zone + ']').waitFor()
      await button(walk, '工坊').click()
      await ready('commons')
      await walk.keyboard.down('ArrowUp')
      await ready('valley')
      await walk.keyboard.up('ArrowUp')
      assert.ok(await pin.evaluate((n) => parseFloat(n.style.top) > 69))
      await walk.keyboard.down('ArrowDown')
      await ready('commons')
      await walk.keyboard.up('ArrowDown')
      assert.ok(await pin.evaluate((n) => parseFloat(n.style.top) < 35))
    }
    await button(walk, '第一人称').click()
    await mode('eye')
    if (width < 500) {
      await button(walk, '海湾').click()
      const prev = await pin.evaluate((n) => parseFloat(n.style.top))
      await tapCanvas(0.5, 0.81)
      await walk.waitForFunction(
        (y) => parseFloat(document.querySelector('.west-map span').style.top) < y - 3,
        prev,
      )
      await button(walk, '返回俯视').click()
    } else {
      const x = box.x + box.width * 0.5,
        y = box.y + box.height * 0.5
      await walk.mouse.move(x, y)
      await walk.mouse.down()
      await walk.mouse.move(x - 167, y, { steps: 4 })
      await walk.mouse.up()
      await walk.waitForFunction(
        () => parseFloat(document.querySelector('.west-map span').style.getPropertyValue('--yaw')) > 0.2,
      )
      await button(walk, '海湾').click()
      await walk.locator('main.west[data-view=eye] canvas[data-ready=ready][data-area=bay]').waitFor()
      await walk.keyboard.down('w')
      await walk.waitForFunction(() => parseFloat(document.querySelector('.west-map span').style.top) < 75)
      await walk.keyboard.up('w')
      const moved = await position()
      await walk.keyboard.press('v')
      await mode('map')
      assert.deepEqual(await position(), moved)
    }
    assert.deepEqual(errors, [])
    await walk.context().close()
  }
  console.log(
    'PASS first person, drag, mobile tap, viewpoint continuity, animated harbor, keyboard walking, mobile tap-to-walk, camera tracking, zoom and two-way district transitions',
  )
  const declined = await browser.newPage({ viewport: { width: 320, height: 640 }, locale: 'zh-CN' })
  const invited = await browser.newPage({ viewport: { width: 360, height: 740 }, locale: 'zh-CN' })
  const requests = []
  for (const p of [declined, invited])
    p.on('request', (r) => {
      if (r.url().includes('/care-api')) requests.push(r)
    })
  await declined.goto(url + '&playtest=1')
  await button(declined, '直接游玩，不参加').click()
  await button(declined, '取个昵称').waitFor()
  assert.equal(requests.length, 0)
  await declined.close()
  await invited.goto(url + '&playtest=1')
  await button(invited, '我不会编程，参加').click()
  await button(invited, '取个昵称').waitFor()
  assert.equal(requests.length, 1)
  const resumed = invited
    .waitForEvent('websocket', { predicate: (ws) => ws.url().includes('/bay-live') })
    .then((ws) =>
      ws.waitForEvent('framereceived', { predicate: (event) => /welcome|room/.test(String(event.payload)) }),
    )
  await invited.context().setOffline(true)
  await invited.waitForFunction(() => navigator.onLine === false)
  await invited.context().setOffline(false)
  await resumed
  await invited.close()
  console.log('PASS playtest choice, declined telemetry and offline reconnect')
  const desk = await device(1280, 840)
  await button(desk, '取个昵称').click()
  await desk.getByLabel('昵称', { exact: true }).fill('溪边画家')
  await button(desk, '头像 3').click()
  await button(desk, '保存资料').click()
  await desk.getByRole('dialog').waitFor({ state: 'hidden' })
  await desk.reload()
  await me(desk).click()
  assert.equal(await desk.getByLabel('昵称', { exact: true }).inputValue(), '溪边画家')
  assert.equal(await button(desk, '头像 3').getAttribute('aria-pressed'), 'true')
  await button(desk, '镇民护照').click()
  await button(desk, '使用旧通行码或管理游客身份').click()
  await button(desk, '生成备用恢复码').click()
  const backup = await desk.locator('.hb-code').innerText()
  assert.ok(backup.startsWith('PT-R-'))
  await button(desk, '换设备').click()
  await button(desk, '生成五分钟通行码').click()
  const transfer = await desk.locator('.hb-code').innerText()
  async function signIn(page, code) {
    await button(page, '已有身份？登录').click()
    await button(page, '使用旧通行码或管理游客身份').click()
    const submit = button(page, '登录并切换身份')
    await page.getByLabel('通行码或恢复码', { exact: true }).fill(code)
    assert.ok(await submit.isDisabled())
    await page.getByRole('checkbox').check()
    await Promise.all([page.waitForEvent('load'), submit.click()])
    await me(page).click()
    assert.equal(await page.getByLabel('昵称', { exact: true }).inputValue(), '溪边画家')
    assert.equal(await button(page, '头像 3').getAttribute('aria-pressed'), 'true')
    assert.ok(!page.url().includes(code))
    assert.ok(await page.locator('.resident').evaluate((node) => node.scrollWidth <= node.clientWidth + 1))
  }
  const phone = await device(375, 812)
  await signIn(phone, transfer)
  const replacement = await device(320, 720)
  await signIn(replacement, backup)
  await button(replacement, '镇民护照').click()
  await button(replacement, '使用旧通行码或管理游客身份').click()
  await button(replacement, '生成备用恢复码').waitFor()
  await button(replacement, '返回邮箱登录').click()
  await replacement.getByLabel('常用邮箱', { exact: true }).fill('resident@example.org')
  await button(replacement, '发送验证码').click()
  const code = replacement.getByLabel('6 位邮箱验证码', { exact: true })
  await code.waitFor()
  await code.fill(latest)
  await button(replacement, '验证邮箱').click()
  await Promise.all([replacement.waitForEvent('load'), button(replacement, '保存当前身份').click()])
  await me(replacement).click()
  assert.equal(await replacement.getByLabel('昵称', { exact: true }).inputValue(), '溪边画家')
  await replacement.getByLabel('昵称', { exact: true }).fill('云游画家')
  await button(replacement, '保存资料').click()
  await replacement.getByRole('dialog').waitFor({ state: 'hidden' })
  await me(replacement).click()
  await button(replacement, '镇民护照').click()
  await replacement.getByText('r***@example.org', { exact: true }).waitFor()
  const download = replacement.waitForEvent('download')
  await button(replacement, '导出我的数据').click()
  const file = await download
  assert.match(file.suggestedFilename(), /^PopTown-.*\.json$/)
  const archive = JSON.parse((await import('node:fs')).readFileSync(await file.path(), 'utf8'))
  assert.equal(archive.profile.name, '云游画家')
  assert.ok(!JSON.stringify(archive).includes('ptd_'))
  await replacement.getByText('隐私与小镇公约', { exact: true }).click()
  await replacement.getByText('举报、申诉与体验测试', { exact: false }).click()
  await button(replacement, '我不会编程，参加').click()
  await button(replacement, '退出并删除统计').click()
  await button(replacement, '我不会编程，参加').waitFor()
  await button(replacement, '注销账号').click()
  await button(replacement, '取消').click()
  assert.ok(
    await replacement.locator('.resident').evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
  )
  await button(replacement, '退出登录').click()
  await Promise.all([replacement.waitForEvent('load'), button(replacement, '确认退出').click()])
  await button(replacement, '取个昵称').waitFor()
  assert.equal(
    (await replacement.context().cookies(origin)).some((c) => c.name === 'pt_session_local'),
    false,
  )
  await me(replacement).click()
  await button(replacement, '游客 · 登录或注册').waitFor()
  assert.notEqual(await replacement.getByLabel('昵称', { exact: true }).inputValue(), '云游画家')
  // Advance just the isolated fixture's email cooldown, never a deployed system.
  function expireCooldown() {
    const db = new DatabaseSync(sitePath)
    try {
      db.exec("UPDATE login_limits SET expires=0 WHERE bucket LIKE 'cool:%'")
    } finally {
      db.close()
    }
  }
  // A second independent profile verifies the direct login entry on a touch viewport.
  const second = await device(390, 844)
  await button(second, '已有身份？登录').click()
  await second.getByLabel('常用邮箱', { exact: true }).fill('second@example.org')
  await button(second, '发送验证码').click()
  await second.getByLabel('6 位邮箱验证码', { exact: true }).waitFor()
  await second.getByLabel('6 位邮箱验证码', { exact: true }).fill(latest)
  await button(second, '验证邮箱').click()
  await Promise.all([second.waitForEvent('load'), button(second, '保存当前身份').click()])
  await me(second).click()
  await button(second, '镇民护照').click()
  await button(second, '换绑邮箱').click()
  await second.getByLabel('原邮箱', { exact: true }).waitFor()
  async function verifyChange(field, email) {
    expireCooldown()
    await second.getByLabel(field, { exact: true }).fill(email)
    await button(second, '发送验证邮件').click()
    const input = second.getByLabel(/六位验证码/)
    await input.waitFor()
    await input.fill(latest)
    await button(second, '核对验证码').click()
    await input.waitFor({ state: 'hidden' })
  }
  await verifyChange('原邮箱', 'second@example.org')
  await verifyChange('新邮箱', 'updated@example.org')
  await button(second, '确认换绑').click()
  await second.getByText('u***@example.org', { exact: true }).waitFor()
  const returning = await device(360, 740)
  expireCooldown()
  await button(returning, '已有身份？登录').click()
  await returning.getByLabel('常用邮箱', { exact: true }).fill('updated@example.org')
  await button(returning, '发送验证码').click()
  const incoming = returning.getByLabel('6 位邮箱验证码', { exact: true })
  await incoming.waitFor()
  await incoming.fill(latest)
  await button(returning, '验证邮箱').click()
  await Promise.all([returning.waitForEvent('load'), button(returning, '登录原账号').click()])
  await second.reload()
  await me(second).click()
  await button(second, '镇民护照').click()
  await button(second, '让它退出').click()
  await button(second, '让它退出').waitFor({ state: 'hidden' })
  await returning.reload()
  await returning.getByLabel('常用邮箱', { exact: true }).waitFor()
  await button(second, '注销账号').click()
  await verifyChange('原邮箱', 'updated@example.org')
  const permanent = button(second, '确认永久注销')
  assert.equal(await permanent.isDisabled(), true)
  await second.getByLabel('输入 CLOSE 确认永久注销').fill('CLOSE')
  await Promise.all([second.waitForEvent('load'), permanent.click()])
  await button(second, '取个昵称').waitFor()
  console.log('PASS opt-in, personal archive, email change, second login, revocation and closure')
  const direct = await browser.newPage()
  await direct.goto(url + '&living=home')
  await direct.getByRole('dialog').first().waitFor()
  assert.equal(await direct.locator('.arrival-card').count(), 0)
  console.log('PASS resident onboarding, profile, transfer, recovery, mobile toolbar and direct link')
} finally {
  await browser?.close()
  if (site.server.listening) await site.shutdown()
  rmSync(directory, { recursive: true, force: true })
}
