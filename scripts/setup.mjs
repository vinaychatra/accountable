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

function stop(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

export function setup() {
  const major = Number(process.versions.node.split('.')[0])
  if (major < 24) {
    stop(
      `Accountable needs Node.js 24 or later, and this computer has ${process.versions.node}.\n` +
        'Install the current LTS version from https://nodejs.org, then run the command again.',
    )
  }

  const uv = spawnSync('uv', ['--version'], { shell: isWindows, encoding: 'utf8' })
  if (uv.error || uv.status !== 0) {
    stop(
      'Accountable needs uv, which runs its Python backend.\n' +
        'Install it from https://docs.astral.sh/uv/getting-started/installation/, then run the command again.',
    )
  }

  const lock = path.join(root, 'package-lock.json')
  const installed = path.join(root, 'node_modules', '.package-lock.json')
  const needsInstall =
    !existsSync(installed) || (existsSync(lock) && statSync(lock).mtimeMs > statSync(installed).mtimeMs)
  if (needsInstall) {
    console.log("Installing Accountable's packages. This needs the internet the first time only.")
    if (run('npm', ['install']).status !== 0) {
      stop('Installing the packages failed. Check the internet connection, then run the command again.')
    }
    const now = new Date()
    utimesSync(installed, now, now)
  }

  if (run('uv', ['sync', '--quiet']).status !== 0) {
    stop('Installing the Python packages failed. Check the internet connection, then run the command again.')
  }
}
