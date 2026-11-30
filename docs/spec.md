# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. The intent says what we're building and why. This file says how the MVP behaves and looks, in enough detail to plan and build from. The stack is in `docs/TECH_STACK.md` and the brand in the brand skill.

How to read it:

- Where the intent is explicit, this spec follows it.
- Where the intent was silent or unclear, the concerns below and the "Decisions to check" table record what was decided.
- The dashboard follows mockup B and the pipeline follows mockup C, both under B's top bar. "Chosen mockup" at the end says which files and why.

## Concerns, resolved

All seven proposals were accepted on 2026-11-29. The rest of this spec follows them.

1. **What the sales funnel measures.** "How much value reaches each stage" means the value that has ever reached each stage, not the open value sitting in each stage today. A deal counts in every stage up to the furthest one it has reached, so a won deal counts in New, Qualified, Proposal, Negotiation and Won, and a deal lost at Proposal counts in New, Qualified and Proposal. The history comes from the stage-change entries (concern 6), and the funnel covers all deals.
2. **Sample data.** With 12 deals, the monthly charts were too thin to look alive. Deals go up to about 20, with 8 won across all of the last 6 months. Organizations, contacts and activities stay at the small numbers agreed in the intent, which now says the same.
3. **"One command" and first-time setup.** Node.js and uv are a one-time setup, listed in `docs/STATUS.md`. `npm run dev` then works on a fresh copy: it installs what's missing on its first run, which needs the internet, and needs no internet after that. If uv or Node is missing or too old, it says so in plain words. Success criterion 1 in the intent now says "after the one-time setup".
4. **Readable brand colors.** Some brand pairings are below the usual 4.5:1 contrast for normal text:
   - Cerulean and Raspberry with white text measure 3.96 and 3.62.
   - Sea Green, Marigold and Coral as text on white measure 1.9, 1.6 and 2.4.

   So the bright brand colors are for fills, chart marks, dots and large figures. Small text, links and pills use the darker text shades in "Colors". Destructive buttons use a deeper Raspberry, `#B42A4D`, with white text (6.2:1). Charts never rely on color alone: every series has a label or legend, and values show in tooltips.
5. **Six stages, five brand colors.** The four open stages take the brand order: New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean. Won is Midnight, and Lost is slate grey, `#7E969D`. Raspberry is kept for late, overdue and delete, so it always means "look at this".
6. **Stage changes as activities.** They're stored as activities of a fourth type, `stage_change`, that only the app creates. They record the stage moved from and to, which also feeds the funnel. They can't be logged, edited or deleted by hand, and they go only when their deal is deleted.
7. **Fonts offline.** The three brand fonts are bundled with the app through the `@fontsource` npm packages, so nothing loads from Google Fonts.

## Decisions to check

Where the intent is silent, this spec decides as follows.

| Area | Decision |
|---|---|
| Stage changed from the deal form | Same as a drag: the probability resets, Won or Lost sets the close date, a timeline entry appears, and the deal goes to the top of its new column. |
| Where new deals go | The top of their stage's column. |
| Probability of Won and Lost deals | Fixed at 100% and 0%, and can't be edited. |
| Close date of Won and Lost deals | Required. It's set to today on the move, and can be changed but not cleared. |
| Late deal | Open, with a close date before today. A deal with no close date is never late. |
| Follow-up windows | Overdue: before today and not done. Upcoming: today to 7 days ahead and not done. Later follow-ups show only in timelines. |
| What "today" is | The computer's local date. Times are stored as local time, with no time zone. The browser and the backend run on the same computer, so they agree. |
| "When it happened" | Defaults to now and can't be in the future. Planning ahead is what the follow-up date is for. |
| Marking a follow-up done | A tick box on the dashboard and in the timeline. The activity form has a Done box as well. Un-ticking brings it back. |
| Moving an activity | An activity stays on the contact or deal it was logged on. Editing changes its other fields only. |
| Contact timeline | Includes every timeline entry of the deals they're the main contact on, stage changes included, each marked with the deal's name. It follows the deal's current main contact. |
| No "created" entries | Creating a record adds nothing to any timeline. Only stage changes are added automatically, as the intent says. |
| Main contact and organization | A deal's main contact needn't belong to its organization. The picker lists the chosen organization's contacts first. Choosing a contact when the organization is empty fills in the contact's organization. |
| Contact status | Never changes by itself. Winning a deal doesn't make its contact a customer. |
| Names | Needn't be unique. Pickers show an organization's industry and a contact's organization to tell apart records with the same name. |
| Money | Whole US dollars, from $0 to $1,000,000,000. |
| Won and Lost columns | Show every closed deal, scrolling inside the column. |
| Chart period | The current month and the five before it. |
| "Last activity" column on Contacts | The date of the latest timeline entry for that contact. The problem says nobody can see "what happened last with a customer", and this answers it at a glance. |
| Status filter on refresh | The Contacts status filter is kept in the address, so a refresh keeps it. Search text and sort order reset. |
| Filling in sample data | Only when the database file is new. An emptied database is never refilled, since that would undo the user's deletions. |
| Resetting while the app runs | Works. The app needs no restart, and a browser refresh shows the sample data. |
| Deleting an activity | Asks first, like every other delete. |
| Date format | `Mar 12, 2026`, the US style, since the business works in US dollars. |
| Opening the browser | `npm run dev` opens the dashboard in the default browser. |
| Order of sections in the menu | As in the intent: Dashboard, Organizations, Contacts, Deals, Pipeline. |

