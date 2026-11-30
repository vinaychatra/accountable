// Starts the backend for the end-to-end tests on its own port, with a new database of its own.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { isWindows, root, stopProcessTree } from '../scripts/setup.mjs'

// The test database and port come from paths.ts, through playwright.config.ts. The database is
// deleted below, so this refuses to start without one, or with the user's own.
const testDb = process.env.ACCOUNTABLE_TEST_DB
const port = process.env.ACCOUNTABLE_TEST_API_PORT
const userDb = path.join(root, 'data', 'accountable.db')

if (!testDb || path.resolve(testDb) === path.resolve(userDb)) {
  console.error("Refusing to start: the tests need ACCOUNTABLE_TEST_DB, and it must never be the user's database.")
  process.exit(1)
}
if (!port) {
  console.error('Refusing to start: the tests need ACCOUNTABLE_TEST_API_PORT.')
  process.exit(1)
}

mkdirSync(path.dirname(testDb), { recursive: true })
for (const suffix of ['', '-journal', '-wal', '-shm']) rmSync(testDb + suffix, { force: true })

const child = spawn('uv', ['run', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', port, '--log-level', 'warning'], {
  cwd: root,
  shell: isWindows,
  stdio: 'inherit',
  env: { ...process.env, ACCOUNTABLE_DB: testDb },
})

process.on('SIGINT', () => stopProcessTree(child))
process.on('SIGTERM', () => stopProcessTree(child))
child.on('exit', (code) => process.exit(code ?? 0))
