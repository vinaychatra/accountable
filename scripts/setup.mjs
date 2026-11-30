// Checks the one-time setup and installs packages when they're missing.
// Built-in Node modules only, because this runs before `npm install` has.
import { spawnSync } from 'node:child_process'
import { existsSync, statSync, utimesSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const isWindows = process.platform === 'win32'

// npm and npx are .cmd files on Windows, which Node only starts through a shell.
export function run(command, args, options = {}) {
  return spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: isWindows, ...options })
}

// On Windows the child is a shell, so stop the whole tree it started.
export function stopProcessTree(child) {
  if (isWindows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else child.kill('SIGTERM')
}

function stop(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function checkNode() {
  const major = Number(process.versions.node.split('.')[0])
  if (major < 24) {
    stop(
      `Accountable needs Node.js 24 or later, and this computer has ${process.versions.node}.\n` +
        'Install the current LTS version from https://nodejs.org, then run the command again.',
    )
  }
}

function checkUv() {
  const uv = spawnSync('uv', ['--version'], { shell: isWindows, encoding: 'utf8' })
  if (uv.error || uv.status !== 0) {
    stop(
      'Accountable needs uv, which runs its Python backend.\n' +
        'Install it from https://docs.astral.sh/uv/getting-started/installation/, then run the command again.',
    )
  }
}

/** Runs `npm install` the first time, and again whenever package-lock.json has changed since. */
function installNodePackages() {
  const lock = path.join(root, 'package-lock.json')
  const installed = path.join(root, 'node_modules', '.package-lock.json')
  const needsInstall =
    !existsSync(installed) || (existsSync(lock) && statSync(lock).mtimeMs > statSync(installed).mtimeMs)
  if (!needsInstall) return

  console.log("Installing Accountable's packages. This needs the internet the first time only.")
  if (run('npm', ['install']).status !== 0) {
    stop('Installing the packages failed. Check the internet connection, then run the command again.')
  }
  // npm leaves the file alone when nothing changed, so mark it newer than the lock to skip next time.
  const now = new Date()
  utimesSync(installed, now, now)
}

function installPythonPackages() {
  if (run('uv', ['sync', '--quiet']).status !== 0) {
    stop('Installing the Python packages failed. Check the internet connection, then run the command again.')
  }
}

export function setup() {
  checkNode()
  checkUv()
  installNodePackages()
  installPythonPackages()
}

/** Runs every step, even after one fails, prints a summary, and exits non-zero if any step failed. */
export function runAllAndReport(steps) {
  const results = steps.map(([name, command, args]) => {
    console.log(`\n${name}\n`)
    const result = run(command, args)
    if (result.error?.code === 'ENOENT') console.error(`${command} isn't installed.`)
    return { name, passed: result.status === 0 }
  })

  console.log('\nResults')
  for (const { name, passed } of results) console.log(`  ${name}: ${passed ? 'passed' : 'FAILED'}`)
  process.exit(results.every((result) => result.passed) ? 0 : 1)
}
