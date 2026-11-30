// Starts the backend for the end-to-end tests on its own port, with a new database of its own.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// The test database comes from paths.ts, through playwright.config.ts. It's deleted below, so
// this refuses to start without one, or with the user's own.
const testDb = process.env.ACCOUNTABLE_TEST_DB
const userDb = path.join(root, 'data', 'accountable.db')

if (!testDb || path.resolve(testDb) === path.resolve(userDb)) {
  console.error("Refusing to start: the tests need ACCOUNTABLE_TEST_DB, and it must never be the user's database.")
  process.exit(1)
}

mkdirSync(path.dirname(testDb), { recursive: true })
for (const suffix of ['', '-journal', '-wal', '-shm']) rmSync(testDb + suffix, { force: true })

const isWindows = process.platform === 'win32'
const child = spawn('uv', ['run', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', '8100', '--log-level', 'warning'], {
  cwd: root,
  shell: isWindows,
  stdio: 'inherit',
  env: { ...process.env, ACCOUNTABLE_DB: testDb },
})

function stop() {
  if (isWindows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else child.kill('SIGTERM')
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
child.on('exit', (code) => process.exit(code ?? 0))
