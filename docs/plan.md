# Plan: building the Accountable MVP

This plan says how to build what `docs/spec.md` describes. The spec decides how the app behaves and looks. This plan decides how it's built and in what order. If they seem to differ on behaviour or look, the spec wins, except for the points under "Spec gaps, settled here" in Risks.

How to use it:

- Work through "Order of work" one phase at a time. Each phase ends with `npm test` passing and a line in `docs/STATUS.md`. The user does the commits.
- Write each phase's tests from "Proof" in the same phase, and run them as you go.
- Add Python packages with `uv add`, never pip, and run Python with `uv run`. No emojis in code, logs or messages.
- The chosen mockups are the visual reference: `docs/mockups/b-dashboard.html` and `docs/mockups/chosen-pipeline.html`, with their screenshots. Their colors, tints and spacing can be copied from `docs/mockups/shared/base.css`, `b.css` and the pages' own styles.

## Files that change

None of the app exists yet, so almost every file is new. Files marked "generated" come from a tool and aren't edited by hand.

### How the code is organized

Both halves are organized by section, not by kind of file:

- **One backend file per section,** holding its routes, request and response models, queries and rules. The tables are all in `db.py`, which keeps the data model in one place and lets the section files use each other without import loops: `activities.py` uses no other section, `deals.py` uses activities, `contacts.py` uses deals and activities, and `organizations.py` uses contacts and deals. `pipeline.py` uses deals, and `dashboard.py` uses deals and activities.
- **One frontend folder per section,** holding its pages and forms, and an `api.ts` with its types and data hooks. Pieces used by more than one section live in `components/` and `lib/`.
- **Short route handlers.** Rules needed in more than one place are plain functions that take a database connection. These include changing a stage, moving a card, deleting with unlinking, and building a timeline. Routes and tests call them directly, and so can later features.
- **No extra layers.** There are no repository or service classes, no base classes, and no generic code that builds the routes or pages for every kind of record. A section's file becomes a package only once it's hard to read, at around 400 lines.

Adding a section later, such as Products, means:

- a table in `db.py`;
- one backend file, and one line in `main.py` to include its routes;
- one frontend folder;
- a route in `App.tsx` and a tab in the top bar.

Little of that touches another section's files, so sections built at the same time rarely collide.

### Already in the repo

| File | Change |
|---|---|
| `docs/STATUS.md` | How to run the app (one-time setup, the three commands, the address, where the data lives, how to reset it), and a line for each finished phase |
| `.gitignore` | Add `data/`, which holds the user's database and the tests' (`*.db` is already ignored) |

`README.md`, `docs/intent.md`, `docs/spec.md` and `docs/mockups/` don't change.

### Repo root

| File | What it holds |
|---|---|
| `package.json` | the `frontend` workspace, `engines.node >= 24`, the scripts below, and `@playwright/test` as a dev dependency |
| `package-lock.json` | generated |
| `pyproject.toml` | Python `>=3.12,<3.13`; FastAPI, `uvicorn[standard]`, SQLAlchemy 2 and `email-validator`; a dev group with pytest and httpx; `[tool.uv] package = false`; pytest settings `testpaths = ["backend/tests"]` and `pythonpath = ["."]` |
| `uv.lock` | generated |
| `.python-version` | `3.12` |

The npm scripts:

- `dev`: `node scripts/dev.mjs`
- `test`: `node scripts/test.mjs`
- `seed`: `uv run python -m backend.seed`
- `test:backend` (`uv run pytest`), `test:frontend` (`npm run test -w frontend`) and `test:e2e` (`playwright test -c e2e`), so each suite can also run alone.

### `scripts/`

Plain Node with built-in modules only, because these run before `npm install` has.

| File | What it does |
|---|---|
| `setup.mjs` | Used by `dev` and `test`. Checks that Node is 24 or later and uv is installed, and if not, says what to install and where from. Runs `npm install` when `node_modules` is missing or older than `package-lock.json`, then `uv sync`. When it installs, it says "Installing Accountable's packages. This needs the internet the first time only." |
| `dev.mjs` | Runs `setup.mjs`. Checks ports 8000 and 5173 are free ("Port 8000 is in use. Is Accountable already running in another window?"). Starts the backend (`uv run uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir backend`) and waits for `/api/health`. Then it starts Vite with `--open`, so the browser opens on the dashboard once both are ready. Each line of output starts with `api` or `web`. Ctrl+C stops both. If one stops, the other stops too, with a message. |
| `test.mjs` | Runs `setup.mjs`, then the backend, frontend and end-to-end suites in turn. Runs all three even if one fails, prints a line with each one's result, and exits with 1 if any failed. |

On Windows, `npm` and `npx` are `.cmd` files, so they're started with `shell: true`. Paths are built with `path.join`.

### `backend/`

A Python package, imported as `backend` and run from the repo root. Importing a module never touches the disk. The database is opened when the app starts. The shared parts come first, then one file per section.