## Users and scope

One salesperson uses Accountable every working day, on their own laptop or desktop, in a current browser (Chrome, Edge, Firefox or Safari). They aren't technical. There's no sign-in.

In scope: the intent's five sections, its four kinds of record and its sample data. Out of scope: everything on the intent's "Not in the MVP" list.

## Business rules

### Stages

| Stage | Usual probability | Open | Color |
|---|---|---|---|
| New | 10% | yes | Sea Green |
| Qualified | 25% | yes | Marigold |
| Proposal | 50% | yes | Coral |
| Negotiation | 75% | yes | Cerulean |
| Won | 100% | no | Midnight |
| Lost | 0% | no | Slate `#7E969D` |

The order above is the stage order everywhere: columns, funnel, pickers, and sorting by stage.

### When a deal changes stage

Any stage change works the same way, whether it comes from a drag, the deal form, or adding a deal in a column of another stage:

1. The probability becomes the new stage's usual probability. A probability edited by hand stays until the next stage change. Moving within a column isn't a stage change.
2. Moving to Won or Lost sets the close date to today. Moving from Won or Lost back to an open stage leaves the close date as it is.
3. The deal gets a `stage_change` entry, "Moved from Proposal to Negotiation", dated now. It shows in the deal's timeline, its main contact's timeline and the dashboard's recent activity.

### Figures

All figures are worked out by the backend, so every screen shows the same numbers.

- **Expected revenue of a deal:** value × probability ÷ 100. It's worked out exactly in cents, summed before rounding, and shown rounded to whole dollars.
- **Open pipeline:** the total value of open deals. **Its expected revenue:** the total expected revenue of open deals.
- **Column totals:** the count, total value and expected revenue of the deals in that column. The open columns add up to the board's figures.
- **Revenue won in a month:** the total value of Won deals with a close date in that month. **Deals won in a month:** their count. **Deals lost** works the same way.
- **Funnel:** for each of New, Qualified, Proposal, Negotiation and Won, the count and total value of deals whose furthest stage reached is that stage or later (concern 1). The furthest stage reached is the highest of the deal's current stage and every stage in its stage-change entries, with Lost not counting as a stage reached. Each step also shows the share of value carried on from the step before.
- **Late deals, overdue and upcoming follow-ups:** as defined under "Decisions to check".

The pipeline board also recalculates its totals in the browser as soon as a card moves, with the same formula, so the change is immediate. The backend's figures replace them once the move is saved.

### Deleting

Deleting never removes another organization, contact or deal. All of a delete's changes happen in one transaction.

| Deleting | Happens to linked records |
|---|---|
| An organization | Its contacts and deals stay, with no organization. |
| A contact | Their activities are deleted. Deals they're the main contact on stay, with no main contact. |
| A deal | Its activities, stage changes included, are deleted. |
| An activity | Nothing else. Stage-change entries can't be deleted on their own. |

## Data model

Four tables in one SQLite file, through SQLAlchemy Core with no raw SQL. Every table has an integer `id`, `created_at` and `updated_at`.

The backend does the unlinking and deleting above in its own code. SQLite only enforces foreign keys once a setting is switched on with raw SQL, so the backend doesn't rely on that. Before saving a link, the API checks that the linked record exists.

### organizations

