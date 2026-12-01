# Plan: dark mode

How the change in `intent.md` is built. `docs/spec.md` already describes the product with dark mode, so it's the target for every color named here.

## Approach in brief

- The light colors stay where they are, in `@theme` in `frontend/src/index.css`. A `:root[data-theme='dark']` block in the same file gives the same variables their dark values. Tailwind's classes already read the variables, so they follow the mode with no `dark:` variants anywhere.
- Every color that is hard-coded today, in charts, `lib/stages.ts` and a few components, becomes a variable first. Light mode keeps the same values, so it doesn't change.
- A small theme module reads and saves the choice in `localStorage` and sets `data-theme` on `<html>`. A few lines of inline script in `index.html` set it before the page draws, so there's no flash of light mode.
- The toggle is a new `ThemeToggle` component at the end of the top bar.
- **No new dependencies.** A theme library such as `next-themes` would save about 30 lines but adds a package, and it follows the device setting by default, which the intent rules out.

## Files that change

### Colors (one place)

| File | Change |
|---|---|
| `frontend/src/index.css` | New tokens, each with a light value equal to today's color. Surfaces: `panel` (white), `raised` (white), `skeleton`, `input-line`, `checkbox-line` (`#9FB2B8`), `overlay`. Colors: `on-fill` (always Midnight, for text on bright fills), `notice` and `notice-text` (Midnight and white today, for toasts and tooltips), `danger-hover` (`#9C2342`), and `won`, `won-text` and `won-tint` (Midnight today). The `.panel` class reads `--color-panel`. Then a `:root[data-theme='dark']` block with every dark value from the spec, Midnight-free shadows, and `color-scheme: dark` so the browser's own date inputs and scrollbars turn dark as well. The header comment changes to say how the two sets work. |
| `frontend/index.html` | An inline script in `<head>` that reads the saved choice (wrapped in try/catch) and sets `data-theme="dark"` before anything draws. |

### Theme and toggle

| File | Change |
|---|---|
| `frontend/src/lib/theme.ts` (new) | `readTheme()`, `applyTheme(theme)` and `useTheme()`. It uses one storage key, `accountable-theme`. Anything other than `"dark"` counts as light, and if storage throws, the choice falls back to light without crashing. |
| `frontend/src/components/ThemeToggle.tsx` (new) | A quiet icon button: Lucide `Moon` in light mode and `Sun` in dark mode, with a tooltip and an `aria-label` of "Switch to dark mode" or "Switch to light mode". |
| `frontend/src/components/TopBar.tsx` | `bg-white` becomes `bg-panel`. The active tab's `text-ink` becomes `text-on-fill`. `ThemeToggle` goes after "New deal". |

### Hard-coded colors moved to tokens

| File | Change |
|---|---|
| `frontend/src/lib/stages.ts` | Every `fill`, `text` and `tint` becomes a `var(--color-…)` string instead of a hex value. Won uses the new `won` tokens. |
| `frontend/src/dashboard/RevenueChart.tsx`, `DealsClosedChart.tsx`, `Funnel.tsx` | Line, bar, grid, axis, cursor, dot stroke and in-chart label colors become `var(--color-…)` (Recharts passes them straight through to SVG). Won bars use `--color-won`. |
| `frontend/src/dashboard/ChartTip.tsx` | `bg-white` becomes `bg-raised`. |
| `frontend/src/components/Mark.tsx` | `#06D6A0` becomes `var(--color-sea)` and `#073B4C` becomes `var(--color-on-fill)`. It looks the same in both modes. |
| `frontend/src/components/ui/button.tsx` | Primary uses `text-on-fill`. Secondary becomes `bg-panel` with the ink outline. Destructive's hover becomes `bg-danger-hover`. |
| `frontend/src/components/ui/input.tsx`, `checkbox.tsx` | `bg-panel`, with the outline from `input-line` and `checkbox-line`. The tick on Sea Green uses `on-fill`. |
| `frontend/src/components/ui/sheet.tsx`, `alert-dialog.tsx`, `popover.tsx` | `bg-white` becomes `bg-raised`. |
| `frontend/src/components/ui/overlay.ts` | `bg-ink/35` becomes `bg-overlay`. Otherwise dark mode's ink, Sea Mist, would lighten the page instead of dimming it. |
| `frontend/src/components/ui/tooltip.tsx`, `sonner.tsx` | `bg-ink`/`text-white` become `bg-notice`/`text-notice-text` (raised surface and Sea Mist in dark mode). The error toast stays `bg-danger` with white text. |
| `frontend/src/components/ui/toggle-group.tsx`, `frontend/src/contacts/ContactsPage.tsx` | The selected segment or tab's `bg-white` becomes `bg-panel`. |
| `frontend/src/components/ui/skeleton.tsx`, `frontend/src/components/Skeletons.tsx` | Skeletons use `bg-skeleton`. |
| `frontend/src/pipeline/DealCard.tsx`, `Column.tsx`, `ClosedRow.tsx` | `bg-white` becomes `bg-panel`, or `bg-raised` while a card or row is lifted. `bg-white/70` and `bg-white/60` become `bg-panel/70` and `bg-panel/60`. |
| `frontend/src/activities/Timeline.tsx`, `LogActivity.tsx` | The icon ring `#fff` and the `bg-white` box become `--color-panel`. |

