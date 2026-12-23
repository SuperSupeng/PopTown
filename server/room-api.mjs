import { exportRoom, rememberRoom } from './resident-data.mjs'
import { careRequest, setupCare } from './town-care.mjs'
import { accountRequest, setupAccounts } from './accounts.mjs'
import { ExpiredIdentity, requireIdentity, deviceSecret, isDevice, roomOwner } from './identity.mjs'
import { passportFields } from '../shared/passport.mjs'
import { roomHttp } from '../shared/routes.mjs'
import { setupLiving } from './living.mjs'
import { setupHarbor } from './harbor.mjs'
import { storefrontList, townWall, visit } from './visiting.mjs'
import { setupScout } from './scout.mjs'
import { readSpace } from '../shared/room.mjs'
import { setupCommands, validateInput } from './commands.mjs'
import { roomCommand } from './room-commands.mjs'
import { check, RequestError, setupStore } from './cup-store.mjs'
import { setupPlay } from './cup-play.mjs'
import { setupMarket } from './cup-market.mjs'

async function readAction(req) {
  check(
    req.headers['content-type']?.split(';')[0].trim().toLowerCase() === 'application/json',
    '请提交 JSON。',
    415,
  )
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    check(length <= 24 * 1024, '内容太长。', 413)
    chunks.push(chunk)
  }
  let msg
  try {
    msg = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new RequestError('请求内容无法解析。')
  }
  return validateInput(msg)
}

export function setupRoom(store) {
  setupStore(store)
  setupCommands(store)
  setupPlay(store)
  setupMarket(store)
  setupScout(store)
  setupLiving(store)
  setupHarbor(store)
  setupAccounts(store)
  setupCare(store)
}

/**
 * @param {{ mail?: ReturnType<typeof import('./account-mail.mjs').accountMail>, operator?: (token:string, secret:string)=>Promise<boolean>, remoteOwner?: (space:string, token:string, secret:string, remember?:boolean)=>Promise<string|null> }} [options]
 */
export function roomHandler(connect, transaction, readHarborWork, options = {}) {
  const { mail, remoteOwner } = options
  return async function middleware(req, res, next) {
    const path = req.url?.split('?')[0]
    if (!roomHttp.includes(path)) return next()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    try {
      const url = new URL(req.url, 'http://localhost')
      const space = readSpace(url.searchParams)
      check(space, '房间名无效。')
      for (const key of ['place', 'piece', 'focus', 'signs'])
        check(url.searchParams.getAll(key).length <= 1, '请勿重复指定参数。')
      check(req.headers['sec-fetch-site'] !== 'cross-site', '仅限同源使用。', 403)
      const origin = req.headers.origin
      check(
        !origin || origin === 'http://' + req.headers.host || origin === 'https://' + req.headers.host,
        '仅限同源使用。',
        403,
      )
      check(['GET', 'POST'].includes(req.method), '不支持此操作。', 405)
      if (path === '/wall-api') {
        check(req.method === 'GET', '投屏只供查看。', 405)
        return res.end(
          JSON.stringify(
            townWall(
              connect(),
              space,
              Date.now(),
              url.searchParams.get('signs') === '1',
              url.searchParams.get('place') || '',
            ),
          ),
        )
      }
      if (path === '/scout-mcp') {
        check(req.method === 'POST', '请使用 POST。', 405)
        const data = await readAction(req),
          db = connect()
        const value = transaction(db, data.method === 'tools/call', () =>
          visit(db, space, req.headers.authorization, data),
        )
        if (data.id === undefined && data.method?.startsWith?.('notifications/')) {
          res.statusCode = 202
          return res.end('')
        }
        return res.end(JSON.stringify(value))
      }
      if (path === '/harbor-api') check(space === 'town', '漂流港使用公共入口。')
      const token = /^Bearer ([a-zA-Z0-9_-]{32,180})$/.exec(req.headers.authorization ?? '')?.[1]
      check(token, '请使用有效的旅人凭据。', 401)
      const action = req.method === 'POST' ? await readAction(req) : null
      const db = connect()
      if (path === '/account-api') {
        check(space === 'town' && !url.search, '账号请使用公共入口。')
        const value = await accountRequest({
          db,
          transaction,
          mail,
          req,
          res,
          token,
          action,
          distributed: !!remoteOwner,
        })
        return res.end(JSON.stringify(value))
      }
      const secret = isDevice(token) ? deviceSecret(req) : ''
      const remote = space !== 'town' && remoteOwner
      const ownerOverride = remote ? await remote(space, token, secret, !!action || isDevice(token)) : null
      if (remote && !ownerOverride) throw new ExpiredIdentity()
      const root = remote ? null : requireIdentity(db, token, secret)
      if (!remote && (action || isDevice(token))) rememberRoom(db, root, space)
      const me = ownerOverride ?? roomOwner(space, root)
      if (remote && db.prepare('SELECT 1 FROM retired_visitors WHERE person=?').get(me))
        throw new ExpiredIdentity()
      if (path === '/world-api' && !action && url.searchParams.get('signs') === '1') {
        const now = Date.now()
        return res.end(
          JSON.stringify({
            now,
            places: storefrontList(db, space, now, me, url.searchParams.get('place') || '', true),
          }),
        )
      }
      if (path === '/care-api' && action?.action === 'export') {
        check(isDevice(token), '请先登录。', 401)
        return res.end(JSON.stringify(exportRoom(db, me, action.cursor)))
      }
      if (path === '/care-api') {
        const operator =
          isDevice(token) &&
          (remote
            ? !!(await options.operator?.(token, secret))
            : !!mail?.isOperator(db, roomOwner('town', root)))
        const value = transaction(db, !!action, () =>
          careRequest({ db, req, msg: action, me, space, operator }),
        )
        return res.end(JSON.stringify(value))
      }
      if (
        path === '/harbor-api' &&
        isDevice(token) &&
        action &&
        Object.hasOwn(passportFields, action.action)
      ) {
        check(action.action === 'passport', '请使用邮箱管理已绑定的身份。', 403)
        return res.end(JSON.stringify({ hasRecovery: true, passportUntil: null, now: Date.now() }))
      }
      const { state, replayed } = await roomCommand({
        req,
        db,
        ownerOverride,
        transaction: (store, write, run) =>
          transaction(store, write, () => {
            if (path === '/harbor-api') requireIdentity(db, token, secret)
            return run()
          }),
        readHarborWork,
        space,
        path,
        params: url.searchParams,
        token: root,
        action,
      })
      if (replayed) res.setHeader('Idempotency-Replayed', 'true')
      res.end(JSON.stringify(state))
    } catch (error) {
      const known = error instanceof RequestError
      if (!known) console.error('PopTown room store', error.code ?? error.name)
      if (error instanceof ExpiredIdentity) res.setHeader('X-PopTown-Identity', 'expired')
      res.statusCode = known ? error.status : 500
      res.end(JSON.stringify({ error: known ? error.message : '暂时无法存取小镇记录，请稍后再试。' }))
    }
  }
}
