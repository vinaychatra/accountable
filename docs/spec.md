# Spec: Accountable

This file describes Accountable as it stands today: the problem it solves, how it behaves and how it looks. It's the authority on the product. When a change alters what the product does, this file is updated in the same change, so it always describes the whole product. The stack is in `docs/TECH_STACK.md` and the brand in the brand skill.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

It has five sections, in this order in the menu:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with, including leads and customers.
- **Deals**: the potential sales, with each one's stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage.

Every change is kept: it's still there after a browser refresh and after the app restarts.

## Users and scope

One salesperson uses Accountable every working day, on their own laptop or desktop, in a current browser (Chrome, Edge, Firefox or Safari). They aren't technical. There's no sign-in, and no other systems are involved.

Not in the product yet:

- Sign-in, user accounts, several people sharing the same data, or a record of who did what.
- Making Accountable available beyond the computer it runs on.
- Following the computer's own dark mode setting.
- A layout for phones.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.

## Business rules

### Records

There are four kinds of record: organizations, contacts, deals and activities. Only names are required. Every link between records is optional, so a contact can have no organization and a deal can have no organization or main contact. A lead is a contact with the lead status, so there's no separate list of leads.

### Stages

| Stage | Usual probability | Open | Color |
|---|---|---|---|
| New | 10% | yes | Sea Green |
| Qualified | 25% | yes | Marigold |
| Proposal | 50% | yes | Coral |
| Negotiation | 75% | yes | Cerulean |
| Won | 100% | no | Midnight (Sea Mist in dark mode) |
| Lost | 0% | no | Slate `#7E969D` |

The order above is the stage order everywhere: columns, funnel, pickers, and sorting by stage. The four open stages take the brand's colors in order. Raspberry is kept for late, overdue and delete, so it always means "look at this".

### When a deal changes stage

Any stage change works the same way, whether it comes from a drag, the deal form, or adding a deal in a column of another stage:

1. The probability becomes the new stage's usual probability. A probability edited by hand stays until the next stage change. Moving within a column isn't a stage change.
2. Moving to Won or Lost sets the close date to today. Moving from Won or Lost back to an open stage leaves the close date as it is.
3. The deal gets a `stage_change` entry, "Moved from Proposal to Negotiation", dated now. It shows in the deal's timeline, its main contact's timeline and the dashboard's recent activity.

Stage changes are stored as activities of their own type, `stage_change`, that only the app creates. They record the stage moved from and to, which also feeds the funnel. They can't be logged, edited or deleted by hand, and they go only when their deal is deleted.

### Figures

All figures are worked out by the backend, so every screen shows the same numbers.

- **Expected revenue of a deal:** value × probability ÷ 100. It's worked out exactly in cents, summed before rounding, and shown rounded half up to whole dollars.
- **Open pipeline:** the total value of open deals. **Its expected revenue:** the total expected revenue of open deals.
- **Column totals:** the count, total value and expected revenue of the deals in that column. The open columns add up to the board's figures.
- **Revenue won in a month:** the total value of Won deals with a close date in that month. **Deals won in a month:** their count. **Deals lost** works the same way.
- **Funnel:** how much value has ever reached each stage, not the open value sitting in each stage today. For each of New, Qualified, Proposal, Negotiation and Won, it's the count and total value of deals whose furthest stage reached is that stage or later. The furthest stage reached is the highest of the deal's current stage and every stage in its stage-change entries, with Lost not counting as a stage reached. So a won deal counts in every step, and a deal lost at Proposal counts in New, Qualified and Proposal. The funnel covers all deals, and its first step counts every deal, including one created straight into Lost with no history. Each step also shows the share of value carried on from the step before.
- **Late deals, overdue and upcoming follow-ups:** as defined under "Detailed behaviour".

The pipeline board also recalculates its totals in the browser as soon as a card moves, with the same formula, so the change is immediate. The backend's figures replace them once the move is saved.

### Deleting

Deleting asks first, and says what will happen to the linked records. It never removes another organization, contact or deal. All of a delete's changes happen in one transaction.

| Deleting | Happens to linked records |
|---|---|
| An organization | Its contacts and deals stay, with no organization. |
| A contact | Their activities are deleted. Deals they're the main contact on stay, with no main contact. |
| A deal | Its activities, stage changes included, are deleted. |
| An activity | Nothing else. Stage-change entries can't be deleted on their own. |

### Detailed behaviour

