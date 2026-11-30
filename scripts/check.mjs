// `npm run check`: every code check, then every test with unit test coverage of at least 80%.
// `npm run check:quick` does the same without the end-to-end tests. Each step runs even if one
// before it failed, and the command fails if any step did.
import { runAllAndReport, setup } from './setup.mjs'

const quick = process.argv.includes('--quick')

setup()

runAllAndReport([
  ['Frontend formatting (Prettier)', 'npm', ['run', 'format:check', '-w', 'frontend']],
  ['Frontend lint and complexity (ESLint)', 'npm', ['run', 'lint', '-w', 'frontend']],
  ['Frontend types (tsc)', 'npm', ['run', 'typecheck', '-w', 'frontend']],
  ['Backend formatting (ruff format)', 'uv', ['run', 'ruff', 'format', '--check', 'backend']],
  ['Backend lint and complexity (ruff check)', 'uv', ['run', 'ruff', 'check', 'backend']],
  ['Backend types (ty)', 'uv', ['run', 'ty', 'check', 'backend']],
  ['Secrets (gitleaks)', 'gitleaks', ['dir', '.', '--config', '.gitleaks.toml', '--redact', '--no-banner']],
  ['Backend unit tests, coverage at least 80%', 'uv', ['run', 'pytest', '--cov']],
  ['Frontend unit tests, coverage at least 80%', 'npm', ['run', 'coverage', '-w', 'frontend']],
  ...(quick ? [] : [['End-to-end tests', 'npm', ['run', 'test:e2e']]]),
])
