The MVP is built: every phase of `docs/changes/mvp/plan.md` is done and `npm test` passes. Next: the course's Test stage.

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