| Area | Behaviour |
|---|---|
| Stage changed from the deal form | Same as a drag: the probability resets, Won or Lost sets the close date, a timeline entry appears, and the deal goes to the top of its new column. |
| Where new deals go | The top of their stage's column. A deal added with a column's "+" starts at that stage, with its usual probability. |
| Probability of Won and Lost deals | Fixed at 100% and 0%, and can't be edited. |
| Close date of Won and Lost deals | Required. It's set to today on the move, and can be changed but not cleared. A won or lost deal created with no close date gets today. Revenue won month by month goes by this date. |
| Late deal | Open, with a close date before today. A deal with no close date is never late. A late deal stands out in the table and on its pipeline card. |
| Follow-up windows | Overdue: before today and not done. Upcoming: today to 7 days ahead and not done. Later follow-ups show only in timelines. |
| What "today" is | The computer's local date. Times are stored as local time, with no time zone. The browser and the backend run on the same computer, so they agree. |
| "When it happened" | Defaults to now and can't be in the future. Planning ahead is what the follow-up date is for. Logging an activity without changing it stamps the moment it's saved, to the second. Editing an activity keeps its seconds unless the time is changed. |
| Marking a follow-up done | A tick box on the dashboard and in the timeline. The activity form has a Done box as well. Un-ticking brings it back. |
| Moving an activity | An activity stays on the contact or deal it was logged on. Editing changes its other fields only. |
| Contact timeline | The activity logged on that contact, plus every timeline entry of the deals they're the main contact on, stage changes included, each marked with the deal's name. It follows the deal's current main contact. A deal's timeline shows only that deal's activity. |
| No "created" entries | Creating a record adds nothing to any timeline. Only stage changes are added automatically. |
| Main contact and organization | A deal's main contact needn't belong to its organization. The picker lists the chosen organization's contacts first. Choosing a contact when the organization is empty fills in the contact's organization. |
| Contact status | Never changes by itself. Winning a deal doesn't make its contact a customer. |
| Names | Needn't be unique. Pickers show an organization's industry and a contact's organization to tell apart records with the same name. |
| Money | Whole US dollars, from $0 to $1,000,000,000. |
| Won and Lost columns | Show every closed deal, scrolling inside the column. |
| Chart period | The current month and the five before it. |
| "Last activity" column on Contacts | The date of the latest timeline entry for that contact. It answers "what happened last with a customer" at a glance. |
| Status filter on refresh | The Contacts status filter is kept in the address, so a refresh keeps it. Search text and sort order reset. |
| Filling in sample data | Only when the database file is new. An emptied database is never refilled, since that would undo the user's deletions. |
| Resetting while the app runs | Works. The app needs no restart, and a browser refresh shows the sample data. |
| Date format | `Mar 12, 2026`, the US style, since the business works in US dollars. Date fields in forms use the browser's own date and time inputs, which show dates in the computer's format. |
| Opening the browser | `npm run dev` opens the dashboard in the default browser. |

## Data model

Four tables in one SQLite file, through SQLAlchemy Core with no raw SQL. Every table has an integer `id`, `created_at` and `updated_at`.

The backend does the unlinking and deleting above in its own code. SQLite only enforces foreign keys once a setting is switched on with raw SQL, so the backend doesn't rely on that. Before saving a link, the API checks that the linked record exists.

### organizations

| Field | Type | Rules |
|---|---|---|
| name | text | required, 1 to 200 characters |
| website | text | optional, saved as typed, linked with `https://` added if it has no scheme. Only `http` and `https` websites become links; any other scheme shows as text |
| industry | text | optional, free text, with the industries already in use offered as suggestions |
| notes | text | optional, several lines |

### contacts

| Field | Type | Rules |
|---|---|---|
| name | text | required, 1 to 200 characters |
| email | text | optional, must be a valid email address if given |
| phone | text | optional, free text |
| job_title | text | optional |
| organization_id | integer | optional |
| status | text | `lead`, `qualified` or `customer`, default `lead` |

### deals

| Field | Type | Rules |
|---|---|---|
| name | text | required, 1 to 200 characters |
| organization_id | integer | optional |
| contact_id | integer | optional, the main contact |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value | integer | whole dollars, 0 to 1,000,000,000, default 0 |
| probability | integer | 0 to 100, defaults to the stage's usual probability |
| close_date | date | optional while open, required when won or lost |
| position | real | order within its column, lower is higher up |

### activities

| Field | Type | Rules |
|---|---|---|
| type | text | `note`, `call`, `email`, or `stage_change` (created by the app only) |
| contact_id | integer | set when the activity is on a contact |
| deal_id | integer | set when the activity is on a deal |
| description | text | required, up to 5,000 characters. For stage changes, the "Moved from ... to ..." text |
| occurred_at | datetime | required, defaults to now, not in the future |
| follow_up_date | date | optional |
| follow_up_done | boolean | default false |
| from_stage, to_stage | text | stage changes only |

Exactly one of `contact_id` and `deal_id` is set.

