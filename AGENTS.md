# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today, and it's the authority on how Accountable behaves and looks
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: coding guidelines to follow when writing code
- `docs/REVIEW.md`: how changes are reviewed

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on. It holds that change's `intent.md` (what we're changing and why) and `plan.md` (how it's built).

- Read only the current change's folder: the one named after the current branch. The other folders are history, so don't read them.
- When a change alters what the product does, update `docs/spec.md` as part of that change, so it keeps describing the whole product.

## Testing

`npm test` runs every test: backend unit tests (pytest), frontend type check and unit tests (Vitest), and end-to-end tests (Playwright, in Google Chrome). It starts the app itself on its own ports with its own database, so nothing else needs to be running. It runs all three suites even if one fails, prints a summary, and exits non-zero if any test failed.

Run one suite on its own with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.

Run `npm test` before saying a piece of work is done, and fix any failures.

Update `docs/STATUS.md` when you finish a piece of work
