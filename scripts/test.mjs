// `npm test`: runs every suite, even if one fails, and fails if any failed.
import { run, setup } from './setup.mjs'

setup()

const suites = [
  ['Backend unit tests', 'test:backend'],
  ['Frontend unit tests', 'test:frontend'],
  ['End-to-end tests', 'test:e2e'],
]

const results = suites.map(([name, script]) => {
  console.log(`\n${name}\n`)
  return { name, passed: run('npm', ['run', script]).status === 0 }
})

console.log('\nResults')
for (const { name, passed } of results) console.log(`  ${name}: ${passed ? 'passed' : 'FAILED'}`)
process.exit(results.every((result) => result.passed) ? 0 : 1)
