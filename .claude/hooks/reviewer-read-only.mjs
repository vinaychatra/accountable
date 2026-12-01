// PreToolUse hook for the reviewer subagent (.claude/agents/reviewer.md): lets its shell run only
// commands that read. It's an allowlist, so anything it doesn't recognise is blocked. Only exit
// code 2 blocks a command, so any error in here exits with 2 as well.
import { readFileSync } from 'node:fs'

// None of these can write a file or start another program.
const PROGRAMS = new Set(['cat', 'cd', 'grep', 'head', 'ls', 'tail', 'wc'])
const GIT_COMMANDS = new Set([
  'blame', 'cat-file', 'diff', 'grep', 'log', 'ls-files', 'ls-tree',
  'merge-base', 'rev-list', 'rev-parse', 'show', 'status',
])
// Git options that write a file or run a program. Git accepts long options cut short, hence prefixes.
const UNSAFE_GIT_OPTIONS = ['--ou', '--op', '--ext', '--textc', '--filt']
// Redirects that write nothing to disk.
const HARMLESS_REDIRECT = /^(2>&1|[12]?>\s*\/dev\/null(?![^\s;&|]))/

function block(why) {
  console.error(
    `The reviewer only runs commands that read, so this one is blocked: ${why}. ` +
      'Use read-only git commands, grep, cat, head, tail, wc or ls, or the Read, Grep and Glob tools.',
  )
  process.exit(2)
}

/** Blocks shell syntax that could write a file or hide a command. `quote` is the open quote, if any. */
function checkCharacter(char, next, quote, atWordStart) {
  if (quote === "'") return
  if (char === '`') block('command substitution')
  const expands = quote === '"' ? /[\w({[?!@*#$-]/ : /[\w({[?!@*#$'"-]/
  if (char === '$' && expands.test(next)) block('"$" expansion')
  if (quote) return
  if ('<>(){}'.includes(char)) block(`unquoted "${char}"`)
  // A quote inside a comment would otherwise hide the lines after it from this parser.
  if (char === '#' && atWordStart) block('a shell comment')
}

/** Splits a command line into the words of each command in it, following the shell's quoting. */
function parse(line) {
  const commands = [[]]
  let word = null
  let quote = ''
  const endWord = () => {
    if (word !== null) commands.at(-1).push(word)
    word = null
  }
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    const redirect = !quote && word === null && line.slice(i).match(HARMLESS_REDIRECT)
    if (redirect) {
      i += redirect[0].length - 1
      continue
    }
    checkCharacter(char, line[i + 1] ?? '', quote, word === null)
    if (char === '\\' && quote !== "'") {
      const next = line[(i += 1)]
      if (next === undefined || next === '\n') block('a line continuation')
      word = (word ?? '') + (quote && !'"\\$`'.includes(next) ? char : '') + next
    } else if (char === quote) quote = ''
    else if (!quote && (char === "'" || char === '"')) {
      quote = char
      word ??= ''
    } else if (!quote && /[;&|\n]/.test(char)) {
      endWord()
      commands.push([])
    } else if (!quote && /[ \t]/.test(char)) endWord()
    else word = (word ?? '') + char
  }
  if (quote) block('an unclosed quote')
  endWord()
  return commands.filter((words) => words.length > 0)
}

function checkGit(args) {
  const [command, ...options] = args[0] === '--no-pager' ? args.slice(1) : args
  if (command === 'branch' && options.join(' ') === '--show-current') return
  if (!GIT_COMMANDS.has(command)) block(`"git ${command ?? ''}"`)
  for (const option of options) {
    const unsafe =
      UNSAFE_GIT_OPTIONS.some((prefix) => option.startsWith(prefix)) ||
      // `git grep -O` opens the matches in a program of your choice.
      (command === 'grep' && /^-[^-]*O/.test(option))
    if (unsafe) block(`"git ${command} ${option}"`)
  }
}

try {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  for (const [program, ...args] of parse(String(input.tool_input.command))) {
    if (program === 'git') checkGit(args)
    else if (!PROGRAMS.has(program)) block(`"${program}"`)
  }
} catch (error) {
  block(`the hook failed (${error.message})`)
}
