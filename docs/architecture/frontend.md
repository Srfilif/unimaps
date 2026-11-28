# Frontend architecture

## Directory structure

```
apps/app/src/
├── App.tsx                 # Composition root, overlay offsets, deep-link effect
├── main.tsx                # React entry point
├── components/             # Presentational + interactive UI (JSX)
│   ├── Header.jsx          # Branding, search box, theme toggle
│   ├── CampusBar.jsx       # Campus switcher
│   ├── Legend.jsx          # Category legend + layer panel
│   ├── DetailSheet.jsx     # Bottom sheet with place details and route actions
│   ├── SidePanel.jsx       # Favourites, layers and about views
│   ├── MapControls.jsx     # Zoom, GPS, compass, recenter
│   ├── DataErrorPanel.tsx  # Persistent data/validation failure with retry
│   ├── ErrorBoundary.tsx   # Last-resort render fallback
│   └── UI.jsx              # Announcement, bottom nav, toasts, loader, welcome
├── hooks/
│   ├── useCampusData.ts    # Fetch + validate campuses → geo/places, retry, abort
│   └── useLeafletMap.js    # Map lifecycle, layer groups, GPS, routes, compass
├── store/useStore.ts       # Typed Zustand store with persistence
├── styles/global.css       # Design tokens, Leaflet overrides, animations
├── styles/a11y.css         # Focus, reduced motion, screen-reader helpers
└── test/{setup.ts,fixtures.ts}  # Vitest/jsdom setup and synthetic data
```

`packages/shared/src` contains `types.ts`, `geo.ts`, `categories.ts` and
`search.ts`, re-exported from `index.ts`.

## Composition and data flow

```
useCampusData ──fetch──► Zustand store ──subscribe──► components
                             │
                             └──► useLeafletMap (imperative Leaflet layers)
```

- **One store** (`useStore`) holds preferences, campus data, selection, panels,
  route info, geolocation, data-loading state and toasts. Only `dark`,
  `favorites`, `searchHistory` and `layers` are persisted. Components subscribe
  through `useShallow` selectors, so a toast or GPS fix does not re-render the
  whole overlay tree.
- **Map is imperative.** Leaflet owns the DOM inside `#leaflet-map`; React only
  renders overlays. `useLeafletMap` reads store state and rebuilds layers when
  `campusGeo`, `campusPlaces` or `layers` change.
- **Deep links** (`?lugar=<id>`) are resolved once after places load. The
  callback reads live state via `useStore.getState()` to avoid stale closures,
  and a one-shot flag prevents the store write from re-entering the listener.
- **Campus in the URL** (`?sede=<id>`) is restored on load and kept in sync with
  the active campus via `history.replaceState`; panel/layer state is still not
  represented in the URL.
- **Search** uses a Fuse.js index built from `places.json`; selecting a result
  calls `openPlaceById`, which selects the place, opens the sheet and flies to
  its geometry.

## Layer rendering

For every feature in `geo.json`:

| Geometry                 | Rendering                                              |
| ------------------------ | ------------------------------------------------------ |
| `Point`                  | `L.divIcon` marker (category color + emoji), clustered |
| `Polygon`/`MultiPolygon` | `L.geoJSON` with category fill and permanent label     |
| Heatmap (optional)       | `leaflet.heat` points weighted by `visitas`            |

Each category owns a Leaflet layer group (with its own cluster group for points);
unknown categories go to an always-visible `otros` group. Places are joined to
features through a `Map<placeId, Place>` built once per dataset (O(1) per
feature).

Layer toggles only add/remove the category group, and the `labels` toggle binds
or unbinds tooltips in place — **no geometry is rebuilt**. The heatmap is a
separate effect that guards against stale dynamic imports.

## Interaction flows

### Open a place

1. Marker click, search result, list item or deep link → `openPlaceById(place)`.
2. Store: `selectedPlace = place`, `sheetOpen = true`.
3. Map flies to the feature (`flyTo` for points, `flyToBounds` for polygons).
4. `DetailSheet` renders description, hours, tags, popularity, nearby places.

### Route

1. "Distancia" opens the origin picker (GPS, tap map, or another place).
2. `drawRoute(from, to)` draws a dashed straight line, an origin dot and computes
   `haversine` distance plus a walking-time estimate. The UI labels it as a
   straight-line estimate, not a walking route.
3. There is no road/path graph, so the line remains indicative (audit
   **UNI-010**). `clearRoute` removes both the line and the origin dot.

### Geolocation

`watchPosition` with high accuracy; the user marker is a pulsing div icon and
the map recenters on the first fix. Compass heading comes from
`deviceorientation`; on iOS the compass control calls
`DeviceOrientationEvent.requestPermission()` from the user gesture and only
attaches the listener when permission is granted.

## Styling

`global.css` defines design tokens (`--color-*`, `--radius-*`, `--blur`,
`--trans`), dark-mode overrides via `.dark`, Leaflet control overrides and
keyframes. Fonts (Sora, DM Mono) are imported from Google Fonts at the top of
the stylesheet.

## Error handling

Data loading is validated and fail-visible: HTTP/content-type checks, aborted
stale requests, a persistent `DataErrorPanel` with retry, and a top-level
`ErrorBoundary` for render exceptions. The map still fails soft (it stays empty
rather than crashing), but the UI says why.

## Accessibility

Layer and legend rows are `role="switch"` buttons, icon controls have
`aria-label`/`aria-pressed`, overlays are dialogs with Escape handling, toasts
use `aria-live`, the loader exposes `aria-busy`, markers have accessible names
and `prefers-reduced-motion` is respected. Focus trapping and a manual
screen-reader pass remain open (UNI-009).

## Known constraints

- Components and `useLeafletMap` are JSX/JS with `allowJs: true` /
  `checkJs: false`; the store, hooks entry points and shared package are strict
  TypeScript (ADR 0004).
- No router: navigation is map/panel state; URL parameters are `lugar` and
  `sede` only.
- No service worker (the prototype's `sw.js` was an empty stub).