| File | What it holds |
|---|---|
| `__init__.py` | empty |
| `main.py` | `create_app(db_path=None)`, and `app = create_app()` for uvicorn. On start, it makes the data folder, notes whether the database file is new, creates the tables, and writes the sample data if the file was new. It registers the error handlers, `GET /api/health` (new, see "Spec gaps"), `GET /api/meta` (the stages, statuses and activity types, taken from the section files) and each section's routes. |
| `db.py` | <br>- The database path: `ACCOUNTABLE_DB` from the environment, or `data/accountable.db` under the repo root. The root is found from this file's location, not the working folder.<br>- The engine, and the four tables as SQLAlchemy Core `Table` objects, with the fields in the spec's "Data model" plus `created_at` and `updated_at`.<br>- Foreign keys are declared (SQLite doesn't enforce them; Postgres will). Indexes on every link column, on `deals(stage, position)` and on `activities(follow_up_date)`.<br>- `create_tables()` and `reset_tables()` (drop all, create all).<br><br>The only module that knows the database is SQLite. |
| `clock.py` | `now()` and `today()`, the only places the backend reads the time. Local time, no time zone. Tests fix `now` with `set_now()` and clear it afterwards. |
| `errors.py` | Plain-words errors. A helper gives the 404 for a missing record: "This deal doesn't exist. It may have been deleted." (or organization, or contact). A handler turns validation errors into `{"detail": "Check the highlighted fields.", "fields": {...}}`, with the messages below. |
| `seed.py` | The sample data and `write_sample_data(conn, now)`. Also the reset command: it asks "Reset all data to the sample data? Type yes to continue.", resets on `yes`, and says "Nothing was changed." for anything else, including no input at all. `--yes` skips the question, for the tests. |
| `organizations.py` | Models, queries and routes: <br>- the list, with each organization's contact count, open deal count and open pipeline value<br>- create, update, delete with unlinking, and delete-impact<br>- one organization, with its contacts and deals |
| `contacts.py` | Models, queries and routes: <br>- the list, with each contact's organization and last activity date<br>- create, update, delete with unlinking, and delete-impact<br>- one contact, with their organization, deals and timeline |
| `deals.py` | Models, queries and routes: the list, create, update, delete, delete-impact, and one deal with its timeline. Also the deal rules, as plain functions: <br>- the stages (key, label, usual probability, open)<br>- expected revenue in cents (value × probability), and rounding to whole dollars, half up. Totals add the cents before rounding.<br>- whether a deal is late<br>- positions: the top of a column, between two neighbours, and renumbering a column<br>- `change_stage()`, which applies the stage rules and adds the `stage_change` entry |
| `activities.py` | Models, queries and routes: log, edit, delete, and done. Also: <br>- the activity types<br>- a follow-up's state: overdue, upcoming, later or done<br>- the timelines: a deal's, a contact's (their own activities plus those of the deals they're the main contact on, each with the deal's id and name), and the latest entries for the dashboard. Newest first by `occurred_at`, then by `id`. |
| `pipeline.py` | `GET /api/pipeline` (the columns in board order, with the column and board totals) and `POST /api/deals/{id}/move` |
| `dashboard.py` | `GET /api/dashboard`: the headline figures, the six months, the funnel (with the furthest stage each deal reached), the follow-ups and the recent activity |

**Field messages,** the same in the backend and the forms. Names are trimmed, and a name of only spaces counts as empty.

- Name: "Enter a name." and "Keep the name to 200 characters or fewer."
- Email: "Enter a valid email address."
- Value: "Enter an amount from $0 to $1,000,000,000."
- Probability: "Enter a number from 0 to 100."
- Close date of a won or lost deal: "A won or lost deal needs a close date."
- When it happened: "This can't be in the future."
- Description: "Enter a description." and "Keep the description to 5,000 characters or fewer."
- A linked record that doesn't exist: "This organization doesn't exist. It may have been deleted." (or contact, or deal).

**How the deal routes apply the stage rules:**

- **Create:**
  - The probability is the one sent, or the stage's usual one if none was sent. It's always 100 for Won and 0 for Lost.
  - A Won or Lost deal with no close date gets today.
  - The deal goes to the top of its column: the column's lowest position minus 1, or 1 in an empty column.
  - No timeline entry.
- **Update with a new stage:**
  - The probability is the one sent, forced to 100 or 0 for Won or Lost. The form resets it when a stage is chosen (see "Spec gaps").
  - Moving to Won or Lost uses the close date sent, or today if none was sent.
  - The deal goes to the top of its new column and gets a `stage_change` entry dated now.
- **Update with the same stage:** the fields change and nothing else happens. Clearing a won or lost deal's close date is refused.
- **Move** (`{stage, before_id, after_id}`):
  - A new stage follows the rules above, with the usual probability and today as the close date. The position is where the card was dropped.
  - If a neighbour isn't in that column, is the deal itself, or the two neighbours are the wrong way round, the move is refused with a 409: "The board changed. It has been refreshed."
  - The response is the whole pipeline, as `GET /api/pipeline` returns it.

**Response shapes the frontend relies on:**

- **A deal, in lists and on the board:** id, name, stage, value, probability, expected (whole dollars), close_date, is_late, position, and organization and contact (each `{id, name}` or null).
- **Pipeline:**
  - `columns`: one per stage, in order. Each has the stage, label, open, count, value and expected, and its deals in board order.
  - `board`: the count, value and expected revenue of the open deals.
- **Dashboard:**
  - `headline`: revenue and deals won this month and last month, plus the open pipeline's value, count and expected revenue.
  - `months`: six entries, oldest first. Each has the month (`2026-11`), revenue, won and lost.
  - `funnel`: five steps. Each has the stage, value, count and share (null for New).
  - `follow_ups`: `overdue` and `upcoming` lists. Each entry has the activity's id, type, description, follow_up_date and `on` (`{kind: contact or deal, id, name}`).
  - `recent`: the 10 latest timeline entries, each with type, description, occurred_at, from_stage, to_stage and `on`.
- **A timeline entry:** id, type, description, occurred_at, follow_up_date, follow_up_done, from_stage and to_stage. On a contact's timeline, an entry from one of their deals also has `deal` (`{id, name}`).

### `backend/tests/`

The pytest files, described under Proof: `conftest.py`, `test_main.py`, `test_seed.py`, `test_restart.py`, and one file for each section, `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_activities.py`, `test_pipeline.py` and `test_dashboard.py`. A section's file tests its plain rule functions first, then its routes.

### `frontend/`

React 19, Vite and TypeScript. The libraries are the spec's list, at their current major versions, pinned by the lockfile:

- React Router 7, TanStack Query 5 and TanStack Table 8.
- dnd-kit (`@dnd-kit/core` and `@dnd-kit/sortable`) and Recharts 3.
- React Hook Form with Zod, and a version of `@hookform/resolvers` that supports the installed Zod.
- shadcn/ui on Radix, and Tailwind CSS 4 with `@tailwindcss/vite`.
- Sonner, lucide-react and date-fns.
- `@fontsource/instrument-sans`, `@fontsource/instrument-serif` and `@fontsource/jetbrains-mono`.

There's one addition, `react-number-format`, for the value field: "$" in front, thousands separators, digits only, and the caret doesn't jump while typing. For tests: Vitest, jsdom and Testing Library (`react`, `user-event`, `jest-dom`).

| File | What it holds |
|---|---|
| `package.json` | scripts `dev` (vite), `build`, and `test` (`tsc --noEmit`, then `vitest run`) |
| `index.html` | the root element and the favicon link |
| `public/favicon.svg` | the small Sea Green mark, so the browser never asks for a missing favicon |
| `vite.config.ts` | <br>- React and Tailwind plugins, and the `@/` alias for `src/`<br>- port 5173 with `strictPort`<br>- `/api` passed to `http://127.0.0.1:` plus `ACCOUNTABLE_API_PORT` (8000 if it isn't set)<br>- Vitest settings: jsdom and `src/test/setup.ts` |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | strict TypeScript |
| `components.json` | shadcn's settings |
| `src/main.tsx` | fonts, styles, the router, and the query client from `lib/api.ts` |
| `src/App.tsx` | <br>- The layout: top bar, server banner, page and toaster.<br>- The routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, and a not-found route.<br>- Each page sets the tab title: "Deals · Accountable", or the record's name. |
| `src/index.css` | Tailwind, and every brand value as a CSS variable: the spec's colors, stage tints and text shades, the page background, the radii (18, 22, 12 and 8 px, and fully rounded), the soft Midnight shadow, the Cerulean focus ring and the type sizes. shadcn's variables point at these. A `panel` class gives the white rounded panel. |
| `src/test/setup.ts` | jest-dom matchers and cleanup |

**Shared by every section:**

| File | What it holds |
|---|---|
| `src/lib/api.ts` | <br>- The `fetch` wrapper. A 4xx gives an `ApiError` with `detail` and `fields`. A network failure, or a 5xx with no JSON body, marks the server as down.<br>- The query client. Queries aren't retried after a 4xx, and are retried once after a network error. Changes are never retried.<br>- After any successful change, the query client invalidates every query, so no section needs to know which screens show its data. |
| `src/lib/format.ts` | <br>- money (`$12,500`) and short money (`$85K`, `$1.2M`)<br>- percentages<br>- dates (`Mar 12, 2026`), and dates with times (`Mar 12, 2026, 2:30 PM`)<br>- "Today", "Tomorrow", "in 3 days", "3 days overdue" and "2 hours ago"<br>- plurals and initials<br><br>Dates from the API are read with date-fns `parseISO`, never `new Date("2026-11-29")`, which reads a date as UTC. |
| `src/lib/stages.ts` | each stage's and activity type's fill, tint, text shade and icon. Rules such as probabilities come from `/api/meta`, not from here. |
| `src/lib/utils.ts` | shadcn's `cn()` |
| `src/components/ui/` | shadcn parts: button, input (with the select), textarea, checkbox, toggle group, alert dialog, sheet, popover, command, tooltip, skeleton and sonner. Labels are plain `<label>` elements in `FormSheet`'s `Field`. Restyled to the brand: no outlines on panels, the spec's radii and button styles, and Sea Mist input outlines that turn Cerulean on focus. |
| `src/components/TopBar.tsx` | The wordmark, the five tabs (the current one a Sea Green pill), and "New deal", which opens the deal form from any page |
| `src/components/PageHeader.tsx` | the page title and the page's main action |
| `src/components/Pills.tsx` | the stage pill, status pill and Late tag |
| `src/components/DataTable.tsx` | The shared table: <br>- search, using each row's search text, built with the same formatters as the cells<br>- sorting, with the arrow and the three-click cycle. Stage and status sort in their own order, numbers and dates as such, and empty values come last both ways.<br>- 25 rows a page<br>- labelled Edit and Delete on each row, and a click elsewhere on the row opens the record<br>- the empty states<br>- number columns right-aligned in JetBrains Mono |
| `src/components/FormSheet.tsx` | The 480 px side panel every form sits in. Save and Cancel, Save disabled while saving, the confirmation message, and "Discard your changes?" when closing with changes. |
| `src/components/DeleteDialog.tsx` | loads the delete impact, writes the spec's sentences, and focuses Cancel first |
| `src/components/ServerBanner.tsx` | The "server isn't responding" banner. `/api/health` is tried every 15 seconds, or every 3 while the banner shows. When the server answers again, the banner goes and every query refetches. |
| `src/components/NotFound.tsx`, `Skeletons.tsx` | the not-found page and the grey loading shapes |

**One folder per section.** Each `api.ts` holds that section's types, query hooks and changes. Each form defines its own Zod schema, with the backend's messages. A page shows the forms it opens: for example, the organization page has its own contact form, with the organization already chosen.

| Folder | What it holds |
|---|---|
| `src/organizations/` | `api.ts`, `OrganizationsPage.tsx`, `OrganizationPage.tsx`, `OrganizationForm.tsx` (industry suggestions come from the organizations already loaded) and `OrganizationPicker.tsx` (searchable, with "No organization") |
| `src/contacts/` | `api.ts`, `ContactsPage.tsx` (with the status tabs), `ContactPage.tsx`, `ContactForm.tsx`, and `ContactPicker.tsx`. The picker is searchable, with "No main contact", and lists the chosen organization's contacts first. Choosing a contact when the organization is empty fills in the contact's organization. |
| `src/deals/` | `api.ts`, `DealsPage.tsx`, `DealPage.tsx` and `DealForm.tsx` (with the value field) |
| `src/activities/` | `api.ts`, `Timeline.tsx`, `LogActivity.tsx` and `ActivityForm.tsx`. The contact and deal pages use the timeline. |
| `src/pipeline/` | <br>- `api.ts`: the board, and the optimistic move (see Phase 5)<br>- `board.ts`: pure functions. Moving a card to a stage and index changes its stage, probability, close date and late flag as the rules say. Also the neighbours to send to the move endpoint, and the column and board totals, with expected revenue in cents rounded half up, as in `deals.py`.<br>- `PipelinePage.tsx`: the summary figures, the board, dragging, and what the screen reader says during a drag<br>- `Column.tsx`, `DealCard.tsx` (with the contact's initials) and `ClosedRow.tsx` |
| `src/dashboard/` | `api.ts`, `DashboardPage.tsx`, `Hero.tsx`, `RevenueChart.tsx`, `Funnel.tsx`, `DealsClosedChart.tsx`, `FollowUps.tsx` and `RecentActivity.tsx` |

Vitest files sit beside the code they test, as `*.test.ts` or `*.test.tsx`. They're described under Proof.

### `e2e/`

| File | What it holds |
|---|---|
| `playwright.config.ts` | <br>- the installed Google Chrome (`channel: "chrome"`), one worker, a 1440 × 900 viewport, and a trace kept when a test fails<br>- `baseURL` `http://localhost:5199`<br>- two web servers: `start-backend.mjs` on port 8100, and Vite on 5199 with `ACCOUNTABLE_API_PORT=8100`<br>- never reuses a server that's already running |
| `start-backend.mjs` | Deletes `data/test/e2e.db`, then starts uvicorn with `ACCOUNTABLE_DB` set to it, so its first start fills it as with any new database. Refuses to start if the path is the user's `data/accountable.db`. |
| `fixtures.ts` | The `test` every spec uses, with three automatic fixtures: <br>- **Fresh data:** runs `uv run python -m backend.seed --yes` against the test database before each test.<br>- **Console guard:** fails the test on any console error or warning, or any uncaught page error, unless the test names the one it expects.<br>- **Offline guard:** fails the test on any request to a host other than `localhost` or `127.0.0.1`. |
| `helpers.ts` | drag a card with the mouse moving in steps, find a table row, fill in the side panel |
| `sample.ts` | the sample data's known figures, listed under Proof |
| `*.spec.ts` | described under Proof |

## Order of work

Nine phases. The backend comes first and is finished and tested before the screens that use it, so each screen is built against a working API. The pipeline comes before the record pages and the dashboard because it's the riskiest part.

A phase is done when its "Done when" is true, `npm test` passes and `docs/STATUS.md` has a line for it.

### Phase 0: Skeleton and commands

1. Create `package.json`, `.python-version` and `pyproject.toml`, adding packages with `uv add fastapi "uvicorn[standard]" sqlalchemy email-validator` and `uv add --dev pytest httpx`.
2. Create `frontend/` from Vite's React TypeScript template and remove its demo content. Add Tailwind, the `@/` alias, the `/api` proxy and the favicon.
3. Write `backend/main.py`, `db.py` (the path and engine only) and `clock.py`, with `/api/health` only, and the three scripts in `scripts/`.
4. Set up the three test suites with one small test each, and the e2e config, `start-backend.mjs` and `fixtures.ts`. The e2e test opens `/` and finds the app's title.
5. Add `data/` to `.gitignore`.

Done when:

- `npm run dev` opens the browser on the app.
- `npm test` runs all three suites and passes.
- A test made to fail on purpose makes `npm test` exit with 1. Then remove it.

### Phase 1: Data, rules and sample data

1. The four tables and their indexes in `db.py`, created on start.
2. The deal rules in `deals.py` (stages, expected revenue, late, positions) and the follow-up states in `activities.py`, as plain functions, with their tests written first. Their routes come in Phase 2.
3. `seed.py`: the sample data described below, written when the database file is new, and the reset command.
4. `test_seed.py` and `test_restart.py`.

Done when:

- Deleting `data/accountable.db` and starting the app gives the sample data.
- `npm run seed` asks first, and resets on "yes" while the app is running.
- Changes are still there after a restart.

#### The sample data

The 20 deals are the ones in `docs/mockups/shared/mockup.js`, with the same organizations, main contacts, values, stages and dates. That way the app can be compared with the mockups figure for figure.

The dates in `mockup.js` assume today is Nov 29, 2026. The seed stores each one relative to the day it's written:

- **Open deals' close dates:** days from today. For example, Maintenance contract was due 21 days ago, and Support plan renewal is due in 73 days.
- **Won and lost deals' close dates:** months back and a day of the month. For example, Platform upgrade is this month, on the 17th.
  - The day is cut to the month's last day if the month is shorter.
  - In the current month, it's cut to today.
  - That way every deal stays in its month, whatever day the data is written.
- **Activities, follow-ups and stage changes:** days or hours before now, and never after it, even when the data is written just after midnight on the 1st.

The rest:

- **Organizations:** the five in `mockup.js` (Brightwave Software, Halden Manufacturing, Northpine Health, Copperleaf Retail and Ridgeway Logistics), and Larkfield Financial in financial services, which has contacts but no deals. Each has a `.example` website and a line or two of notes.
- **Contacts, 15:** the 12 named in `mockup.js` and three more.
  - Customers (5): Maya Chen, Daniel Okafor, Elena Petrova, Sofia Alvarez and Tom Becker, the main contacts of the won deals.
  - Qualified (4): Priya Raman, Marcus Reed, Lucas Moreau and Chloe Martin.
  - Leads (6): James Whitfield; Grace Liu and Hannah Lindqvist, both at Larkfield Financial; one more at Ridgeway Logistics; and two with no organization.
- **Stage history:** each deal has `stage_change` entries for the path it took, spread over the weeks before its close date, or before today for open deals.
  - Most deals go through every stage. Analytics add-on and one other skip a stage.
  - The lost deals reach the stage given in `LOST_AT` before they move to Lost.
  - Deals still at New have no history.
- **Activities, 30:** 10 notes, 10 calls and 10 emails over the last 90 days, on contacts and on deals, telling the same story as the deals.
  - They include the follow-ups and recent entries in `mockup.js` (`FOLLOW_UPS` and `RECENT`), with the same descriptions and ages.
  - Follow-ups: the 3 overdue and 4 upcoming ones there, 2 due later than 7 days ahead, and 3 done.
- **Board order:** each column in the order of `mockup.js`.

### Phase 2: The API

1. `errors.py`, with the messages under "Files that change", and `/api/meta`.
2. The sections' routes, in this order:
   - organizations, contacts and deals, with `change_stage()`;
   - activities, done and the timelines;
   - the views that bring sections together (an organization with its contacts and deals, a contact with their deals and timeline);
   - the delete-impact endpoints and the deletes. Each delete happens in one transaction.
3. `pipeline.py`, with the move, then `dashboard.py`.
4. Each section's tests as it's written.

Done when: every endpoint in the spec's API table, and `/api/health`, works as described, and the sample data's dashboard and pipeline figures match the known figures under Proof.

### Phase 3: Frontend foundation

1. The fonts, `index.css` with the brand variables, and the Tailwind theme.
2. shadcn, with the parts in `components/ui/` added and restyled.
3. `lib/api.ts`, `lib/format.ts` and `lib/stages.ts`, with Vitest tests for the formatting.
4. The layout: the top bar, routes with placeholder pages and tab titles, the server banner, the not-found page, the skeletons and the toaster.

Done when:

- The tabs move between pages and show the current one.
- Stopping the backend shows the banner within a few seconds, and starting it again removes it.
- The console stays clean.

### Phase 4: Tables and forms

1. `DataTable`, with its tests.
2. The Organizations, Contacts and Deals tables, and their sections' `api.ts`. The Contacts status tabs are kept in the address, as `?status=lead`.
3. `FormSheet`, and the organization, contact and deal forms, with the pickers and the value field. Errors from the backend show under their fields. The top bar's "New deal" opens the deal form from any page.
4. `DeleteDialog`, using the delete-impact endpoints.
5. `organizations.spec.ts`, `contacts.spec.ts` and `deals.spec.ts`, apart from their record-page tests, which come in Phase 6.

Done when: every table can add, find, sort, edit and delete, and every change is still there after a refresh.

### Phase 5: Pipeline

1. `board.ts`, with its tests first.
2. The board as in `chosen-pipeline.html`:
   - the summary figures and six columns, with the open ones 1.3 times as wide;
   - the header bars with their totals;
   - the cards, and the late cards;
   - Won and Lost as panels of compact rows.

   The board fills the window's height, and each column scrolls.
3. Dragging, with dnd-kit:
   - A sortable list per column. Each column's cards or panel is also a drop area, so an empty column and the space below the last card take drops.
   - A pointer sensor that starts after 6 px of movement, so a click still opens the deal. The keyboard sensor, with sortable coordinates.
   - A drag overlay for the lifted card, a placeholder where it will land, and scrolling inside a column when a card nears its edge.
   - Plain words for the screen reader: "Picked up Data migration.", "Moved into Proposal, position 2 of 4.", "Dropped in Proposal."
4. The move:
   - During a drag, the board works on its own copy of the columns and ignores refetches.
   - On the drop, it applies `board.ts` to the pipeline query's data, so the totals change at once, and sends the move.
   - If the save works, the response replaces the board.
   - If the save fails, the card goes back, with "Couldn't move the deal. Try again." A 409 refetches the board and shows the backend's message.
5. "+" on a column opens the deal form at that stage. Clicking a card opens the deal's page.
6. Take a Playwright screenshot at 1440 × 900, compare it with `chosen-pipeline.png`, and fix what differs.
7. `pipeline.spec.ts`.

Done when: success criterion 4 passes end to end, including a refresh after every drop, and a move made with the keyboard.

### Phase 6: Record pages and timelines

1. The organization, contact and deal pages, each with its header panel and Edit and Delete. Deleting from a record's own page goes to its table. It removes that record's cached data first, so nothing asks for the deleted record.
2. `Timeline` and `LogActivity`:
   - logging, editing and deleting activities, and ticking follow-ups;
   - stage-change entries with the two stage pills, and no Edit or Delete;
   - "On deal:" entries on a contact's timeline.
3. `timelines.spec.ts`, and the record-page tests in the organization, contact and deal specs.

Done when: success criteria 3 and 5 pass end to end.

### Phase 7: Dashboard

1. `Hero.tsx`, with `RevenueChart.tsx`: a Recharts area chart with a 2 px Sea Green line, a faint fill, the last value labelled, a short-money axis, and a tooltip with the month, the amount and the number of deals.
2. `Funnel.tsx`: Recharts' `Funnel` draws the bands, each in its stage color and narrowing to the next step's value. A custom label beside each band shows the name, value, deal count and share, laid out as in `b-dashboard.html`.
3. `DealsClosedChart.tsx`: stacked Recharts bars, with won (Midnight) on the baseline and lost (slate) on top.
   - a 2 px gap between them, and bars at most 24 px wide;
   - 4 px rounding on the top end only;
   - whole numbers on the axis, a legend and a tooltip.
4. `FollowUps.tsx` and `RecentActivity.tsx`.
5. The layout as in `b-dashboard.html`:
   - the hero, then a row of the funnel, deals closed and follow-ups, then recent activity in two columns;
   - the funnel and the chart fill the row's height;
   - the hero is visible without scrolling at 1440 × 900;
   - each chart has a label for screen readers, and a table of its numbers hidden from view.
6. Take a Playwright screenshot at 1440 × 900, compare it with `b-dashboard.png`, and fix what differs.
7. `dashboard.spec.ts`.

Done when: success criterion 6 passes end to end, and the screenshot matches the mockup's layout.

### Phase 8: Finish

1. Check every empty state, loading state and error message in the spec, and write `errors.spec.ts`.
2. Look at every screen at 1440 × 900 and at 1280 px wide, and fix anything off-brand.
3. Copy the repo to a temporary folder without `node_modules`, `.venv` or `data`, run `npm run dev` there, and check the dashboard opens with the sample data (success criterion 1).
4. Write the "How to run" part of `docs/STATUS.md`:
   - the one-time setup: Node.js 24 or later, uv, and Google Chrome for the tests;
   - the three commands and the address;
   - where the data lives, and how to reset it.

Done when: `npm test` passes from a clean start, and STATUS.md says how to run the app.

## Risks

Highest first.

| Risk | What the plan does about it |
|---|---|
| **Dragging on the board.** Drops anywhere in six columns, instant totals, saving and rolling back, keyboard moves and scrolling make this the hardest part. Playwright's drags can also be unreliable with dnd-kit. | <br>- The board's logic is pure functions in `board.ts`, tested first.<br>- During a drag, the board keeps its own copy and ignores refetches until the drop is saved.<br>- The e2e helper moves the mouse in steps, because dnd-kit doesn't notice a single jump.<br>- Every drop test refreshes the page and checks again.<br>- The pipeline has its own phase, before the less risky screens. |
| **Tests wiping the user's data.** A test pointed at `data/accountable.db` would replace it. | <br>- pytest uses a temporary file for each test, and fails if the path is the default one.<br>- The e2e backend refuses the default path.<br>- The reset command only skips its question with `--yes`. |
| **Console errors in normal use.** <br>- Chrome logs every 4xx and 5xx response as an error.<br>- Radix warns when a dialog has no title or description.<br>- Recharts warns when a chart measures zero size.<br>- React warns about missing keys.<br>- A missing favicon logs a 404. | <br>- The e2e console guard fails any test on an error or warning, from Phase 0 on.<br>- Forms check their fields in the browser before saving, so normal use doesn't cause a 422.<br>- A deleted record's cached data is removed before anything refetches.<br>- Every dialog has a title and description.<br>- Charts get a fixed height, or are drawn once their box has a size.<br>- A favicon ships with the app. |
| **Dates near the edges of months.** <br>- A date-only string read as UTC shows the day before in the Americas.<br>- The sample data could put a deal in the wrong month, or an activity in the future, near the start of a month. | <br>- Times are local with no time zone, read through `clock.py` in the backend and `parseISO` in the browser.<br>- pytest writes the sample data as if today were Nov 29, 2026, Jan 1, 2027 just after midnight, Feb 28, 2027, Mar 31, 2027 and Feb 29, 2028. It checks that every won and lost deal stays in its month, that nothing is in the future, and that stage changes come before close dates. |
| **Rounding that differs between the browser and the backend.** The board's instant totals would then change again when the save comes back. | One formula: cents are value × probability, added up, then rounded half up to whole dollars. pytest and Vitest test the same table of cases. |
| **Windows.** It can't be tried on this Mac. `npm` and `npx` are `.cmd` files, Ctrl+C reaches child processes differently, and shell syntax breaks. | <br>- Node scripts only, with `shell: true` for `.cmd` files on Windows and `path.join` for paths.<br>- No shell commands in `package.json`.<br>- STATUS.md says it hasn't been tried on Windows yet. |
| **Working offline.** A font, icon or script loaded from the web would break offline use. | <br>- Fonts come from `@fontsource`, icons from lucide-react, and nothing from a CDN.<br>- The e2e offline guard fails a test on any request that leaves the computer.<br>- The first run needs the internet to install, as the spec says. |
| **Resetting while the app runs.** SQLite could report the database as locked. | <br>- Every transaction is short.<br>- The reset drops and recreates the tables, and writes the sample data, in one transaction.<br>- Every e2e test resets this way while its backend runs, so it's tried dozens of times a run. |
| **Screens showing old data** after a change made on another screen. | Every successful change invalidates every query. With one user's small data, refetching is cheap, and nothing relies on knowing which screen shows what. |
| **The look drifting from the mockups.** shadcn's defaults have outlines, grey palettes and their own radii. | <br>- The brand variables come first, in Phase 3.<br>- shadcn's parts are restyled as they're added.<br>- The pipeline and dashboard phases each end by comparing a screenshot with the chosen mockup. |
| **The funnel in Recharts.** Its `Funnel` may not place the labels as the mockup does. | Try a custom label first. If that can't match `b-dashboard.html`, a small component drawing five SVG shapes is acceptable: the geometry is simple, and the labels and tooltip stay the same. |
| **Pydantic's own messages are technical,** such as "String should have at least 1 character". | `errors.py` maps every validation error to the plain messages above, and the tests check the exact words. |
| **Ports and `localhost`.** Another app may be using port 8000 or 5173. Node can also resolve `localhost` to the IPv6 address while uvicorn listens on IPv4. | <br>- `dev.mjs` checks the ports first and says what to do.<br>- The proxy sends to `127.0.0.1`.<br>- The tests use ports 8100 and 5199. |
| **The size of the build.** A usage limit may stop it part way. | Each phase ends working and tested, and STATUS.md says which phase is done, so the build can pick up from there. |
| **The email check refusing the sample addresses.** | Checked: `email-validator` accepts `.example` addresses and refuses `.test` ones, so the sample data uses `.example`. A test saves every sample contact unchanged. |
| **Changing the tables later.** There are no migrations, and creating the tables doesn't change existing ones. | Fine for the MVP, since the reset recreates the tables. Migrations (Alembic) come with the move to Supabase. |

### Spec gaps, settled here

1. **The close date when Won or Lost is chosen in the deal form.** The spec's "Forms" says the form fills in today "if it's empty". The stage rules and "Decisions to check" say moving to Won or Lost sets the close date to today. The plan follows the stage rules: choosing Won or Lost sets the field to today, and it can be changed before saving. The spec's Forms bullet now says the same.
2. **The probability when the form changes the stage.** The backend saves the probability the form sends. The form resets it to the usual probability when a stage is chosen, so a probability typed after that is kept, as the spec says. Drags always use the usual probability.
3. **"Adding a deal in a column of another stage."** The plan reads this as: a deal added with a column's "+" starts at that stage, with its usual probability. Creating a deal adds no timeline entry, as "No created entries" says.
4. **The Deals page header.** The top bar's "New deal" serves the Deals page, so its header has no second "New deal" button. The empty state still has one.
5. **The funnel's first step** counts every deal, including one created straight into Lost with no history.
6. **How long ago:** "Just now" under a minute, then "5 minutes ago", "2 hours ago" on the same day, "Yesterday", then "Mar 3", with the year added for earlier years.
7. **`GET /api/health`** is new. `dev.mjs` waits on it and the server banner checks it. It returns `{"ok": true}`.
8. **Date fields** use the browser's own date and time inputs, which show dates in the computer's format. Dates show as `Mar 12, 2026` everywhere else.
9. **A won or lost deal created with no close date** gets today, as the form would fill in.

### Decided against

- **Database migrations, and SQLite's foreign-key setting:** the spec rules out raw SQL, and the backend does its own unlinking.
- **Searching, sorting and paging on the server:** the spec keeps them in the browser, and one user's data is small.
- **Live updates over websockets:** there's one user in one browser, and refetching after each change is enough.
- **A state library, such as Redux or Zustand:** TanStack Query holds the server's data, and the rest belongs to the components.
- **An ORM, such as SQLModel or SQLAlchemy's ORM:** the stack says SQLAlchemy Core.
- **Layers and generic code:** no repository or service classes, no base classes, and no generic code that builds the routes, tables or forms for every kind of record. Four kinds of record don't need them, and each section stays readable on its own.
- **Files by kind,** such as one `schemas.py` for every model, or one `queries.ts` for every hook: they grow with every section, and every new section has to edit them.
- **A table in each section's file:** the sections would import each other in loops, and the data model would be spread over four files.
- **A global "form host"** for opening any form from anywhere: only the top bar's "New deal" needs a form outside its own page, and the top bar can show its own deal form.
- **A fixed date in the end-to-end tests:** the sample data is written relative to today, so its figures are the same on any day. Fixing the date in both the browser and the backend would add moving parts for no gain. pytest uses a fixed date.
- **Playwright's own Chromium:** the stack says the installed Chrome.
- **Running the end-to-end tests in parallel:** one worker and one database keep them simple. The course offers it later as an option.
- **FastAPI serving a production build of the frontend:** it isn't needed to run locally. It comes with the move to Render.

## Proof

`npm test` runs everything. Each suite also runs on its own: `npm run test:backend`, `npm run test:frontend` and `npm run test:e2e`.

### The sample data's known figures

pytest and the end-to-end tests both check these. They follow from `mockup.js`.

- **Open pipeline:** $352,000 from 9 open deals, with $178,300 expected revenue.
- **Columns:**

  | Column | Deals | Value | Expected |
  |---|---|---|---|
  | New | 2 | $30,500 | $3,050 |
  | Qualified | 2 | $69,000 | $17,250 |
  | Proposal | 3 | $125,500 | $62,750 |
  | Negotiation | 2 | $127,000 | $95,250 |
  | Won | 8 | $331,000 | $331,000 |
  | Lost | 3 | $170,000 | $0 |

- **This month:** $63,000 won from 2 deals. **Last month:** $113,000 from 2 deals.
- **The six months, oldest first:**
  - revenue $34,000, $22,000, $58,000, $41,000, $113,000 and $63,000;
  - won 1, 1, 1, 1, 2 and 2;
  - lost 0, 0, 1, 1, 0 and 1.
- **Funnel:**

  | Step | Value | Deals | Carried on |
  |---|---|---|---|
  | New | $853,000 | 20 | |
  | Qualified | $822,500 | 18 | 96% |
  | Proposal | $708,500 | 15 | 86% |
  | Negotiation | $531,000 | 11 | 75% |
  | Won | $331,000 | 8 | 62% |

- **Late deals:** 3, Fleet tracking rollout, Data migration and Maintenance contract.
- **Follow-ups:** 3 overdue, and 4 upcoming, 1 of them due today.
- **Records:** 6 organizations; 15 contacts (6 leads, 4 qualified, 5 customers); 20 deals; and 30 activities besides the stage changes.

### Backend unit tests (pytest, `backend/tests/`)

Each test gets its own temporary database, and now fixed at Nov 29, 2026, 2:00 PM, unless it says otherwise. A section's file tests its plain rule functions first, then its routes.

- **`conftest.py`:** the temporary database, the fixed clock, a test client, a client with the sample data, and small helpers that create records through the API.
- **`test_main.py`:** `/api/health`; `/api/meta`'s stages, statuses and activity types, in order; the shape and words of a validation error; the missing-record message; and a 404 for an unknown `/api` address.
- **`test_seed.py`:**
  - the counts, statuses and links above;
  - every customer is the main contact of a won deal, one organization has contacts but no deals, and two contacts have no organization;
  - written on each of the dates under Risks: every won and lost deal stays in its month, nothing is in the future, and every stage change comes before its deal's close date;
  - written only when the database file is new: an emptied database stays empty after a restart;
  - the reset command: "yes" resets; anything else, or no input, changes nothing; `--yes` resets without asking; and it works while another connection is open;
  - every sample contact saves unchanged through the API.
- **`test_restart.py`:** starts the real server on a free port with a new temporary database and finds the sample data. Adds an organization, stops the server and starts it again. The organization is still there, and the sample data hasn't been added a second time.
- **`test_organizations.py`:**
  - create, read, update and delete;
  - the name is required and at most 200 characters, and the website is saved as typed;
  - the list's contact count, open deal count and open pipeline value;
  - an organization with its contacts and deals;
  - deleting keeps its contacts and deals, with no organization;
  - the delete-impact counts.
- **`test_contacts.py`:**
  - create, read, update and delete;
  - the email is checked, the status defaults to lead and nothing else is accepted, and a missing organization is a field error;
  - the last activity includes their deals' entries;
  - the timeline includes their deals' entries, marked with the deal, newest first, with ties broken by id. It follows each deal's current main contact;
  - deleting removes their activities and leaves their deals with no main contact;
  - the delete-impact counts.
- **`test_deals.py`:**
  - The rules:
    - the usual probabilities, and which stages are open;
    - expected revenue in cents, and rounding half up: $12,345 at 10% is $1,235;
    - a total rounded once: three $1 deals at 50% come to $2, not $3;
    - late: an open deal with a close date before today. Not late on the day itself, without a close date, or when won or lost;
    - positions: above the first card, between two, below the last, in an empty column, and renumbering when two are too close.
  - The routes:
    - created with the usual probability, at the top of its column, with no timeline entry. Won with no close date gets today;
    - a probability edited without a stage change is kept;
    - a stage change through an update: the probability sent is saved, with 100 and 0 forced for Won and Lost; today is the close date when none is sent; there's one stage-change entry, with from and to; and the deal goes to the top of the new column;
    - moving from Won back to an open stage keeps the close date. Clearing a won deal's close date is refused;
    - the list's expected revenue and late flag;
    - the value's limits, and links to a missing organization or contact are refused;
    - deleting removes its activities, stage changes included;
    - the delete-impact count.
- **`test_activities.py`:**
  - follow-up states at the edges: yesterday is overdue, today and 7 days ahead are upcoming, 8 days ahead is later, and done is never shown;
  - log on a contact and on a deal, and exactly one of the two is required;
  - a missing contact or deal is refused;
  - the description is required and at most 5,000 characters;
  - a time in the future is refused;
  - marking done and not done;
  - editing can't move an activity to another record;
  - stage changes can't be created, edited or deleted through the API;
  - deleting;
  - a deal's timeline, newest first.
- **`test_pipeline.py`:**
  - the board: six columns in order, cards in board order, the column totals, the board's figures as the sum of the open columns, and every closed deal in Won or Lost;
  - the sample data's columns and board, as under "The sample data's known figures";
  - a move to another stage applies the rules once;
  - a move within a column changes only the position, and adds no entry;
  - dropping at the top, between two cards, at the bottom, and in an empty column;
  - renumbering keeps the order, and equal positions sort by id;
  - a 409 when a neighbour is in another column or is the deal itself, or the neighbours are the wrong way round;
  - the totals in the response.
- **`test_dashboard.py`:**
  - the furthest stage reached: with no history, a skipped stage, a move back, lost after Proposal, and created straight into Lost;
  - the six months across a year end;
  - the sample data's headline figures, months and funnel, as under "The sample data's known figures";
  - follow-ups: overdue oldest first, upcoming soonest first, and later and done ones left out;
  - the 10 latest entries;
  - after a deal moves to Won, this month's revenue and count go up, and so does the funnel's Won step;
  - a follow-up added for tomorrow is in the upcoming list, and once ticked, it isn't.

### Frontend unit tests (Vitest, beside the code)

- **`lib/format.test.ts`:** money and short money (`$0`, `$85K`, `$1.2M`); percentages, dates and times; "Today", "Tomorrow", "in 3 days", "1 day overdue" and "3 days overdue"; every "how long ago" case; plurals and initials; a date-only string isn't moved a day.
- **`pipeline/board.test.ts`:**
  - the same rounding cases as `test_deals.py`;
  - a move to another column changes the stage, the probability, the close date (to today for Won and Lost) and the late flag, and the column and board totals;
  - a move within a column changes only the order;
  - a move to an empty column;
  - the neighbours sent for a drop at the top, middle and bottom.
- **`components/DataTable.test.tsx`:**
  - clicking a heading goes from ascending to descending and back to the default, with the arrow;
  - stage and status sort in their own order, numbers and dates sort as such, and empty values come last in both directions;
  - searching ignores case, matches linked names and formatted values, and goes back to page 1;
  - 25 rows a page;
  - the wording of the two empty states.
- **`components/DeleteDialog.test.tsx`:** the sentence for each kind of record, singular and plural; "Nothing else is linked to it."; "This can't be undone."; and Cancel focused first.
- **`components/ServerBanner.test.tsx`:** the banner shows when the server can't be reached, and goes when it answers.
- **`deals/DealForm.test.tsx`:**
  - choosing a stage fills in its probability, and a probability typed after that is kept;
  - Won locks the probability at 100% and sets the close date to today;
  - the value field takes digits only, and shows "$" and separators;
  - a missing name shows "Enter a name.";
  - an error from the backend shows under its field.
- **`dashboard/FollowUps.test.tsx`:** overdue first, then upcoming; the words "Overdue", "Today" and "Tomorrow"; ticking one sends the change and removes it from the list.

### End-to-end tests (Playwright with Chrome, `e2e/`)

Every test starts from fresh sample data, and fails on any console error or warning and on any request that leaves the computer.

- **`startup.spec.ts` (criterion 1):** the app lands on the dashboard, with the sample figures. Each of the five sections shows sample data. The tab title is "Dashboard · Accountable".
- **`organizations.spec.ts` (criteria 2 and 3):**
  - add an organization, find it by searching, sort by each kind of column, and edit it. Each change is still there after a refresh;
  - delete one that has contacts and deals and check the dialog's sentence. Its contacts and deals are still there, with no organization;
  - open one and see its contacts and deals. "Add contact" on its page starts with it chosen.
- **`contacts.spec.ts` (criteria 2 and 3):**
  - the status tabs and their counts, and the chosen tab is kept after a refresh;
  - searching works within a tab, and "New contact" starts with the tab's status;
  - add, edit and delete;
  - deleting a contact removes their activities and leaves their deals with no main contact;
  - a contact's page shows their organization and deals.
- **`deals.spec.ts` (criteria 2 and 4):**
  - add a deal from the top bar, and see field errors;
  - choosing a stage fills in its probability, a probability typed after that is kept, and Won locks it;
  - late deals have the Late tag;
  - sorting by stage follows the stage order, and sorting by value is numeric;
  - edit and delete;
  - a deal's page shows its organization and main contact.
- **`pipeline.spec.ts` (criterion 4):**
  - drag a card to another column: its stage and probability change in the deals list;
  - drop a card at the top, between two cards, below the last card and in an empty column. Each stays where it was dropped after a refresh;
  - move a card higher and lower in its own column. It stays there after a refresh;
  - the column and board totals change before the save comes back (the test holds the move request back);
  - a move whose save fails goes back, with the message (the test makes the request fail and expects its console error);
  - dragging to Won sets the close date to today and adds "Moved from Negotiation to Won" to the deal's timeline;
  - "+" on Proposal adds a deal at the top of Proposal;
  - the three late cards are tinted and tagged;
  - a keyboard move: focus, space, arrows, space;
  - clicking a card opens the deal's page.
- **`timelines.spec.ts` (criterion 5):**
  - log a note on a contact, and a call with a follow-up on a deal. Both appear at the top of their timelines;
  - the contact's timeline shows the call on their deal, marked "On deal:";
  - a stage change appears on both the deal's and its main contact's timeline;
  - edit and delete an activity;
  - tick a follow-up in a timeline, and it shows as done.
- **`dashboard.spec.ts` (criterion 6, and the three charts of criterion 7):**
  - every headline figure, the funnel's steps and the charts' tooltips show the sample figures;
  - moving a deal to Won raises this month's revenue and count;
  - a follow-up added for tomorrow appears under upcoming, and ticking it removes it;
  - recent activity lists the stage change.
- **`errors.spec.ts`:**
  - an unknown address and a deleted record's address show the plain not-found page, with a link to the table. Each test expects its one 404 in the console;
  - when the API can't be reached, the banner appears, and it goes when the API is back.

### Checked by a person

- **Criterion 7, the look:** screenshots of every screen at 1440 × 900, with the dashboard and pipeline side by side with `b-dashboard.png` and `chosen-pipeline.png`. The course's "Check the look" step does this with Playwright.
- **Criterion 8, using it:** someone goes through every section and every action in the intent in Chrome, as a salesperson would, with the console open.
- **Criterion 1 on a fresh copy:** Phase 8, step 3.

### The success criteria and their tests

| Criterion | Checked by |
|---|---|
| 1. One command, sample data everywhere | `startup.spec.ts`, `test_restart.py`, `test_seed.py`, and the fresh copy in Phase 8 |
| 2. Add, find, sort, edit, delete, kept, reset | `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_restart.py`, `test_seed.py`, `DataTable.test.tsx`, `DeleteDialog.test.tsx`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| 3. Status filter, linked records | `contacts.spec.ts`, `organizations.spec.ts`, `deals.spec.ts` |
| 4. The pipeline | `test_deals.py`, `test_pipeline.py`, `board.test.ts`, `pipeline.spec.ts`, `deals.spec.ts` |
| 5. Timelines and follow-ups | `test_activities.py`, `test_contacts.py`, `FollowUps.test.tsx`, `timelines.spec.ts` |
| 6. The dashboard's figures | `test_dashboard.py`, `test_pipeline.py`, `dashboard.spec.ts` |
| 7. Sharp and on brand | screenshots compared with the mockups, and a person's eye |
| 8. Used end to end | a person, and the console guard in every end-to-end test |