### Tests, docs and screenshots

| File | Change |
|---|---|
| `frontend/src/lib/theme.test.ts`, `frontend/src/components/ThemeToggle.test.tsx`, `frontend/src/lib/colors.test.ts` (new) | See Proof. |
| `frontend/src/components/TopBar.test.tsx`, `Pills.test.tsx` | The toggle's place in the bar. The pill test's look uses variable strings. |
| `e2e/theme.spec.ts` (new) | See Proof. |
| `docs/changes/dark-mode/*.png` | `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`. |
| `docs/STATUS.md` | A dated entry for dark mode. |
| `docs/spec.md` | Already updated. It only changes again if building turns up a color that has to differ from it. |

No backend files change.

## Order of work

Each phase ends with `npm run check:quick` passing. The last phase runs `npm run check`.

### Phase 0: baseline

1. Start the app against a throwaway database (`ACCOUNTABLE_DB` set to a file in the scratchpad), so the user's own data is never touched.
2. With Playwright at 1440 × 900, take light-mode screenshots of every screen: the dashboard, the three tables, the pipeline, a record page of each kind, the deal form, a delete dialog and the not-found page. Keep them in the scratchpad as the before images for Phase 4.

### Phase 1: tokens, light mode unchanged

1. Add the new tokens to `index.css` with today's light values.
2. Move every hard-coded color, in `stages.ts`, the charts, `Mark` and the components listed above, to a token.
3. Write `colors.test.ts`'s no-hard-coded-colors check, so nothing new slips in.
4. Light mode must look exactly as before, which Phase 4 proves by comparing screenshots. There's no dark mode yet.

### Phase 2: dark values

1. Add the `:root[data-theme='dark']` block with the spec's dark values, the dark shadows and `color-scheme: dark`.
2. Add the contrast checks to `colors.test.ts`.
3. Turn dark mode on by hand in the browser (setting `data-theme` in devtools) and walk every screen: tables, forms, pickers, dialogs, the board while dragging, charts and their tooltips, toasts, the server banner, skeletons and the native date inputs. Fix anything still light.

### Phase 3: theme module and toggle

1. Write `lib/theme.ts`, then `ThemeToggle`, and add the toggle to `TopBar`.
2. Add the inline script to `index.html`.
3. Write the unit tests and `e2e/theme.spec.ts`.

### Phase 4: proof and wrap-up

1. Retake the Phase 0 light screenshots and compare them pixel by pixel with the before images. The only allowed difference is the right end of the top bar, where the toggle now sits and "New deal" has moved left to make room.
2. Take the four screenshots for `docs/changes/dark-mode/` against the throwaway database at 1440 × 900.
3. Check every screen by eye in both modes, with the console open.
4. Update `docs/STATUS.md`, then run `npm run check` and fix anything it finds.

## Risks

