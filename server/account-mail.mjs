import { createHmac } from 'node:crypto'

// Configuration is read only on the backend. Tests inject an in-memory transport.
export function accountMail(env, deliver) {
  const { POPTOWN_IDENTITY_KEY: key, RESEND_API_KEY: apiKey, POPTOWN_MAIL_FROM: from } = env
  if (!/^[0-9a-fA-F]{64}$/.test(key || '')) return null
  if (!deliver && (!apiKey || !from)) return null
  const mac = (purpose, value) =>
    createHmac('sha256', Buffer.from(key, 'hex'))
      .update(purpose + '\0' + value)
      .digest('hex')
  return {
    mac,
    keyFor: (address) => Buffer.from(mac('resident:v1', address).slice(0, 32), 'hex'),
    send:
      deliver ||
      (async ({ email, code, challenge, lang }) => {
        const en = lang === 'en'
        const text = en
          ? 'Your PopTown verification code is ' +
            code +
            '.\n\nIt expires in 10 minutes. Enter it only in the PopTown window where you requested it. Never share it. If you did not request this email, ignore it.'
          : '你的泡泡镇登录验证码是 ' +
            code +
            '。\n\n10 分钟内有效。请仅在发起登录的泡泡镇页面输入，不要转发或告诉他人。若非本人操作，请忽略这封邮件。'
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
          headers: {
            Authorization: 'Bearer ' + apiKey,
            'Content-Type': 'application/json',
            'Idempotency-Key': 'pt-login-' + challenge,
          },
          body: JSON.stringify({
            from,
            to: [email],
            subject: en ? 'Your PopTown sign-in code' : '泡泡镇登录验证码',
            text,
          }),
        })
        if (!response.ok) throw Error('Delivery failed')
      }),
  }
}
