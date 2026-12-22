import { accountMail } from './account-mail.mjs'
import { chmodSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setupRoom, roomHandler } from './room-api.mjs'

// Store separately from public/ and dist/. Keep the filename covered by Vite's
// default .env.* denial as well as an explicit deny rule for the data directory.
export function createCupAPI(
  filename = process.env.POPTOWN_CUP_DB || resolve('.wrangler/state/poptown/.env.town.sqlite'),
  mail = accountMail(process.env),
) {
  let db
  function connect() {
    if (!db) {
      if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
      const store = new DatabaseSync(filename, { allowExtension: false })
      try {
        if (filename !== ':memory:') chmodSync(filename, 0o600)
        store.exec('PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON;')
        setupRoom(store)
        db = store
      } catch (error) {
        store.close()
        throw error
      }
    }
    return db
  }
  const middleware = roomHandler(
    connect,
    (store, write, run) => {
      store.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN')
      try {
        const result = run()
        store.exec('COMMIT')
        return result
      } catch (error) {
        store.exec('ROLLBACK')
        throw error
      }
    },
    undefined,
    { mail },
  )
  function close() {
    db?.close()
    db = undefined
  }
  return { middleware, close, connect }
}

export function attachCupAPI(server) {
  const api = createCupAPI()
  server.middlewares.use(api.middleware)
  server.httpServer?.once('close', api.close)
  return api
}
