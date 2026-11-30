// `npm test`: runs every suite, even if one fails, and fails if any failed.
import { runAllAndReport, setup } from './setup.mjs'

setup()

runAllAndReport([
  ['Backend unit tests', 'npm', ['run', 'test:backend']],
  ['Frontend unit tests', 'npm', ['run', 'test:frontend']],
  ['End-to-end tests', 'npm', ['run', 'test:e2e']],
])
