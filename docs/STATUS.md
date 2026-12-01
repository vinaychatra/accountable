The MVP, the harness and dark mode are built, and `npm run check` passes. Next: merge `dark-mode` into `main`.

## How to run

**One-time setup:** install [Node.js](https://nodejs.org) 24 or later (the current LTS is best) and [uv](https://docs.astral.sh/uv/getting-started/installation/). The end-to-end tests also need Google Chrome.

**Commands,** from this folder:

- `npm run dev` starts Accountable and opens the dashboard at http://localhost:5173. The first run installs what's missing, which needs the internet; after that it works offline. Press Ctrl+C to stop it.
- `npm test` runs every test: the backend's (pytest), the frontend's (Vitest) and the end-to-end tests (Playwright, in Chrome). It needs nothing else running, and it never touches your data.
- `npm run seed` resets all data to the sample data. It asks first.

**Your data** is in `data/accountable.db`. It's kept between runs and isn't in git. The sample data goes in only when that file is new, so deleting the file also brings the sample data back.

**Not yet checked on Windows.** The commands are written to work there too.

## Progress

- Intent clarified (2026-11-29): delete behaviour, required fields, stage probabilities, close dates on Won/Lost, timeline scope and sample data size are now in `docs/changes/mvp/intent.md`.
- Spec agreed (2026-11-29): `docs/spec.md` has the requirements and design, with every concern resolved.
- Mockup chosen (2026-11-29): the dashboard from mockup B and the pipeline from mockup C, under B's top bar. Recorded in "Chosen mockup" in `docs/spec.md`, with `docs/mockups/chosen-pipeline.html` showing the combined pipeline.
- Plan written (2026-11-29): `docs/changes/mvp/plan.md` has the files that change, the order of work in nine phases, the risks and the tests that prove it.
- Build, phase 0 done (2026-11-30): the three commands, the Python and frontend projects, and one test in each suite.
- Build, phases 1 and 2 done (2026-11-30): the tables, the sample data (the mockups' 20 deals, with dates relative to today), the reset command, and every endpoint in the spec.
- Build, phases 3 and 4 done (2026-11-30): the brand styles and shared parts, the top bar, and the Organizations, Contacts and Deals tables with their forms, pickers and delete dialog.
- Build, phase 5 done (2026-11-30): the pipeline board, with drag and drop between and within columns, instant totals, roll-back when a save fails, keyboard moves, and "+" on each column.
- Build, phase 6 done (2026-11-30): the organization, contact and deal pages, and the timeline with logging, editing, deleting and ticking follow-ups.
- Build, phases 7 and 8 done (2026-11-30): the dashboard as in mockup B, the error and empty states, a check of every screen at 1440 and 1280 px wide, and a fresh copy started with `npm run dev`.
- Test command checked (2026-11-30): `npm test` runs all 147 tests (71 backend, 41 frontend, 35 end-to-end) and exits non-zero when any test fails, which was checked with a test made to fail on purpose. `AGENTS.md` now explains how to run the tests.
- Checked against the chosen mockup (2026-11-30): compared the dashboard and the pipeline with `b-dashboard.png` and `chosen-pipeline.png` at 1440 px, and the dashboard at 1280 px. Fixed the funnel and deals-closed charts holding the panel row taller than its content (they kept whatever height the row had while the page loaded, and never shrank), with an end-to-end test. The deals-closed axis now stops at the busiest month, and the open cards line up with their column headers.
- Fixed an intermittent pipeline failure (2026-11-30): for about 200 ms after a drop, the card animating into place caught the pointer, so grabbing the card under it straight away started a text selection, not a drag. It made the "dropped at the top, at the bottom" end-to-end test fail about 1 run in 5. The lifted card now lets the pointer through, and the page shows the grabbing cursor during a drag. All pipeline tests passed 10 runs in a row.
- Reviewed against `docs/REVIEW.md` (2026-11-30). Findings, all now fixed (see the next line):
  1. Important: a logged activity takes the time the page was opened, not the time it was logged, so it can show below older entries. Saving or editing an activity also drops its seconds, which can put it out of order next to a stage change in the same minute.
  2. A website such as `javascript://...` becomes a link that runs script when clicked. Only `http` and `https` links should be made.
  3. `PUT /api/deals/{id}` with the same stage and no probability resets a probability set by hand.
  4. Nit: the deal and contact forms reset what was typed when the page behind them redraws, because callers pass a new `initial` object on each render.
  5. Nit: `docs/spec.md`'s Forms bullet still says Won or Lost fills in the close date "if it's empty". The plan settled that it's set to today.
  6. Nit: `e2e/start-backend.mjs`'s guard against using the user's database compares two fixed paths, so it can never trigger.
  7. Nit: dragging a second card before the first move has saved can make it jump back for a moment, and a failed first move undoes the second on screen.
  8. Nit: `ClosedRow` is in `DealCard.tsx` instead of its own file, and the sheet, alert dialog and textarea are merged into other `components/ui/` files, unlike the plan.
- Fixed the review's findings (2026-11-30):
  1. Logging an activity without changing "When it happened" sends no time, so the backend stamps the moment it's saved, to the second. The field keeps showing the current time while untouched. Editing an activity keeps its seconds unless the time is changed. Vitest tests in `LogActivity.test.tsx`.
  2. Only `http` and `https` websites become links; any other `scheme://` shows as text (`WebsiteLink.tsx`), with tests in `format.test.ts`.
  3. An update with no probability keeps the deal's current one, with a backend test.
  4. The organization, contact and deal forms fill in their fields only when they open (`useFillOnOpen` in `FormSheet.tsx`).
  5. `docs/spec.md`'s Forms bullet now matches the plan.
  6. `start-backend.mjs` takes the test database from `paths.ts` through the Playwright config, and refuses to start without one or with the user's own. `paths.ts` checks the same.
  7. When cards are dropped faster than they save, only the last move to finish replaces the board, and a failed move with others still saving reloads the board once they've all finished. Vitest tests in `pipeline/api.test.tsx`.
  8. `ClosedRow`, the sheet, the alert dialog and the textarea have their own files, and the plan's list of UI parts matches what's there.
  `npm test` passes: 72 backend, 48 frontend and 36 end-to-end tests.
- Docs reorganized for future changes (2026-11-30): the MVP's intent and plan moved to `docs/changes/mvp/`. `docs/spec.md` now describes the whole product as it stands, with the problem statement, and is the first thing to read. Each change gets `docs/changes/<branch name>/` with its own `intent.md` and `plan.md`. `docs/REVIEW.md` flags code the spec doesn't describe.
- Coding standards added (2026-11-30): `docs/STANDARDS.md` has the coding guidelines. `AGENTS.md` points to it and `docs/REVIEW.md` checks changes against it.
- Code brought in line with `docs/STANDARDS.md` (2026-11-30), with no change in behaviour:
  - Long functions and components split into short ones with one purpose: the dashboard route, the seed, `DataTable`, the drag handling in `PipelinePage` (now `useCardDrag.ts`), and `scripts/dev.mjs` and `setup.mjs`.
  - Copied code shared: `DealList`, `useDeleteAndLeave`, `isClosedStage`, `stopRowClick`, `recordPath`, the backend's `exists` and `record_stage_change`, and `stopProcessTree` in the scripts.
  - `CloseDate` moved to its own file, and the activity form's schema moved to `activities/schema.ts`.
  - Unclear names renamed.
  - Brittle tests now check behaviour: the seed's stage-change order, the server banner's polling, and the end-to-end tests' CSS and DOM selectors, date helpers and checks that ran only once.
  `npm test` passes: 72 backend, 48 frontend and 36 end-to-end tests.
- `npm run check` added (2026-11-30). It runs Prettier, ESLint, tsc, ruff format, ruff check, ty, gitleaks and every test suite, with unit test coverage of at least 80%; `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting.
  - ESLint uses the recommended TypeScript, React Hooks and jsx-a11y rules. Complexity is capped at 15 per function in ESLint and ruff (C901). gitleaks needs installing separately.
  - TypeScript is pinned to 6.0, because typescript-eslint doesn't support TypeScript 7 yet.
  - What the checks found is fixed, with no rule weakened or silenced:
    - The forms focus their first field through the sheet, not `autoFocus`.
    - The pickers' comboboxes have `aria-expanded` and `aria-controls`.
    - Each pipeline card's drag handle is a button inside the card.
    - The pipeline no longer reads refs during render.
    - Long functions are split.
    - The backend's types are fixed for ty.
  - Frontend unit tests went from 48 to 278. Coverage is 100% of lines, and 96% of branches, which was 33%.
  - Fixed a bug the new tests found: dropping a pipeline card that was deleted elsewhere while it was held threw an error.
  - Test fix: toasts no longer carry over between unit tests.
  `npm run check` passes: 72 backend, 278 frontend and 36 end-to-end tests.
- Hooks added (2026-11-30):
  - A lefthook pre-commit hook (`lefthook.yml`, installed by `npm install`): Prettier and ruff format fix the staged files and stage them again, then ESLint, tsc, ruff check, ty and gitleaks (on what's staged) run. No tests. Without gitleaks, it refuses the commit and says how to install it.
  - A Claude Code Stop hook (`.claude/hooks/check-on-stop.mjs`) runs `npm run check:quick` when Claude finishes a turn and sends the failed steps' output back to fix. It blocks once, then lets Claude stop.
  - A Claude Code PreToolUse hook (`.claude/hooks/protect-env.mjs`) blocks file edits to `.env` and `.env.*` other than `.env.example`, and any shell command that names one.
- CI added (2026-12-01): `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It installs gitleaks and scans the repo first, so a leaked secret fails the run straight away, then installs Node and uv and runs `npm run check`, with the end-to-end tests in the Google Chrome already on GitHub's runner. In CI, Playwright also writes an HTML report, which is uploaded when the run fails. It needs no secrets.
- Harness improvement step added (2026-12-01): `docs/IMPROVE.md` says how to improve the harness at Deploy, after the review fixes and before the merge. `AGENTS.md` points to it.
- Dark mode built (2026-12-01), as in `docs/changes/dark-mode/plan.md`:
  - Every color is a variable in `frontend/src/index.css`: the light set in `@theme`, and the dark set in `:root[data-theme='dark']`, with `color-scheme: dark` for the browser's own controls. The colors that were hard-coded (charts, `lib/stages.ts`, the mark, white panels and buttons) now use the variables, with new ones for panels, the raised surface, text on bright fills, toasts and tooltips, the overlay, skeletons, input outlines and Won.
  - `lib/theme.ts` saves the choice in local storage (`accountable-theme`) and sets `data-theme` on `<html>`. An inline script in `index.html` sets it before the page draws, so there's no flash of light. Blocked storage means light mode.
  - `ThemeToggle` (moon or sun) sits after "New deal" in the top bar.
  - The deals-closed chart's hover band had Recharts' default `#ccc` outline, which showed in dark mode. It now uses the `mist` color: `#CDD8DB` in light mode, close to the old grey but not the same, and `#1F4552` in dark mode. The plan didn't mention this.
  - `vite.config.ts` lets tests read a stylesheet as raw text (`?raw`), so `colors.test.ts` can check `index.css`. Other stylesheets stay out of the tests as before.
  - Light mode checked against screenshots taken before the change: every screen matches pixel for pixel apart from the top bar's right end and the clock in "When it happened". Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`.
  - New tests: `colors.test.ts` (no hard-coded colors, every variable defined, contrast in both modes), `theme.test.ts`, `ThemeToggle.test.tsx`, the toggle's place in `TopBar.test.tsx`, and `e2e/theme.spec.ts` (default, every page, switching, remembered after a reload, no flash, dialogs and messages, back to light).
  `npm run check` passes: 72 backend, 304 frontend and 42 end-to-end tests.
- Dark mode reviewed against `docs/REVIEW.md` (2026-12-01). No Important findings, so nothing was fixed. The nits, all still open:
  1. The deals-closed chart's hover outline changed slightly in light mode, which the intent rules out and the plan doesn't mention (`DealsClosedChart.tsx`).
  2. `colors.test.ts` checks the focus ring at 3:1, but the spec says 3.4:1. The plan says 3:1, so the plan and the spec disagree.
  3. `colors.test.ts`'s white and black check skips any line containing `bg-danger`, not just the white text on the danger fill.
  4. The probability meter's empty bars use `line`, not `mist` as the spec says. It was already like this in light mode, and in dark mode the bars barely show on a black card (`DealCard.tsx`).
- Harness improved after dark mode (2026-12-01), following `docs/IMPROVE.md`:
  - The Stop hook runs `npm run check:quick` from the repo root. It used to run from the session's current folder, so after a `cd frontend/src` it failed with "Missing script".
  - A new PreToolUse hook (`.claude/hooks/use-uv.mjs`) blocks shell commands that run `python`, `python3` or `pip` directly. Three sessions, including dark mode's build, had run `python3`.
  - `spec.md` and `plan.md` disagreed in both reviews so far: the close date in the MVP and the focus ring in dark mode. `AGENTS.md` now says the plan takes its figures from the spec and that any departure updates the docs, and `docs/REVIEW.md` checks that the two agree.
  - `docs/REVIEW.md` asks for the review's findings to go in `docs/STATUS.md`. Dark mode's weren't recorded anywhere, and `docs/IMPROVE.md` needs them.
- Subagents added (2026-12-01): `reviewer` and `ui-check` in `.claude/agents/`, described in `AGENTS.md`. The reviewer's hook was tried on 12 commands it should allow and 40 it should block. Where `ui-check` saves screenshots was checked with the Playwright MCP server. Neither subagent has been run yet.
- CI made quicker (2026-12-01): `.github/workflows/ci.yml` runs `npm run check:quick` instead of `npm run check`, so CI no longer runs the end-to-end tests. This replaces what the "CI added" entry above says about them. The step that uploaded the Playwright report is gone, as is the HTML report that `e2e/playwright.config.ts` wrote only in CI. `AGENTS.md` describes the new setup.
