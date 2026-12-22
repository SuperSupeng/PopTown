import { createHmac } from 'node:crypto'

// Tiny table mosaic of the town's roof and doorway. It stays visible when
// the recipient disables remote images. All markup is static except the OTP.
function house() {
  const palette = { r: '#f49778', y: '#ffe6a5', w: '#ffedcc', '.': '#483339' }
  const tiles = [
    '...........w',
    '.....rr..ww.',
    '...rrrrrr...',
    '.rrrrrrrrrr.',
    '............',
    '..yyyyyyyy..',
    '..yyy..yyy..',
    '..yyy..yyy..',
  ]
  const rows = tiles.map(
    (row) =>
      '<tr>' +
      row
        .match(/(.)\1*/g)
        .map(
          (run) =>
            `<td width="${run.length * 3}" height="4" bgcolor="${palette[run[0]]}" style="font-size:0;line-height:0">&nbsp;</td>`,
        )
        .join('') +
      '</tr>',
  )
  // Each row lays out its own run widths, independently of the other rows.
  return rows
    .map(
      (row) =>
        `<table role="presentation" width="36" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${row}</table>`,
    )
    .join('')
}

const emblem = house()
const font = "Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif"

export function signInMessage(code, lang, purpose = undefined) {
  if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)) throw Error('Invalid sign-in code')
  const en = lang === 'en'
  const operation = purpose === 'close' ? (en ? 'Close account' : '注销账号') :
    purpose === 'current' ? (en ? 'Confirm current email' : '验证原邮箱') :
    purpose === 'replacement' ? (en ? 'Confirm new email' : '绑定新邮箱') : ''
  const title = operation || (en ? 'Your sign-in code' : '你的登录验证码')
  const subject = operation ? 'PopTown · ' + operation : en ? 'Your PopTown sign-in code' : '泡泡镇登录验证码'
  const expires = en ? 'Valid for 10 minutes' : '10 分钟内有效'
  const instruction = operation
    ? (en ? 'Enter this code only if you requested this change in PopTown.' : '仅在你本人发起上述操作时，才在原页面填写验证码。')
    : en
    ? 'Enter this code in the PopTown window where you requested it.'
    : '请回到刚才的泡泡镇页面，输入下方六位数字。'
  const warning = en
    ? 'Keep this code private. If you didn’t request it, you can ignore this email.'
    : '请勿将验证码告诉任何人。如果你没有发起登录，请忽略这封邮件。'
  const text = [subject, instruction, code, expires, warning].join('\n\n')
  const html = `<!doctype html>
<html lang="${en ? 'en' : 'zh-CN'}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background-color:#faf5eb;color:#382330;font-family:${font}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${expires} · ${warning}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#faf5eb">
<tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fffdf8" style="width:100%;max-width:460px;border:2px solid #483339;border-radius:18px;border-spacing:0">
    <tr><td align="left" bgcolor="#483339" style="padding:16px 22px;border-radius:14px 14px 0 0">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr><td width="36" aria-hidden="true">${emblem}</td>
        <td style="font: bold 22px/30px ${font};color:#fff4dc;letter-spacing:-0.6px;padding-left:12px">PopTown</td>
        <td style="font: bold 14px/24px ${font};color:#ffce91;padding-left:9px">泡泡镇</td></tr>
      </table>
    </td></tr>
    <tr><td align="left" style="padding:26px 22px 22px;font-family:${font}">
      <h1 style="margin:0 0 8px;font-size:23px;line-height:32px;color:#382330">${title}</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:24px;color:#624c50">${instruction}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" bgcolor="#ffedc8" style="padding:16px 0;border:1px solid #e5c18f;border-radius:12px">
          <div dir="ltr" style="font-family:Menlo,Consolas,'Courier New',monospace;font-weight:700;font-size:36px;line-height:46px;letter-spacing:5px;padding-left:5px;white-space:nowrap;color:#422337">${code}</div>
          <p style="margin:4px 0 0;font: bold 13px/20px ${font};color:#75422e">${expires}</p>
        </td></tr>
      </table>
      <p style="margin:20px 0 0;padding-top:16px;border-top:1px dashed #d7c5ad;font-size:13px;line-height:21px;color:#755f61">${warning}</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`
  return { subject, text, html }
}

// Configuration is read only on the backend. Tests inject an in-memory transport.
export function accountMail(env, deliver) {
  const { POPTOWN_IDENTITY_KEY: key, RESEND_API_KEY: apiKey, POPTOWN_MAIL_FROM: from } = env
  if (!/^[0-9a-fA-F]{64}$/.test(key || '')) return null
  if (!deliver && (!apiKey || !from)) return null
  const mac = (purpose, value) =>
    createHmac('sha256', Buffer.from(key, 'hex'))
      .update(purpose + '\0' + value)
      .digest('hex')
  const operator = env.POPTOWN_OPERATOR_EMAIL?.trim().toLowerCase()
  return {
    isOperator: (db, owner) => !!operator &&
      !!db.prepare('SELECT 1 FROM residents WHERE owner=? AND address=?').get(owner, mac('address', operator)),
    mac,
    keyFor: (address) => Buffer.from(mac('resident:v1', address).slice(0, 32), 'hex'),
    send:
      deliver ||
      (async ({ email, code, challenge, lang, purpose }) => {
        const message = signInMessage(code, lang, purpose)
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          // Earlier Workers reject 'error' even before sending the request.
          // Never follow a redirect with a credential or code. All 3xx fail below.
          redirect: 'manual',
          signal: AbortSignal.timeout(10000),
          headers: {
            Authorization: 'Bearer ' + apiKey,
            'User-Agent': 'PopTown/0.1',
            'Content-Type': 'application/json',
            'Idempotency-Key': 'pt-login-' + challenge,
          },
          body: JSON.stringify({
            from,
            to: [email],
            ...message,
          }),
        })
        if (!response.ok) throw Error('Delivery failed')
      }),
  }
}
