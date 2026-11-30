# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Testing

`npm test` runs every test: backend unit tests (pytest), frontend type check and unit tests (Vitest), and end-to-end tests (Playwright, in Google Chrome). It starts the app itself on its own ports with its own database, so nothing else needs to be running. It runs all three suites even if one fails, prints a summary, and exits non-zero if any test failed.

Run one suite on its own with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.

Run `npm test` before saying a piece of work is done, and fix any failures.

Update `docs/STATUS.md` when you finish a piece of work