| Risk | How it's handled |
|---|---|
| **Light mode changes by accident** while colors move to tokens. | Phase 1 changes no values, only where they live. The before and after screenshots in Phase 4 must match apart from the toggle. |
| **Text that sits on bright fills turns Sea Mist in dark mode.** Today the Sea Green nav pill, the primary button and the tick box use `text-ink`, which becomes Sea Mist in dark mode and fails on Sea Green. | They move to `on-fill`, which is always Midnight. Phase 2's walk-through checks every fill. |
| **The overlay lightens instead of dimming**, because it's `bg-ink/35`. | It gets its own `overlay` token. |
| **Flash of light mode on load.** The React bundle loads after the first paint. | The inline script in `<head>` runs before `<body>` is drawn. The end-to-end test checks the attribute is already set when `<body>` first appears. |
| **SVG and Recharts don't take `var()`.** | They do in current browsers, as SVG presentation attributes and inline styles. If one doesn't, that one place uses a `style` prop instead. Phase 2 checks every chart in dark mode. |
| **Tailwind opacity modifiers on variables** (`bg-panel/70`). | Tailwind 4 builds them with `color-mix()`, which works on variables. Phase 2 checks the pipeline header's "+" hover and the empty-column drop. |
| **Black panels on a lighter page, with no shadow.** Floating parts could be lost. | They use the raised surface `#0A3240`, as the spec says. |
| **Third-party parts keep their own colors**: Sonner's built-in styles and the browser's date pickers. | Sonner is already styled through `classNames`, and those move to tokens. `color-scheme: dark` makes the browser's own controls dark. |
| **Storage blocked or emptied.** | The theme module and the inline script both catch errors and fall back to light. Covered by a unit test. |
| **The colors test is too tied to the code.** | It checks the spec's rules (contrast and no hard-coded colors), not class names or file layout. |
| **Screenshots differ from day to day**, because the sample data is relative to today. | They're taken once, for review, and aren't compared by any test. |

## Proof

### Unit tests (Vitest)

`frontend/src/lib/theme.test.ts`:

- With nothing saved, the theme is light and `<html>` has no dark attribute.
- A saved `"dark"` is read back as dark. An unknown saved value counts as light.
- Applying dark saves `"dark"`, sets `data-theme="dark"`, and applying light removes it.
- If `localStorage` throws on read or write, the theme is light and nothing crashes.

`frontend/src/components/ThemeToggle.test.tsx`:

- In light mode it's a button named "Switch to dark mode".
- Clicking it turns `<html>` dark, saves the choice, and renames the button "Switch to light mode". Clicking again goes back.
- It works from the keyboard (Tab, then Enter or Space).

`frontend/src/components/TopBar.test.tsx` (added to):

- The mode toggle is the last control in the top bar, after "New deal".

`frontend/src/lib/colors.test.ts`, which reads `index.css`:

- Every `var(--color-…)` used in `src` is defined in `index.css`.
- No component or module outside `index.css` uses a hex color, `rgb()`, `bg-white`, `text-white` (other than on the danger fill) or `bg-black`.
- **Light contrast:** every text shade is at least 4.9:1 on white and on the page, and every pill is at least 4.5:1, as the spec says.
- **Dark contrast:** every text shade is at least 5.5:1 on black, the page and the raised surface, and every pill is at least 6:1. Sea Mist ink is at least 9:1 on every dark surface, and the focus ring at least 3:1 on every surface in both modes.
- Text on every bright fill (`on-fill`) is at least 4.5:1 in both modes.

`frontend/src/components/Pills.test.tsx` (updated): a pill shows its look's tint and text shade, now given as variables.

### End-to-end tests (Playwright, `e2e/theme.spec.ts`)

- **Default:** a fresh visit opens in light mode. The page background is `#F0F4F5` and the toggle reads "Switch to dark mode".
- **Toggle on every page:** the toggle is in the top bar on the dashboard, each table, each record page, the pipeline and the not-found page.
- **Switching:** clicking the toggle turns the page background `#04232E` and the panels black, and the toggle reads "Switch to light mode", with no reload.
- **Remembered:** after a reload, and after going to another section, it's still dark.
- **No flash:** on that reload, `<html>` is already dark when `<body>` first appears, as recorded by an init script.
- **Everything follows:** in dark mode, the deal form, a delete dialog and a chart tooltip use the raised surface, and a toast uses the raised surface with Sea Mist text.
- **Back to light:** switching back and reloading opens in light mode again.
- Like every end-to-end test, these fail on any console error or warning.

The existing end-to-end tests run unchanged in light mode, which shows that nothing else broke.

### Other proof

- `npm run check` passes (success criterion 1).
- `e2e/theme.spec.ts` covers the toggle and the reload (criterion 2).
- The four screenshots are saved in `docs/changes/dark-mode/` (criterion 3).
- The light-mode screenshots before and after match apart from the top bar's right end, which proves light mode looks exactly as it does today.