### Order on the board

Moving a card sets its `position` halfway between the cards it was dropped between, or just above or below the only neighbour. Dropping into an empty column gives position 1. When two neighbours get too close to fit a position between them, that column is renumbered 1, 2, 3 and so on in its current order. Cards with the same position sort by `id`.

## API

JSON over HTTP from FastAPI, all under `/api`. In development, Vite passes `/api` through to the backend.

| Method and path | Does |
|---|---|
| `GET /api/health` | `{"ok": true}`. `npm run dev` waits on it, and the server banner checks it |
| `GET /api/meta` | stages (label, usual probability, open or closed), contact statuses and activity types, so the frontend has no copy of these rules |
| `GET /api/organizations` | every organization, with its contact count, open deal count and open pipeline value |
| `POST /api/organizations` | create |
| `GET /api/organizations/{id}` | one organization, with its contacts and deals |
| `PUT /api/organizations/{id}` | update |
| `DELETE /api/organizations/{id}` | delete, unlinking as above |
| `GET /api/organizations/{id}/delete-impact` | how many contacts and deals will be unlinked |
| `GET /api/contacts` | every contact, with their organization and last activity date |
| `POST /api/contacts`, `PUT/DELETE /api/contacts/{id}` | create, update, delete |
| `GET /api/contacts/{id}` | one contact, with their organization, their deals and their timeline |
| `GET /api/contacts/{id}/delete-impact` | how many activities will be deleted and how many deals unlinked |
| `GET /api/deals` | every deal, with organization, main contact, expected revenue and whether it's late |
| `POST /api/deals` | create. Goes to the top of its stage's column |
| `PUT/DELETE /api/deals/{id}` | update, delete. A stage change follows the stage rules. An update that sends no probability keeps the deal's current one. The form resets the probability when a stage is chosen, so one typed after that is saved as sent |
| `GET /api/deals/{id}` | one deal, with its organization, main contact and timeline |
| `GET /api/deals/{id}/delete-impact` | how many timeline entries will be deleted |
| `POST /api/deals/{id}/move` | `{stage, before_id, after_id}`: the column it was dropped in and the cards above and below it, either of which can be null. Always uses the stage's usual probability |
| `GET /api/pipeline` | the deals by stage in board order, with each column's totals and the board's |
| `POST /api/activities` | log a note, call or email on a contact or a deal |
| `PUT/DELETE /api/activities/{id}` | update, delete. Refused for stage changes |
| `PUT /api/activities/{id}/done` | `{done: true}` or `{done: false}` |
| `GET /api/dashboard` | every dashboard figure in one response: headline figures, the six months, the funnel, follow-ups (overdue and upcoming) and the 10 latest activities |

Timelines come newest first, by `occurred_at` and then by `id`.

Errors come back with a 4xx status and a message in plain words that the UI can show as it is. A validation error looks like `{"detail": "Check the highlighted fields.", "fields": {"email": "Enter a valid email address."}}`. A missing record looks like `{"detail": "This deal doesn't exist. It may have been deleted."}`.

Searching, sorting and paging happen in the browser. With one user's data, every list is small enough to load whole.

## Screens

### Across the app

- Every screen has its own address, such as `/deals/12`, so refresh, back and forward work as expected. The browser tab shows the page, as in "Deals · Accountable".
- **Navigation:** a top bar on every page, white in light mode and black in dark mode. The wordmark is on the left, then the five sections as text tabs in menu order, then "New deal" and the mode toggle on the right.
  - The current section is a Sea Green pill with Midnight text, in both modes.
  - In light mode the bar is set off from the page by a soft shadow, and in dark mode by its black against the page. There's no line under it.
  - When the Business OS adds sections, they become more tabs, grouped into menus once they no longer fit.
- **Wordmark:** there's no logo yet. "Accountable" in Instrument Sans semibold, with a small Sea Green mark beside it.
- **Page header:** the page title, and on the right that page's own main action, such as "New contact". The top bar's "New deal" serves the Deals and Pipeline pages, so the Deals header has no second "New deal" button. The Deals empty state still has one.
- **Content** sits in rounded panels on the page background: white panels on a light page, or black panels on a deep Midnight page. Panels have no outline.
- **Light and dark mode:** light mode is the default. The toggle is a quiet icon-only button at the far right of the top bar, after "New deal": a moon in light mode, a sun in dark mode. Its tooltip and accessible label say what it does, "Switch to dark mode" or "Switch to light mode".
  - Switching changes every part of the screen at once, with no reload: panels, tables, forms, dialogs, pickers, charts, short messages and the server banner.
  - The choice is saved in the browser, so it's kept after a refresh and after the app restarts. It isn't stored in the database.
  - A page opens straight in the saved mode, with no flash of light mode first.
  - The computer's own dark mode setting is ignored. If the browser can't save the choice, the app opens in light mode each time.
