# Frontend audit

Scope: `apps/app/src` — component structure, state management, API interaction,
type safety, error handling, React practices, responsiveness.

## Component structure

```
App.tsx (composition root)
├── AnnouncementBar / Header / CampusBar / MapControls / HeatmapBadge
├── Legend / LayerPanel / DetailSheet (incl. RoutePicker) / SidePanel
└── ToastStack / Loader / WelcomePopup / BottomNav
```

- Components are small and single-purpose except `DetailSheet` (~450 lines,
  including `RoutePicker` and three sub-components) and `SidePanel` (three views
  in one file).
- Styling is **inline objects** everywhere: consistent tokens, but every render
  allocates new style objects and the CSP must allow `'unsafe-inline'`
  (UNI-022). No CSS modules, no styled-components.
- All components are eager imports; there is no code-splitting per panel or
  sheet.

## State management

- Zustand 5 with `persist`; persisted fields are exactly `dark`, `favorites`,
  `searchHistory`, `layers` (`partialize` matches the `PersistedState` type).
- The legacy key migration is implemented correctly (read-through copy from
  `campusmap-storage`, `version: 1`, permissive `migrate`).
- **All components use `useStore()` without a selector** — a toast or compass
  update re-renders every overlay (UNI-023).
- Favourites and history are capped (`slice(0, 30)`, `slice(0, 10)`), which
  bounds localStorage growth.
- `addToast` schedules a `setTimeout` per toast; timers are not tracked, so they
  outlive unmounts (tests exit before the timers fire, masking this).

## API interaction

`useCampusData` performs two `fetch` chains:

```js
fetch('/data/campuses.json').then(r => r.json()).then(...)
  .catch(() => addToast('Error cargando sedes', '⚠️'));

Promise.all([fetch(`${base}/geo.json`)…, fetch(`${base}/places.json`)…])
  .then(([geo, places]) => {...})
  .catch(() => addToast('Error cargando datos del campus', '⚠️'));
```

Issues (UNI-003):

- `response.ok` is never checked and the content type is never verified, so an
  SPA-fallback HTML response is passed to `r.json()` and produces a parse error.
- No retry, no exponential backoff, no request cancellation (`AbortController`),
  no pagination or ETag use.
- Errors are a transient toast. The store has no `loading`/`error` state, so the
  UI cannot show a persistent failure or a retry button.
- Changing campus while a request is in flight can resolve out of order and
  write the previous campus's data into the store.

## Type safety

- Typed: `main.tsx`, `App.tsx`, `store/useStore.ts`, tests, `@unimaps/shared`.
- Untyped (JS/JSX, `checkJs: false`): all seven UI components and both hooks —
  the majority of UI code (UNI-006).
- Consequences visible today: `Place.cat` is `string` while layers are keyed by
  `CategoryKey`; `fuseRef` is an untyped `useRef(null)`; the deep-link callback
  closes over `openPlaceById` with an `eslint-disable` to silence the dependency
  warning.
- The store's `partialize` return type is annotated, which is the main thing
  keeping the persisted shape honest.

## Error handling

- **No error boundary**: any render exception blanks the page with no message
  (UNI-007).
- Map operations are wrapped in `try/catch { /* ignore */ }` in the layer
  teardown path, which can hide Leaflet failures.
- `navigator.clipboard?.writeText(...).then(...)` is not guarded against
  rejection; on a non-secure context the optional chain yields `undefined` and
  `.then` throws (share action).
- GPS errors are mapped to Spanish messages — good — but a permission denial
  leaves no persistent indication.

## React practices

Strengths:

- StrictMode in development, correct effect cleanup for the map instance and the
  `deviceorientation` listener.
- Deep-link resolution uses a one-shot flag and `useStore.getState()` to avoid
  stale closures — a deliberate, documented fix.
- `Legend` has component tests.

Problems:

- Effects deliberately omit dependencies and suppress the lint rule
  (`eslint-disable-line`), which is a correctness hazard rather than a style
  issue: the layer effect depends on `layers`, `campusGeo` and `campusPlaces` but
  closes over store setters that are not listed.
- Derived data is recomputed in render: `maxVisitas` (O(n)), the nearby list with
  a `find` per place (O(n²) + sort on every render), category counts in three
  components (O(7n)).
- `WelcomePopup` keeps a `visible` flag but also writes `sessionStorage` before
  the timeout fires, so a refresh within 3 seconds suppresses the popup — minor,
  but the intent ("show once per session") is implemented twice.

## Responsive design

- Layout uses `fixed` inset overlays, `dvh` units, `env(safe-area-inset-bottom)`
  and a bottom nav — mobile-first and generally sound.
- Overlay stacking relies on hard-coded pixel offsets; the announcement bar,
  header, campus bar and control column will overlap if a text size or bar height
  changes.
- Desktop is the same layout scaled: panels are capped at `92vw`, the sheet at
  `86dvh`; no distinct desktop information architecture.

## Related findings

UNI-003, UNI-005, UNI-006, UNI-007, UNI-008, UNI-009, UNI-023.
