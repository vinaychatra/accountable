// `npm run dev`: starts the backend and the frontend together, and opens the dashboard.
import { spawn } from 'node:child_process'
import net from 'node:net'
import readline from 'node:readline'
import { isWindows, root, setup, stopProcessTree } from './setup.mjs'

const API_PORT = 8000
const WEB_PORT = 5173
const BACKEND_START_TIMEOUT_MS = 60_000

const children = []
let stopping = false

function isPortFree(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, host)
  })
}

async function ensurePortsFree() {
  for (const [port, host] of [[API_PORT, '127.0.0.1'], [WEB_PORT, 'localhost']]) {
    if (!(await isPortFree(port, host))) {
      console.error(`\nPort ${port} is in use. Is Accountable already running in another window?\n`)
      process.exit(1)
    }
  }
}

function start(name, command, args) {
  const child = spawn(command, args, { cwd: root, shell: isWindows, stdio: ['ignore', 'pipe', 'pipe'] })
  for (const stream of [child.stdout, child.stderr]) {
    readline.createInterface({ input: stream }).on('line', (line) => console.log(`${name} | ${line}`))
  }
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`\nThe ${name === 'api' ? 'backend' : 'frontend'} stopped (code ${code}), so Accountable has stopped too.`)
      stopAll(1)
    }
  })
  children.push(child)
  return child
}

function stopAll(code = 0) {
  stopping = true
  for (const child of children) {
    if (child.exitCode === null) stopProcessTree(child)
  }
  process.exit(code)
}

// The frontend proxies to the backend, so it waits until the backend answers.
async function waitForBackend() {
  const deadline = Date.now() + BACKEND_START_TIMEOUT_MS
  for (;;) {
    try {
      const response = await fetch(`http://127.0.0.1:${API_PORT}/api/health`)
      if (response.ok) return
    } catch {
      // Not up yet.
    }
    if (Date.now() > deadline) {
      console.error('\nThe backend did not start within a minute. The lines starting "api |" above say why.')
      stopAll(1)
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
}

setup()
await ensurePortsFree()

process.on('SIGINT', () => stopAll(0))
process.on('SIGTERM', () => stopAll(0))

start('api', 'uv', [
  'run', 'uvicorn', 'backend.main:app',
  '--host', '127.0.0.1', '--port', String(API_PORT), '--reload', '--reload-dir', 'backend',
])
await waitForBackend()

start('web', 'npm', ['run', 'dev', '-w', 'frontend', '--', '--open'])
console.log(`\nAccountable is running at http://localhost:${WEB_PORT}. Press Ctrl+C to stop.\n`)