- **Screen sizes:** designed for 1280 to 1920 px wide, and at its best at 1440 × 900. Narrower than 1280 px, the content scrolls sideways instead of squashing.
- **After any change,** every screen showing that data updates without a refresh, the dashboard included.

### Dashboard (`/`, the landing page)

How sales are going at a glance, and visually stunning. Its content:

1. **Headline figures:** Open pipeline (value, and the number of open deals), Expected revenue (from open deals), Revenue won this month and Deals won this month. Figures are large, in JetBrains Mono.
2. **Line chart:** revenue won by month, for the last 6 months.
3. **Bar chart:** "Deals closed" by month, for the last 6 months. Won is in Midnight (Sea Mist in dark mode) on the baseline, with lost stacked on top in slate and a 2 px gap between them. The axis stops at the busiest month.
4. **Funnel:** drawn as a tapered funnel of the five steps, New to Won, each band in its stage color and narrowing to the next step's value. Beside each band are the stage name, value, deal count and the share carried on from the step before. This is the visual of the pipeline.
5. **Follow-ups:** overdue first, oldest first, each marked "Overdue" in Raspberry with how late it is ("3 days overdue"). Then upcoming ones, soonest first, with "Today", "Tomorrow" or the date. Each shows a tick box to mark it done, the description, and the contact or deal as a link. A ticked follow-up leaves the list.
6. **Recent activity:** the 10 latest timeline entries of any kind, stage changes included, with type icon, description, the contact or deal as a link, and how long ago.

The layout:

- **A hero panel across the top.**
  - On the left: today's date, the current month in Instrument Serif ("November so far"), and Revenue won this month as one large figure (60 px JetBrains Mono, with "USD won" beside it). Under it, a sentence compares it with last month, followed by three smaller figures: Open pipeline, Expected revenue and Deals won this month.
  - On the right: the revenue line chart, with a faint area under the line and the latest value labelled at its end.
- **A row of three panels:** the funnel, deals closed and follow-ups. The funnel and the chart fill the row's height.
- **Recent activity across the full width,** in two columns. Stage changes read "Moved from" followed by the two stage pills.

The hero panel, with its figures and the revenue chart, is visible without scrolling at 1440 × 900.

### Pipeline (`/pipeline`)

