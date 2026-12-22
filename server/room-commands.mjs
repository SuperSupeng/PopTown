import { redeliverRecovery } from './passport.mjs'
import { returnsSecret } from '../shared/passport.mjs'
import { createHash } from 'node:crypto'
import { commandKey, receipt, record } from './commands.mjs'
import { check, RequestError, session } from './cup-store.mjs'
import { harbor, prepareHarbor } from './harbor.mjs'
import { living } from './living.mjs'
import { market } from './cup-market.mjs'
import { meet } from './cup-meet.mjs'
import { playTable } from './cup-play.mjs'
import { checkPublishing, measure } from './town-care.mjs'
import { scout } from './scout.mjs'

const harborReads = new Set(['export', 'preview', 'browse', 'pickup', 'passport'])

function replayHarbor(op, reference) {
  switch (op) {
    case 'ship':
      return { id: reference }
    case 'land':
      return { local: reference }
    case 'withdraw':
      return { withdrawn: true }
    case 'report':
      return { reported: true }
    case 'received':
      return { received: true }
    case 'forgetBackup':
      return { hasRecovery: false }
    case 'revoke':
      return { passportUntil: null }
    default:
      throw new RequestError('该操作已完成，请刷新后查看。', 409)
  }
}

function project(db, path, space, me, params, action, selected) {
  const current = () => session(db, space, me)
  switch (path) {
    case '/world-api':
      return living(
        db,
        space,
        me,
        action,
        selected || params.get('place') || '',
        Date.now(),
        params.get('focus') || '',
      )
    case '/scout-api':
      return scout(db, space, me, action)
    case '/market-api':
      return market(db, space, me, action)
    case '/meet-api':
      return meet(db, space, me, action, current().block)
    case '/play-api':
      return playTable(db, space, me, action, current().trailAction)
    case '/trail-api': {
      const world = current()
      if (action) world.trailAction(action)
      return world.trailState(params.get('piece'))
    }
    case '/cup-api': {
      const world = current()
      if (action) world.cupAction(action)
      return world.cupState()
    }
    default:
      throw new RequestError('找不到这个服务。', 404)
  }
}

export async function roomCommand({
  req,
  db,
  transaction,
  readHarborWork,
  space,
  path,
  params,
  token,
  ownerOverride,
  action,
}) {
  const me =
    ownerOverride ??
    createHash('sha256')
      .update(space + ':' + token)
      .digest('hex')
  const port = path === '/harbor-api'
  const op = action?.action
  const command = action && !(port && harborReads.has(op)) ? commandKey(req, action) : null

  // Cross-object calls must complete outside the synchronous transaction.
  // A completed shipment can be retried even if the source has since changed.
  let drift = null
  if (port && !receipt(db, me, command)) drift = await prepareHarbor(db, token, action, readHarborWork)
  return transaction(db, !!action || path === '/scout-api', () => {
    // Mandatory second lookup after any await. A concurrent request may have
    // committed while the source room was being read.
    const prior = receipt(db, me, command)
    if (prior) {
      if (port && op === 'recover') return { state: redeliverRecovery(db, me, action.code), replayed: true }
      const sensitive = (port && returnsSecret(op)) || (path === '/world-api' && op === 'issue')
      check(!sensitive, '这次授权已处理。凭据仅显示一次，请检查当前状态。', 409)
      const state = port
        ? replayHarbor(op, prior.reference)
        : project(db, path, space, me, params, null, prior.reference)
      return { state, replayed: true }
    }
    if (action && !(port && harborReads.has(op))) checkPublishing(db, me, action)
    if (port && action) check(drift, '请重新提交。', 409)
    const state = port ? harbor(db, me, drift) : project(db, path, space, me, params, action)
    const reference = port
      ? op === 'ship'
        ? state.id
        : op === 'land'
          ? state.local
          : null
      : path === '/world-api'
        ? state.detail?.id
        : null
    measure(db, me, path, action)
    record(db, me, command, reference)
    return { state, replayed: false }
  })
}
