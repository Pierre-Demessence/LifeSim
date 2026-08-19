# Persist panel open/closed state

Status: **done** — tsc clean, 18/18 tests, build OK, peer-reviewed LGTM,
playtested by Pierre.

`winkit` already persists each window's position / size / minimized state via
`persistKey`, but *which* windows are open is app-owned (`panels` signal in
`src/ui/store.ts`) and currently resets to its hardcoded defaults on every
reload. Persist the open/closed layout so panels the user closed stay closed.

## Goal

WHEN the user toggles or closes a panel, THE SYSTEM SHALL remember that state in
localStorage and restore it on the next page load, instead of reopening every
panel.

## Locked decisions

- Persist open/closed state for the four toolbar-toggleable panels (population,
  activity, deaths, events).
- `inspect` is **not** persisted — it is transient (auto-opens on creature click)
  and always starts closed on load.

## Checklist

- [x] Add `loadPanels` / `savePanels` to `src/ui/persistence.ts` (versioned,
      merged over defaults so missing/partial saves degrade to the normal layout;
      toolbar panels only — `inspect` excluded).
- [x] Initialize the `panels` signal from `loadPanels()` and save on every
      mutation in `setPanel` (`src/ui/store.ts`).
- [x] Update `docs/features.md` to mention window layout + open/closed persistence.
- [x] Reopening a closed window shows it restored (not minimized): `winkit`
      `Window` clears the minimized flag on an `open` false→true transition
      (a page reload is not a transition, so minimize survives reloads).
- [x] Run `npx tsc --noEmit`, `npm test`, `npm run build`.
- [x] Peer-review the change (subagent) and fix findings.