| Field | Type | Rules |
|---|---|---|
| name | text | required, 1 to 200 characters |
| website | text | optional, saved as typed, linked with `https://` added if it has no scheme |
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
| `PUT/DELETE /api/deals/{id}` | update (a stage change follows the stage rules), delete |
| `GET /api/deals/{id}` | one deal, with its organization, main contact and timeline |
| `GET /api/deals/{id}/delete-impact` | how many timeline entries will be deleted |
| `POST /api/deals/{id}/move` | `{stage, before_id, after_id}`: the column it was dropped in and the cards above and below it, either of which can be null |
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
- **Navigation:** a white top bar on every page, as in mockup B. The wordmark is on the left, then the five sections as text tabs in the intent's order, then "New deal" on the right.
  - The current section is a Sea Green pill with Midnight text.
  - The bar is set off from the page by a soft shadow, with no line under it.
  - When the Business OS adds sections, they become more tabs, grouped into menus once they no longer fit.
- **Wordmark:** there's no logo yet. "Accountable" in Instrument Sans semibold, with a small Sea Green mark beside it, is enough.
- **Page header:** the page title, and on the right that page's own main action, such as "New contact". The top bar's "New deal" serves the Deals and Pipeline pages.
- **Content** sits in white rounded panels on the light page background. Panels have no outline.
- **Screen sizes:** designed for 1280 to 1920 px wide, and at its best at 1440 × 900. Narrower than 1280 px, the content scrolls sideways instead of squashing.
- **After any change,** every screen showing that data updates without a refresh, the dashboard included.

### Dashboard (`/`, the landing page)

How sales are going at a glance. Required content:

1. **Headline figures:** Open pipeline (value, and the number of open deals), Expected revenue (from open deals), Revenue won this month and Deals won this month. Figures are large, in JetBrains Mono.
2. **Line chart:** revenue won by month, for the last 6 months.
3. **Bar chart:** "Deals closed" by month, for the last 6 months. Won is in Midnight on the baseline, with lost stacked on top in slate and a 2 px gap between them.
4. **Funnel:** drawn as a tapered funnel of the five steps, New to Won, each band in its stage color and narrowing to the next step's value. Beside each band are the stage name, value, deal count and the share carried on from the step before. This is the visual of the pipeline.
5. **Follow-ups:** overdue first, oldest first, each marked "Overdue" in Raspberry with how late it is ("3 days overdue"). Then upcoming ones, soonest first, with "Today", "Tomorrow" or the date. Each shows a tick box to mark it done, the description, and the contact or deal as a link. A ticked follow-up leaves the list.
6. **Recent activity:** the 10 latest timeline entries of any kind, stage changes included, with type icon, description, the contact or deal as a link, and how long ago ("2 hours ago", "Mar 3").

The layout follows mockup B:

- **A hero panel across the top.**
  - On the left: today's date, the current month in Instrument Serif ("November so far"), and Revenue won this month as one large figure (60 px JetBrains Mono, with "USD won" beside it). Under it, a sentence compares it with last month, followed by three smaller figures: Open pipeline, Expected revenue and Deals won this month.
  - On the right: the revenue line chart, with a faint area under the line and the latest value labelled at its end.
- **A row of three panels:** the funnel, deals closed and follow-ups. The funnel and the chart fill the row's height.
- **Recent activity across the full width,** in two columns. Stage changes read "Moved from" followed by the two stage pills.

The hero panel, with its figures and the revenue chart, is visible without scrolling at 1440 × 900.

### Pipeline (`/pipeline`)

