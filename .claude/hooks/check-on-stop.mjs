// Claude Code Stop hook: runs `npm run check:quick` when Claude finishes a turn. If a step fails,
// it blocks the stop and sends the failing steps' output back to Claude to fix. It blocks once:
// when Claude is already continuing because of this hook, it lets Claude stop, so it can't loop.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const MAX_REASON = 12000
// The repo root, not the session's current folder: after a `cd frontend`, npm would find the
// frontend's package.json, which has no check:quick.
const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..')

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
if (input.stop_hook_active) process.exit(0)

const result = spawnSync('npm', ['run', 'check:quick'], {
  cwd: REPO_ROOT,
  encoding: 'utf8',
  env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
  shell: process.platform === 'win32',
  maxBuffer: 64 * 1024 * 1024,
})
if (result.status === 0) process.exit(0)

const output = `${result.stdout ?? ''}${result.stderr ?? ''}`

/** The output of each failed step. check.mjs prints each step's name before its output, and a summary at the end. */
function failedSteps(text) {
  const lines = text.split('\n')
  const summary = lines.map((line) => line.match(/^ {2}(.+): (passed|FAILED)$/)).filter(Boolean)
  const headers = new Set([...summary.map(([, name]) => name), 'Results'])
  return summary
    .filter(([, , outcome]) => outcome === 'FAILED')
    .map(([, name]) => {
      const start = lines.indexOf(name)
      const end = lines.findIndex((line, index) => index > start && headers.has(line))
      return lines.slice(start, end).join('\n').trim()
    })
}

const sections = failedSteps(output)
const details = sections.length > 0 ? sections.join('\n\n') : output || String(result.error ?? 'no output')
const trimmed = details.length > MAX_REASON ? `...\n${details.slice(-MAX_REASON)}` : details

console.log(
  JSON.stringify({
    decision: 'block',
    reason: `npm run check:quick failed. Fix what it found, then finish.\n\n${trimmed}`,
  }),
)
