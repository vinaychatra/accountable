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
- `plan.md` takes its figures and behaviour from `docs/spec.md`, and tests check the spec's figure, not a looser one. If the plan or the build settles something differently, such as a contrast ratio, a file layout or a look that changes in light mode, update `spec.md` or `plan.md` in the same change so the docs and the code agree, and say so in `docs/STATUS.md`.
- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

## Testing

`npm test` runs every test: backend unit tests (pytest), frontend type check and unit tests (Vitest), and end-to-end tests (Playwright, in Google Chrome). It starts the app itself on its own ports with its own database, so nothing else needs to be running. It runs all three suites even if one fails, prints a summary, and exits non-zero if any test failed.

Run one suite on its own with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.

## Checks

`npm run check` runs every check, then every test:
- Prettier and ESLint for the frontend: the recommended TypeScript, React Hooks and accessibility rules, plus a maximum complexity of 15 per function.
- ruff format and ruff check for the backend, with the same complexity limit (C901).
- tsc for the frontend and ty for the backend.
- gitleaks across the repo, skipping the git-ignored `.env`.
- `npm test`'s three suites, with unit test coverage of at least 80% for the backend and the frontend.

Like `npm test`, it runs every step even if one fails, prints a summary, and exits non-zero if any step failed. `npm run check:quick` runs the same steps without the end-to-end tests. `npm run format` fixes the formatting. gitleaks must be installed separately (`brew install gitleaks`, or see https://github.com/gitleaks/gitleaks#installing).

Fix what the checks find. Don't weaken a rule, and don't silence one with a disable or ignore comment. If a rule doesn't suit the code, ask first.

Run `npm run check` before saying a piece of work is done, and fix any failures.

## CI

`.github/workflows/ci.yml` runs on every push to any branch: gitleaks first, then `npm run check:quick`. CI leaves out the end-to-end tests, so they're checked only by running `npm run check`, `npm test` or `npm run test:e2e` yourself.

## Subagents

In `.claude/agents/`, both on Sonnet. Neither changes any code.
- `reviewer`: reviews the branch's changes against `docs/REVIEW.md` and reports findings by severity. A hook (`.claude/hooks/reviewer-read-only.mjs`) limits its shell to commands that read.
- `ui-check`: checks the running app (`npm run dev`) in the browser with the Playwright MCP server, against the brand skill and `docs/spec.md`. Its screenshots go in `.playwright-mcp/`.

## Hooks

- **git pre-commit** (lefthook, `lefthook.yml`, installed by `npm install`): formats the staged files, then runs ESLint, tsc, ruff check, ty and gitleaks on what's staged. No tests. It refuses every commit if gitleaks isn't installed.
- **Claude Code** (`.claude/settings.json`, scripts in `.claude/hooks/`):
  - When Claude finishes a turn, `npm run check:quick` runs from the repo root, and any failure is sent back to fix. It blocks once, then lets Claude stop.
  - Edits to `.env` (and `.env.local` and the like, but not `.env.example`) are blocked, as is any shell command that names one. The user edits `.env`.
  - Shell commands that run `python`, `python3` or `pip` directly are blocked. Use `uv run python ...` and `uv add`.

Update `docs/STATUS.md` when you finish a piece of work