- **Board summary:** Open pipeline, Expected revenue and the number of open deals, for open deals only.
- **Six columns, New to Lost,** laid out as in mockup C. The four open stages are wider than Won and Lost, in a ratio of 1.3 to 1.
- **Column headers:** each column starts with a header bar in its stage's tint. The bar holds the stage dot, the name in the stage's text shade, the deal count, and a "+" labelled "Add deal in Proposal" (or the column's stage). Under the bar are the total value and, below it, "Expected" with the expected revenue.
- **Cards in open stages** show, from top to bottom:
  - the value (17 px JetBrains Mono), with the main contact's initials beside it;
  - the deal name and organization;
  - a probability meter, a thin bar in the stage color with the percentage beside it;
  - the close date.

  A late card is tinted pale Raspberry (`#FFF6F8`), with a "Late" tag and its close date in Raspberry text. A card has no colored stripe down one edge (the brand says no).
- **Won and Lost** are each one white panel of compact rows. A row shows the deal name, organization, "Won Nov 17" or "Lost Sep 30", and the value. Rows drag in and out like cards, and the panel takes a drop anywhere in it.
- **Dragging:** a card can be dropped anywhere in any column: between two cards, at the top, below the last card, or in an empty column. A shadow placeholder shows where it will land, and it stays exactly there.
  - The totals change the moment the card lands. If saving fails, the card goes back to where it was, with a short message saying so.
  - Keyboard dragging works too (focus a card, space to lift, arrows to move, space to drop).
- **Clicking a card** (without dragging) opens the deal's page.
- **"+" on a column** opens the new deal form with that stage already chosen.
- **Height:** the board fills the window's height, and a column taller than the window scrolls inside itself. A column scrolls when a dragged card nears its top or bottom edge.

### Tables: Organizations, Contacts and Deals

The three tables share one design:

- **Search box:** filters as you type. It's not case-sensitive and matches any text shown in the table, linked names included.
- **Sorting:** click a heading to sort, again to reverse, a third time to go back to the default order. An arrow shows the current sort. Numbers sort as numbers, dates by date, and stage and status in their own order, not A to Z. Empty values always go last.
- **New record:** a "New organization", "New contact" or "New deal" button in the page header.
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
- **Errors** show under the field when you leave it or press Save. Errors from the backend show under the field they belong to.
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

A small dialog in the middle of the screen. The title names the record ("Delete Acme Freight?"). The text says what will happen, using the counts from `delete-impact`:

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
- **Loading:** while data loads, panels show their outline shapes in light grey, not spinners.
- **The browser console stays free of errors and warnings** in normal use.

## Look and feel

The brand skill comes first. These are its rules made specific.

### Fonts

Bundled with the app (concern 7).

| Font | Used for |
|---|---|
| Instrument Sans | everything by default. Page titles 28 px semibold, panel titles 16 px semibold, body and tables 14 px, small labels 12 px (the smallest size) |
| Instrument Serif | one accent per page at most, such as the dashboard's greeting line |
| JetBrains Mono | money, percentages, counts, dates in tables, and the large headline figures (32 px) |

### Colors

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
- **Status colors** use the brand's three: Lead Coral, Qualified Marigold, Customer Sea Green.
- **Activity type colors:** Note Marigold, Call Sea Green, Email Coral. Stage changes are Cerulean, the information color.
- **Links** are in the Cerulean text shade. **The focus ring** is 2 px Cerulean, on every control the keyboard can reach.

### Surfaces and parts

- **Page and panels:** the page is `#F0F4F5`, and panels and cards are white with no outline and a soft Midnight-tinted shadow.
- **Corners,** as in the chosen mockups: panels 18 px (the dashboard's hero panel 22 px), cards and stage header bars 12 px, buttons and inputs 8 px, pills and navigation tabs fully rounded.
- **Lines the brand doesn't allow:** no colored edge down one side of a panel or card, and no line across the top of the page.
- **Spacing:** an 8 px grid, with 32 px around the page content.
- **Buttons:**
  - Primary: Sea Green with Midnight text.
  - Secondary: white with a Midnight outline.
  - Destructive: `#B42A4D` with white text.
  - Quiet actions, such as row Edit: icon-only, with a tooltip and an accessible label.
- **Inputs:** white, with a 1 px Sea Mist outline that turns Cerulean on focus. An input that has an error has a Raspberry outline and the message under it.
- **Tables:** no vertical lines and light row dividers. A row is lightly tinted when the pointer is over it.
- **Charts:**
  - No chart border, light Sea Mist grid lines, and axis labels in muted ink.
  - Tooltips are white panels with money in full.
  - Axes show short money ("$85K", "$1.2M").
  - Single-series charts use Sea Green. Charts by stage use the stage colors.
- **Gradients:** at most a faint fill under the revenue line.
- **Motion:** short and quiet, such as the side panel sliding in and a card settling after a drop. There's no decorative animation.
- **Colors live in CSS variables,** so dark mode can be added later by changing them (it's on the course's plan).

## Words

- **Tone:** plain business English, short labels, sentence case, no jargon and no exclamation marks. The words are the same everywhere: "deal" (never "opportunity"), "organization" (never "company" or "account"), "follow-up", "main contact".
- **Buttons:** "New deal", "Log activity", "Save", "Cancel", "Delete", "Edit", "Mark done".
- **Money:** always with its currency.
  - `$12,500` in tables, cards and figures, whole dollars only.
  - Headline figures add "USD" in small muted text beside the amount.
  - Chart axes show short money.
- **Percentages:** `75%`.
- **Dates and times:** `Mar 12, 2026` for dates and `Mar 12, 2026, 2:30 PM` for activity times.
  - Where nearness matters: "Today", "Tomorrow", "in 3 days", "3 days overdue", "2 hours ago".
- **Empty, error and confirmation messages** say plainly what happened and what to do next, as in the examples above.

## Sample data

The backend writes the sample data when the database file is new. `npm run seed` writes it again. Every date is relative to the day it's written, so the data looks current. As the days go by, "upcoming" follow-ups turn overdue and late deals get later. Running the seed again freshens them.

The names are fictional. Websites and emails use made-up `.example` addresses, such as `jo@harbourfreight.example`, so no real business or inbox is named.

- **6 organizations,** one each in software, manufacturing, healthcare, retail, logistics and financial services, with websites and a line or two of notes. One of them has contacts but no deals yet.
- **15 contacts:** 6 leads, 4 qualified and 5 customers. Two of the leads have no organization. Every customer is the main contact of at least one won deal.
- **20 deals,** from $8,000 to $120,000:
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

- **Commands** are as in `docs/TECH_STACK.md`:
  - `npm run dev` starts the backend on port 8000 and the frontend on port 5173, and opens the dashboard.
  - `npm test` runs every test.
  - `npm run seed` asks "Reset all data to the sample data? Type yes to continue." and resets only on "yes".
- **The data file** is `data/accountable.db`. The backend makes the folder and the file if they're missing. It's ignored by git, since it holds the user's own data.
- **Tests:**
  - They use their own database file and their own ports, so they never touch the user's data, and they can run while `npm run dev` is running.
  - The backend reads "today" from one function, and tests can set it, so date-based figures can be checked against fixed data.
- **No internet** is needed once installed. There are no fonts, scripts, images or icons from the web, and no analytics.
- **Windows:** every command works there as on Mac and Linux. That means no shell-only syntax in npm scripts, and file paths built in code.

## Libraries

These are popular, well-supported choices for what the intent says shouldn't be hand-rolled. `docs/plan.md` confirms them.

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

These choices cost nothing now and keep later intents simple:

- **The database** is reached through one backend module, with no SQLite-only features, so moving to Supabase's Postgres changes that module and little else.
- **`created_at` and `updated_at`** on every record are the start of the record of who did what.
- **The API** keeps no state between requests, so adding sign-in means checking a user on each request.
- **Colors** are CSS variables ready for dark mode, and the navigation has room for more sections.

## How the success criteria are checked

`docs/plan.md` lists the tests in detail. In short:

| Criterion | Checked by |
|---|---|
| 1. One command after the one-time setup, sample data everywhere | an end-to-end test that starts from a new database, plus a person on a fresh copy |
| 2. Add, find, sort, edit, delete, kept after a refresh and a restart, reset | backend tests for each endpoint and the delete rules, end-to-end tests for each table, and a test that restarts the backend |
| 3. Status filter, linked records | end-to-end tests |
| 4. Pipeline drag, order, totals, add in column, late | backend tests for the stage rules and positions, and end-to-end drags between and within columns, with a refresh after each |
| 5. Timelines and follow-ups | backend tests for timeline order and the contact timeline, end-to-end logging and ticking |
| 6. Dashboard figures match the data | backend tests of every figure against fixed data and a fixed "today", plus an end-to-end test that wins a deal and adds a follow-up, then checks the dashboard |
| 7. Sharp, on brand, stunning dashboard | comparison with the chosen mockup, and a person's eye |
| 8. Used end to end in a real browser | a person, with the console open. The end-to-end tests also fail on any console error |

## Chosen mockup

Chosen on 2026-11-29 from the three mockups in `docs/mockups/`:

- **Dashboard: mockup B,** `b-dashboard.html` and its screenshot. The reasons: the hero figure, with this month's revenue as one large number beside the revenue line, and the funnel drawn as a funnel.
- **Pipeline: mockup C's board,** `c-pipeline.html`, under B's top bar instead of C's icon rail. `chosen-pipeline.html` shows the two together and is the reference for the build. The reason: the tinted header bar for each stage, with the totals underneath. The rest of C's board comes with it: wider open columns, cards led by their value with a probability meter, tinted late cards, and Won and Lost as compact lists.
- **Navigation: B's top bar** on every page. It matches the dashboard and gives the board about 100 px more width than C's rail.
- **Not taken:** mockup A, C's dashboard and C's icon rail.

Where the spec and a mockup differ, the spec wins. Details the spec doesn't cover, such as spacing, come from the chosen mockup.
