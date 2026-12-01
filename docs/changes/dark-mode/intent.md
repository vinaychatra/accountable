# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Decisions

- **The toggle** is a quiet icon-only button at the far right of the top bar, after "New deal": a moon in light mode, a sun in dark mode. It has a tooltip and an accessible label ("Switch to dark mode", "Switch to light mode").
- **The choice is remembered in the browser** (local storage), not in the database. It survives refreshes and app restarts, needs no backend change, and the page starts in the chosen mode with no flash of light.
- **Dark surfaces follow the brand skill:** a `#04232E` page, black (`#000000`) panels and cards, and Sea Mist (`#CDD8DB`) ink.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
