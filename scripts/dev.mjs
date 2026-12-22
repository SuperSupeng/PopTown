import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SERVER_PORT = process.env.POPTOWN_PORT || '8790'

const children = []
let shuttingDown = false

function launch(name, cmd, args, extraEnv = {}) {
  const proc = spawn(cmd, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  })
  proc.on('exit', (code) => {
    if (!shuttingDown) {
      shuttingDown = true
      for (const child of children) {
        if (child !== proc && !child.killed) child.kill('SIGTERM')
      }
      process.exit(code ?? 0)
    }
  })
  children.push(proc)
  return proc
}

process.on('SIGINT', () => {
  shuttingDown = true
  for (const child of children) {
    if (!child.killed) child.kill('SIGINT')
  }
  process.exit(0)
})

process.on('SIGTERM', () => {
  shuttingDown = true
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
  process.exit(0)
})

console.log('🏘️  Starting PopTown (realtime server + Vite client)...')
launch('server', process.execPath, ['--watch', 'server/dev-server.mjs'], { POPTOWN_PORT: SERVER_PORT })

const viteBin = resolve(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite')
launch('web', viteBin, ['--host', '127.0.0.1'], {
  POPTOWN_API_ORIGIN: `http://127.0.0.1:${SERVER_PORT}`,
})
