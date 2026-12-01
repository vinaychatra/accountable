// Claude Code PreToolUse hook: blocks shell commands that run Python or pip directly, because the
// backend's Python and packages come from uv. `uv run python ...` passes, since there `python` isn't
// the command itself. Only a command at the start of the line or after `;`, `&`, `|`, `(` or `$(`
// counts, so a mention such as `which python3` or `echo python` passes too.
import { readFileSync } from 'node:fs'

const BARE_PYTHON = /(^|[;&|(]|\$\()\s*(sudo\s+)?(python3?(\.\d+)?|pip3?)(?=\s|$)/m

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const command = input.tool_name === 'Bash' ? String(input.tool_input?.command ?? '') : ''

if (BARE_PYTHON.test(command)) {
  console.error(
    'Run Python through uv: `uv run python ...`, or `uv run --no-project python ...` for a script outside the project. ' +
      'Add packages with `uv add`, never pip.',
  )
  process.exit(2)
}
