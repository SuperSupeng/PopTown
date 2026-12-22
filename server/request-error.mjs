export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
export function check(ok, message = '请检查输入。', status = 400) {
  if (!ok) throw new RequestError(message, status)
}
