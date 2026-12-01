// Claude Code PreToolUse hook: blocks any edit to `.env` (or `.env.local` and the like), which holds
// local secrets. File tools are blocked by path. A shell command can't be told apart as a read or a
// write, so any shell command that names a `.env` file is blocked. `.env.example` is allowed.
import { readFileSync } from 'node:fs'
import path from 'node:path'

const ENV_FILE = /^\.env(\.[\w-]+)?$/
const ENV_IN_COMMAND = /(^|[^\w.-])\.env(\.[\w-]+)?(?![\w-])/g

const isEnvFile = (name) => ENV_FILE.test(name) && name !== '.env.example'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const toolInput = input.tool_input ?? {}

function namesEnvFile() {
  if (input.tool_name === 'Bash') {
    const command = String(toolInput.command ?? '')
    return [...command.matchAll(ENV_IN_COMMAND)].some((match) => isEnvFile(`.env${match[2] ?? ''}`))
  }
  const filePath = toolInput.file_path ?? toolInput.notebook_path
  return typeof filePath === 'string' && isEnvFile(path.basename(filePath))
}

if (namesEnvFile()) {
  console.error(
    '.env holds local secrets, so a hook blocks Claude from editing it, and from any shell command that names it. ' +
      'Ask the user to make the change to .env themselves. If this command only mentions .env in text, write it with the file tools instead.',
  )
  process.exit(2)
}
