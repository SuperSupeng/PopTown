import { discoverable } from './discovery-policy.mjs'
import { TRAIL_PLACES } from '../shared/places.mjs'

// This reader deliberately has no dependency on the browser session, the HTTP
// writer or the schema setup. Loading MCP tools must not create a database.
export function findTrail(args, dbFile) {
  const { keyword = '', place = '' } = args ?? {}
  if (
    !args ||
    typeof args !== 'object' ||
    Array.isArray(args) ||
    Object.keys(args).some((key) => key !== 'keyword' && key !== 'place') ||
    typeof keyword !== 'string' ||
    [...keyword].length > 40 ||
    /[\u0000-\u001f]/.test(keyword) ||
    (place !== '' && !TRAIL_PLACES.includes(place))
  )
    return {
      ok: false,
      error: 'Only an optional public keyword (up to 40 characters) and a trail place are accepted.',
    }

  const empty = { ok: true, finding: null }
  let db
  try {
    // Keep the synchronous Node driver out of edge and browser bundles.
    const SQLite = globalThis.process?.getBuiltinModule?.('node:sqlite')
    if (!SQLite?.DatabaseSync) return empty
    const path = dbFile || process.env.POPTOWN_CUP_DB || '.wrangler/state/poptown/.env.town.sqlite'
    if (path === ':memory:') return empty
    db = new SQLite.DatabaseSync(path, { readOnly: true, allowExtension: false })
    db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF')
    const word = keyword.trim()
    const piece = db
      .prepare(
        `
      SELECT id,src AS "from",dest AS "to",title,text FROM trails
      WHERE space='town' AND ${discoverable} AND (?='' OR src=? OR dest=?)
      AND (?='' OR instr(lower(title),lower(?))>0 OR instr(lower(text),lower(?))>0)
      ORDER BY rowid DESC LIMIT 1
    `,
      )
      .get(place, place, place, word, word, word)
    if (!piece || !TRAIL_PLACES.includes(piece.from) || !TRAIL_PLACES.includes(piece.to)) return empty
    const params = new URLSearchParams({ space: 'town', trail: piece.to, piece: piece.id })
    return { ok: true, finding: { ...piece, href: '/town?' + params } }
  } catch {
    // First run, an unavailable file or a pending migration yields no discovery.
    return empty
  } finally {
    db?.close()
  }
}
