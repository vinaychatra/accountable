// The pre-commit hook's secrets check: scans what's staged for commit with gitleaks.
// Refuses the commit when gitleaks isn't installed, and says how to install it.
import { spawnSync } from 'node:child_process'
import { isWindows, root } from './setup.mjs'

const args = ['git', '--pre-commit', '--staged', '--config', '.gitleaks.toml', '--redact', '--no-banner']
const result = spawnSync('gitleaks', args, { cwd: root, stdio: 'inherit', shell: isWindows })

if (result.error?.code === 'ENOENT') {
  console.error(
    "\ngitleaks isn't installed, so the commit was stopped before it could be checked for secrets.\n" +
      'Install it with `brew install gitleaks`, or see https://github.com/gitleaks/gitleaks#installing,\n' +
      'then commit again.\n',
  )
  process.exit(1)
}
process.exit(result.status ?? 1)
