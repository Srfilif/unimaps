# Accessibility audit

Method: static review of the JSX components, the HTML shell and the global
styles. No screen reader, keyboard walkthrough or axe run was executed — no
populated app was available in this audit, so everything below is code-derived
and should be re-checked against the running UI.

Overall: **not accessible enough for an institutional product** (UNI-009, High).
There are good foundations — semantic `<header>`, `<nav>`, `<aside>`, buttons for
most actions, `lang="es"`, a mobile-first layout — but map-adjacent interactions
are mouse/touch-only.

## Findings

### Controls that are not keyboard operable

`LayerRow` (in `SidePanel` and `Legend`) is a clickable `<div>`:

```jsx
<div onClick={onToggle} style={{ … }}>
  <div style={{ … transform: on ? 'translateX(16px)' : 'none' }} />
</div>
```

No `role="switch"`, no `tabIndex`, no `aria-checked`, no key handler. Layer
toggling is therefore impossible with a keyboard. The legend category rows are
also `<div onClick>`.

The click-outside backdrop in `Header`/`SidePanel` is a full-screen `<div>`; it
is not focusable (fine) but also not the only way to close.

### Icon-only buttons rely on `title`

`MapControls` (`📍 + − 🗂 🔥 ℹ️`) and the header actions (`🌙`, `⊞`) use `title`
as their only name. `title` is exposed as an accessible name by most screen
readers, but it is fragile (not shown on touch), and the emoji themselves are
read literally. Only the compass has a `title` describing a static direction.

Recommendation: `aria-label` (and `aria-pressed` for toggles), plus visible text
or a tooltip on desktop.

### Dialogs without dialog semantics

`DetailSheet`, `SidePanel` and `WelcomePopup` are fixed-position panels with a
transform animation. None has:

- `role="dialog"` / `aria-modal="true"`,
- an accessible name (`aria-labelledby`),
- focus moved into the panel on open,
- focus trapped inside while open,
- focus restored to the trigger on close,
- background `inert`/`aria-hidden`.

Escape closes only the search dropdown (`Header.handleKey`); the sheet and panel
require a click on ✕ or the backdrop.

### Dynamic content is not announced

`ToastStack` renders status messages (route feedback, GPS errors, campus switch)
without `role="status"`/`aria-live="polite"`. Screen-reader users get no feedback
when a route is drawn, GPS fails or a favourite is added. The loader has no
`aria-busy` or live message.

### Map content is invisible to assistive tech

- Markers are `L.divIcon`s: no accessible name, no `tabIndex`, no `role`. They
  cannot be focused or activated from the keyboard.
- Polygons are SVG paths with `mouseover`/`click` bindings; Leaflet does not give
  them keyboard support by default.
- Permanent tooltips use `interactive: false`, so they are display-only.
- The Leaflet container itself is keyboard-pannable when focused (Leaflet sets a
  tabindex), and the custom ± buttons provide zoom, which is good.

Mitigation: search and the favourites panel are keyboard-usable paths to a
place, so the app is not completely blocked. That mitigation depends on the
search input, which has no visible label (placeholder only) and no `role`
combobox/listbox semantics for its dropdown.

### Search combobox semantics

`Header` implements an autocomplete list with arrow-key handling and a visual
dropdown, but the input has no `role="combobox"`, `aria-expanded`,
`aria-controls` or `aria-activedescendant`, and results are plain `<div>`s. It
works with a keyboard; it is not announced as a combobox.

### Reduced motion

`loaderPulse`, `loaderBar`, `toastIn`, `popIn`, `slideDown`, `fadeIn` and panel
transforms run unconditionally. There is no
`@media (prefers-reduced-motion: reduce)` rule, so users who request reduced
motion still get pulsing and sliding.

### Text size and zoom

Labels are frequently 9–11 px (`fontSize: 9` in the bottom nav, 10 px category
labels, 11 px metadata). Fixed-position overlays with hard-coded pixel offsets
are likely to overlap at 200 % text zoom, and the bottom nav caps items in a
single non-wrapping row.

### Contrast (not measured)

Category colors are used as text on translucent backgrounds (`cat.color` on
`cat.bg`). Several are light (`#f97316`, `#10b981`), so contrast is questionable
but **was not measured**. Re-check with a contrast tool once a dataset and a
running UI exist.

## What is already right

- `lang="es"` on `<html>` and a meaningful `<title>`.
- `<header>`, `<nav>`, `<aside>` landmarks; headings for panel titles.
- Most actions are real `<button>` elements with click handlers.
- Responsive units (`dvh`, safe-area insets) and a bottom nav that is reachable
  with a thumb.
- Emoji are always paired with text in the bottom navigation and detail sheet.

## Recommended order

1. Convert layer toggles and legend rows to `<button role="switch" aria-checked>`
   (or a styled checkbox) with keyboard handling.
2. Add `aria-label`/`aria-pressed` to icon-only controls.
3. Give the sheet, side panel and welcome popup dialog semantics, focus
   management and Escape-to-close.
4. Make toasts `aria-live="polite"` and the loader `aria-busy`.
5. Add reduced-motion media query.
6. Add a skip link and visible focus styles once the shell is stable.
7. Add `jest-axe` and a manual screen-reader pass.

## Related findings

UNI-007 (no error boundary means a render failure gives no accessible message),
UNI-009, UNI-022.
