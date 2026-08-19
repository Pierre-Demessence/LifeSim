# winkit TODO

Tracked improvements for the window library. Checkboxes flip to `[x]` as items
land.

## Bugs

- [ ] Restored window can be off-screen: persisted position is never clamped to
  the viewport on load (browser/monitor size change).
- [ ] Drag clamp ignores the window's own size, so a window can still be
  dragged mostly off the right/bottom edge.
- [ ] No pointer capture and no `pointercancel` handling: a drag or resize can
  stick when the pointer is released outside the page.
- [ ] Persisted JSON is trusted without validation: corrupt values produce a
  broken style or non-numeric positions (e.g. Infinity).
- [ ] A reopened window does not come back to front; it keeps its old z-index
  and can reappear under newer windows.
- [ ] Theme variables are incomplete: `.wk-btn`, the resize grip, the window
  shadow, and the font hardcode values instead of using CSS variables.
- [ ] Drag/resize listeners leak if the window unmounts mid-drag (needs its
  own unmount cleanup).
- [ ] Title-bar button presses start a drag: Minimize/Close sit inside the
  title bar, so their pointerdown bubbles to the drag handler.

## Technical enhancements

- [ ] Avoid re-rendering children on every drag frame: position via ref or
  `transform` during the drag, commit state once on release.
- [ ] Add an `onLayoutChange` callback so the host can observe moves/resizes.
- [ ] Expose an imperative ref handle for programmatic move/resize/maximize.
- [ ] Make the layer z-index a `WindowLayer` prop (currently hardcoded 20).
- [ ] Extract a shared pointer-follow helper (`startDrag` and `startResize` are
  near-duplicates).
- [ ] Warn in dev when `Window` is rendered outside a `WindowLayer` (focus
  silently degrades).

## Features

- [ ] Maximize / restore (double-click title or a button), remembering the
  previous bounds.
- [ ] Resize from edges (8 handles), not only the corner.
- [ ] Keyboard support: Esc closes, arrow keys nudge, focus on open.
- [ ] ARIA: `role="dialog"` and labels on the title-bar buttons.
- [ ] Cross-tab layout sync via the `storage` event.
- [ ] "Keep on screen" option that auto-clamps during drag/resize.
- [ ] Docking: persistent edge attachment between windows, moving/resizing as
  one unit until undocked.
- [ ] Snapping: one-shot alignment to screen edges or other windows while
  dragging.
- [ ] Tabbing: combine several windows into one tabbed window.