- **Board summary:** Open pipeline, Expected revenue and the number of open deals, for open deals only.
- **Six columns, New to Lost.** The four open stages are wider than Won and Lost, in a ratio of 1.3 to 1.
- **Column headers:** each column starts with a header bar in its stage's tint. The bar holds the stage dot, the name in the stage's text shade, the deal count, and a "+" labelled "Add deal in Proposal" (or the column's stage). Under the bar are the total value and, below it, "Expected" with the expected revenue.
- **Cards in open stages** show, from top to bottom:
  - the value (17 px JetBrains Mono), with the main contact's initials beside it;
  - the deal name and organization;
  - a probability meter, a thin bar in the stage color with the percentage beside it;
  - the close date.

  A late card is tinted Raspberry (`#FFF6F8` in light mode, `#18070B` in dark mode), with a "Late" tag and its close date in Raspberry text. A card has no colored stripe down one edge (the brand says no).
- **Won and Lost** are each one panel of compact rows. A row shows the deal name, organization, "Won Nov 17" or "Lost Sep 30", and the value. Rows drag in and out like cards, and the panel takes a drop anywhere in it.
- **Dragging:** a card can be dropped anywhere in any column: between two cards, at the top, below the last card, or in an empty column. Dragging to another column changes the deal's stage, and within a column changes its place. A shadow placeholder shows where it will land, and it stays exactly there.
  - The totals change the moment the card lands. If saving fails, the card goes back to where it was, with a short message saying so.
  - When cards are dropped faster than they save, only the last move to finish replaces the board. A failed move with others still saving reloads the board once they've all finished.
  - Keyboard dragging works too (focus a card, space to lift, arrows to move, space to drop).
- **Clicking a card** (without dragging) opens the deal's page.
- **"+" on a column** opens the new deal form with that stage already chosen.
- **Height:** the board fills the window's height, and a column taller than the window scrolls inside itself. A column scrolls when a dragged card nears its top or bottom edge.

### Tables: Organizations, Contacts and Deals

The three tables share one design:

- **Search box:** filters as you type. It's not case-sensitive and matches any text shown in the table, linked names included.
- **Sorting:** click a heading to sort, again to reverse, a third time to go back to the default order. An arrow shows the current sort. Numbers sort as numbers, dates by date, and stage and status in their own order, not A to Z. Empty values always go last.
- **New record:** a "New organization" or "New contact" button in the page header, and the top bar's "New deal".
- **Row actions:** each row ends with visible Edit and Delete buttons, labelled for screen readers (as in "Edit Acme Freight"). Clicking anywhere else on the row opens the record's page.
- **Paging:** 25 rows a page, with paging controls when there are more. Searching goes back to page 1.
- **Empty states:** "No deals yet" with a button to add one. For a search with no results: "No deals match 'acme'".
- **Number columns** are right-aligned in JetBrains Mono.

The default order is by name. Columns:

- **Organizations:** Name, Industry, Website (a link that opens in a new tab), Contacts, Open deals, Open pipeline.
- **Contacts:** Name, Organization, Job title, Email, Phone, Status (a pill), Last activity. Above the table are status tabs, All, Leads, Qualified and Customers, each with its count. The search works within the chosen tab. "New contact" starts with the chosen tab's status, or Lead under All.
- **Deals:** Name, Organization, Main contact, Stage (a pill), Value, Probability, Expected revenue, Close date. A late deal has a Raspberry "Late" tag beside its close date, and the date is in Raspberry text.

### Record pages

Each record page starts with a header panel: the record's details and Edit and Delete buttons. A linked record is shown as a link, or "None" in muted text if there isn't one.

- **Organization (`/organizations/{id}`):** name, industry, website and notes. Below them are two panels:
  - Contacts: name, job title, status.
  - Deals: name, stage, value, close date, with the Late tag where it applies.

  Each panel has an "Add contact" or "Add deal" button that opens the form with this organization already chosen.
- **Contact (`/contacts/{id}`):** name, status pill, job title, organization, email (opens the mail app) and phone. A panel lists the deals they're the main contact on. Then their timeline.
- **Deal (`/deals/{id}`):** name, stage pill, value, probability, expected revenue, close date (labelled "Expected close" while open and "Closed" once won or lost, with the Late tag where it applies), organization and main contact. Then its timeline.

### Timeline

On contact and deal pages:

- **"Log activity" at the top:** Note, Call or Email as three toggle buttons (Note first), the description, when it happened (now, unless changed) and an optional follow-up date. Logging adds the entry at once and clears the box.
- **Entries, newest first:**
  - Each has its type icon in its type's color, the description, and the date and time.
  - If it has a follow-up, the follow-up date shows with its state, Upcoming, Overdue (Raspberry) or Done, and a tick box.
  - Notes, calls and emails have Edit and Delete. Editing opens the activity form, which also has the Done box.
- **Stage-change entries** show an arrow icon, "Moved from" with the two stage pills, and the date. They have no Edit or Delete.
- **On a contact's timeline,** entries from their deals say "On deal: Website rebuild", with a link to the deal.
- **Empty state:** "Nothing logged yet."

### Forms

Adding and editing open a panel that slides in from the right, 480 px wide, over a dimmed page. That keeps the user's place in the table, board or record.

- **Labels** sit above fields. Only required fields are marked, with "Required".
- **Errors** show under the field when you leave it or press Save. Errors from the backend show under the field they belong to. Forms check their fields before saving.
- **Filling in:** a form fills in its fields when it opens, and what's typed isn't reset when the page behind it redraws.
- **Pickers:** the organization and contact pickers are searchable and offer "No organization" and "No main contact".
- **Deal form:**
  - Choosing a stage fills in its usual probability. A probability typed in the form after that is kept.
  - The probability is locked at 100% for Won and 0% for Lost.
  - Choosing Won or Lost sets the close date to today, as a drag does. It can be changed before saving.
  - Value accepts digits only, with a "$" in front and thousands separators.
- **Save and Cancel** sit at the bottom. Save stays disabled while saving.
  - After saving, a short message confirms it ("Deal saved").
  - Escape or Cancel closes the panel. If anything was changed, it asks "Discard your changes?" first.

### Delete confirmation

A small dialog in the middle of the screen, for every delete, activities included. The title names the record ("Delete Acme Freight?"). The text says what will happen, using the counts from `delete-impact`:

- Organization: "Its 3 contacts and 2 deals will stay, with no organization."
- Contact: "Their 4 activities will be deleted. The 2 deals they're the main contact on will stay, with no main contact."
- Deal: "Its 6 timeline entries will be deleted."
- Activity: "This call will be deleted."
- With nothing linked: "Nothing else is linked to it."

Every delete dialog ends "This can't be undone." Counts use the right singular or plural ("1 contact", "2 contacts").

The buttons are Cancel (focused first) and Delete (destructive). Deleting from a record's own page goes back to that record's table.

### When things go wrong

- **Backend not responding:** a banner at the top: "Accountable's server isn't responding. Check the window where you ran npm run dev." It goes away by itself when the server is back.
- **Unknown address or deleted record:** a plain page, "This deal doesn't exist. It may have been deleted.", with a link to the deals table.
- **A save or delete fails:** a message says so ("Couldn't save the deal. Try again."), and nothing on screen pretends it worked.
- **Loading:** while data loads, panels show their outline shapes in a faint shade of the panel (the skeleton color), not spinners.
- **The browser console stays free of errors and warnings** in normal use.

## Look and feel

The brand skill comes first, ahead of any general design guidance. These are its rules made specific. Accountable is designed for a laptop or desktop screen, with a light mode (the default) and a dark mode. Both have the same layout, fonts, sizes and spacing. Only the colors change.

### Fonts

The three brand fonts are bundled with the app through the `@fontsource` npm packages, so nothing loads from Google Fonts.

| Font | Used for |
|---|---|
| Instrument Sans | everything by default. Page titles 28 px semibold, panel titles 16 px semibold, body and tables 14 px, small labels 12 px (the smallest size) |
| Instrument Serif | one accent per page at most, such as the dashboard's greeting line |
| JetBrains Mono | money, percentages, counts, dates in tables, and the large headline figures (32 px) |

### Colors

Some brand pairings are below the usual 4.5:1 contrast for normal text: Cerulean and Raspberry with white text measure 3.96 and 3.62, and Sea Green, Marigold and Coral as text on white measure 1.9, 1.6 and 2.4. So the bright brand colors are for fills, chart marks, dots and large figures. Small text, links and pills use the text shades below, darkened for light mode and lightened for dark mode, as the brand skill says.

The brand fills, and the text on them, are the same in both modes, apart from Won, which moves from Midnight to Sea Mist in dark mode, since Midnight barely shows on black.

#### Light mode

| Name | Fill | Text on the fill | Text shade (small text on white or the page) |
|---|---|---|---|
| Sea Green, primary | `#06D6A0` | Midnight | `#047857` |
| Marigold, secondary | `#FFC145` | Midnight | `#8A5A00` |
| Coral, tertiary | `#F78C6B` | Midnight | `#A44A2B` |
| Cerulean, information | `#118AB2` | white, large text only | `#0B6E8E` |
| Raspberry, highlight or alert | `#EF476F` | white, large text only | `#B42A4D` |
| Midnight, ink | `#073B4C` | white | |
| Muted ink, secondary text | | | `#4F6D77` |
| Slate, Lost | `#7E969D` | white, large text only | `#4F6D77` |
| Sea Mist, lines and empty bars | `#CDD8DB` | Midnight | |

Every text shade measures at least 4.9:1 on both white and the page background.

- **Pills** (stage, status, Late) use a 15% tint of the fill with the text shade, such as Sea Green `#DAF9F1` with `#047857` text. All of them measure at least 4.5:1.

#### Dark mode

The page is `#04232E`, panels and cards are black, and the ink is Sea Mist `#CDD8DB`, all from the brand skill. Because panels are darker than the page and shadows don't show on dark, anything that floats over the page (dialogs, the side panel, menus, pickers, chart tooltips, short messages and a card being dragged) uses a raised surface, `#0A3240`, so it stands apart.

| Name | Fill | Text on the fill | Text shade (small text on black, the page or the raised surface) |
|---|---|---|---|
| Sea Green | `#06D6A0` | Midnight | `#5EEBC4` |
| Marigold | `#FFC145` | Midnight | `#FFD27A` |
| Coral | `#F78C6B` | Midnight | `#FFAD94` |
| Cerulean | `#118AB2` | white, large text only | `#6CCBEB` |
| Raspberry | `#EF476F` | white, large text only | `#FF8FA9` |
| Sea Mist, ink and Won | `#CDD8DB` | Midnight | `#CDD8DB` |
| Muted ink, secondary text | | | `#93AAB1` |
| Slate, Lost | `#7E969D` | white, large text only | `#93AAB1` |
| Lines and empty bars | `#1F4552` | | |

Every text shade measures at least 5.5:1 on black, the page and the raised surface. Sea Mist ink measures 14.4:1 on black, 11.2:1 on the page and 9.4:1 on the raised surface.

- **Pills** use an 18% tint of the fill over black with the dark text shade, such as Sea Green `#01271D` with `#5EEBC4` text. All of them measure at least 6:1.
- **Faint surfaces:** grid lines `#143440`, row dividers `#102B35`, a hovered row `#061A21`, input outlines `#2E5866`, and the loading skeleton `#12303A`.

#### Both modes

- **Status colors** use the brand's three: Lead Coral, Qualified Marigold, Customer Sea Green.
- **Activity type colors:** Note Marigold, Call Sea Green, Email Coral. Stage changes are Cerulean, the information color.
- **Links** are in the Cerulean text shade of the current mode. **The focus ring** is 2 px Cerulean, on every control the keyboard can reach. It measures at least 3.4:1 against every surface in both modes.

### Surfaces and parts

- **Page and panels:** in light mode the page is `#F0F4F5`, and panels and cards are white with no outline and a soft Midnight-tinted shadow. In dark mode the page is `#04232E`, panels and cards are black with no outline, and floating parts use the raised surface.
- **Corners:** panels 18 px (the dashboard's hero panel 22 px), cards and stage header bars 12 px, buttons and inputs 8 px, pills and navigation tabs fully rounded.
- **Lines the brand doesn't allow:** no colored edge down one side of a panel or card, and no line across the top of the page.
- **Spacing:** an 8 px grid, with 32 px around the page content.
- **Buttons:**
  - Primary: Sea Green with Midnight text, in both modes.
  - Secondary: the panel color with an outline and text in the ink: white with Midnight in light mode, black with Sea Mist in dark mode.
  - Destructive: a deeper Raspberry, `#B42A4D`, with white text (6.2:1), in both modes.
  - Quiet actions, such as row Edit and the mode toggle: icon-only, with a tooltip and an accessible label.
- **Inputs:** the panel color, with a 1 px outline (Sea Mist in light mode, `#2E5866` in dark mode) that turns Cerulean on focus. An input that has an error has a Raspberry outline and the message under it. Tick boxes follow the same colors.
- **Tables:** no vertical lines and light row dividers. A row is lightly tinted when the pointer is over it.
- **Charts:**
  - No chart border, faint grid lines, and axis labels in muted ink, in the current mode's colors. Labels drawn inside a chart, such as the funnel's and the revenue line's latest value, use the current mode's ink and muted ink.
  - Charts never rely on color alone: every series has a label or legend, and values show in tooltips.
  - Tooltips are white panels in light mode and raised-surface panels in dark mode, with money in full.
  - Axes show short money ("$85K", "$1.2M").
  - Single-series charts use Sea Green. Charts by stage use the stage colors.
- **Gradients:** at most a faint fill under the revenue line.
- **Motion:** short and quiet, such as the side panel sliding in and a card settling after a drop. There's no decorative animation. Switching mode is instant, with no fade.
- **Colors live in one place,** as CSS variables with a light set and a dark set. Every part of the app, charts and the stage, status and activity colors included, takes its colors from these variables, so nothing sets a color of its own or overrides one for dark mode.

### Visual reference

The mockups in `docs/mockups/` are the visual reference:

- **Dashboard:** mockup B, `b-dashboard.html` and its screenshot, for its hero figure beside the revenue line and its funnel drawn as a funnel.
- **Pipeline:** mockup C's board under B's top bar, shown together in `chosen-pipeline.html` and its screenshot. It brings the tinted header bar for each stage with the totals underneath, wider open columns, cards led by their value with a probability meter, tinted late cards, and Won and Lost as compact lists.
- **Navigation:** B's top bar on every page.

Mockup A, C's dashboard and C's icon rail aren't used. The mockups are in light mode. Dark mode uses the same layouts with the dark colors above. Where this spec and a mockup differ, the spec wins. Details the spec doesn't cover, such as spacing, come from the mockups.

## Words

- **Tone:** plain business English, short labels, sentence case, no jargon and no exclamation marks. The words are the same everywhere: "deal" (never "opportunity"), "organization" (never "company" or "account"), "follow-up", "main contact".
- **Buttons:** "New deal", "Log activity", "Save", "Cancel", "Delete", "Edit", "Mark done".
- **Money:** always with its currency.
  - `$12,500` in tables, cards and figures, whole dollars only.
  - Headline figures add "USD" in small muted text beside the amount.
  - Chart axes show short money.
- **Percentages:** `75%`.
- **Dates and times:** `Mar 12, 2026` for dates and `Mar 12, 2026, 2:30 PM` for activity times.
  - Where nearness matters: "Today", "Tomorrow", "in 3 days", "3 days overdue".
  - How long ago: "Just now" under a minute, then "5 minutes ago", "2 hours ago" on the same day, "Yesterday", then "Mar 3", with the year added for earlier years.
- **Empty, error and confirmation messages** say plainly what happened and what to do next, as in the examples above.

## Sample data

Accountable comes with a small set of realistic sample data, so every screen looks alive the first time it starts. The backend writes it when the database file is new, and `npm run seed` writes it again. Every date is relative to the day it's written, so the data looks current. As the days go by, "upcoming" follow-ups turn overdue and late deals get later. Running the seed again freshens them.

The names are fictional. Websites and emails use made-up `.example` addresses, such as `jo@harbourfreight.example`, so no real business or inbox is named.

- **6 organizations,** one each in software, manufacturing, healthcare, retail, logistics and financial services, with websites and a line or two of notes. One of them has contacts but no deals yet.
- **15 contacts:** 6 leads, 4 qualified and 5 customers. Two of the leads have no organization. Every customer is the main contact of at least one won deal.
- **20 deals,** from $8,000 to $120,000, enough for the monthly charts to look alive:
  - 9 open: 2 New, 2 Qualified, 3 Proposal and 2 Negotiation. 3 of them are late, by one to three weeks. The other 6 close over the next 3 months.
  - 8 won, at least one in each of the last 6 months, this month included, with different amounts so the revenue line rises and falls.
  - 3 lost: one each at Qualified, Proposal and Negotiation.
- **Stage history:** every deal has stage-change entries for the path it took, spread over the weeks before its current stage. Most go through each stage in turn, and a couple skip one. This history is the funnel's data.
- **30 activities** besides the stage changes: 10 notes, 10 calls and 10 emails over the last 90 days, on contacts and on deals. Their follow-ups:
  - 3 overdue.
  - 4 upcoming, one of them due today.
  - 2 due later than 7 days.
  - 3 done.

The details tell one consistent story. Customers have won deals, late deals have overdue follow-ups, and the notes mention the right people and amounts.

## Running and data

- **One-time setup:** Node.js and uv, listed in `docs/STATUS.md`. After that, someone non-technical can start Accountable with one command, on Mac, Linux or Windows.
- **Commands** are as in `docs/TECH_STACK.md`:
  - `npm run dev` starts the backend on port 8000 and the frontend on port 5173, and opens the dashboard. On a fresh copy it installs what's missing on its first run, which needs the internet. If uv or Node is missing or too old, or a port is in use, it says so in plain words.
  - `npm test` runs every test.
  - `npm run seed` asks "Reset all data to the sample data? Type yes to continue." and resets only on "yes".
- **The data file** is `data/accountable.db`. The backend makes the folder and the file if they're missing. It's ignored by git, since it holds the user's own data.
- **Tests:**
  - They use their own database file and their own ports, so they never touch the user's data, and they can run while `npm run dev` is running.
  - The backend reads "today" from one function, and tests can set it, so date-based figures can be checked against fixed data.
- **No internet** is needed once installed. There are no fonts, scripts, images or icons from the web, and no analytics.
- **Windows:** every command works there as on Mac and Linux. That means no shell-only syntax in npm scripts, and file paths built in code.

## Libraries

Popular, well-supported libraries, so nothing that has a good library is hand-rolled.

- **Frontend:**
  - React Router for addresses.
  - TanStack Query for loading data, keeping screens up to date, and the instant pipeline update.
  - TanStack Table for the tables.
  - dnd-kit, with its sortable add-on, for the pipeline.
  - Recharts for the charts.
  - React Hook Form with Zod for forms.
  - Radix UI parts through shadcn/ui for the dialog, side panel, menus and pickers.
  - Tailwind CSS with the brand colors as variables.
  - Sonner for short messages.
  - Lucide for icons.
  - date-fns for dates.
  - `@fontsource` for the fonts.
- **Backend:** FastAPI, Pydantic for validation, SQLAlchemy Core and Uvicorn.

## Ready for later

These choices keep later changes simple:

- **The database** is reached through one backend module, with no SQLite-only features, so moving to Supabase's Postgres changes that module and little else.
- **`created_at` and `updated_at`** on every record are the start of the record of who did what.
- **The API** keeps no state between requests, so adding sign-in means checking a user on each request.
- **Colors** are CSS variables in a light and a dark set, so a new color or a new mode changes one file, and the navigation has room for more sections.

## How it's checked

- **Backend tests** (pytest, `backend/tests/`) cover every endpoint, the delete rules, the stage rules and positions, timeline order and the contact timeline, and every dashboard figure against fixed data and a fixed "today".
- **Frontend tests** (Vitest, beside the code) cover the board's logic, formatting, forms and shared parts.
- **End-to-end tests** (Playwright, in Chrome, `e2e/`) cover each section and action: starting from a new database, each table, the status filter and linked records, drags between and within columns with a refresh after each, logging and ticking follow-ups, a dashboard that reflects a deal marked won and a new follow-up, and the mode toggle switching to dark and staying dark after a reload. They fail on any console error or warning, and on any request that leaves the computer.
- **A person** uses it end to end in a real browser, the way a salesperson would, with the console open, and checks each screen by eye against the mockups, in light mode and in dark mode. Passing tests is necessary, but it isn't enough.
