# Architecture audit

Scope: module boundaries, coupling, duplication, scalability and maintainability
of the **migrated** tree.

## Structure

```
apps/app  ──depends on──►  @unimaps/shared        (types, geo, categories, search)
    │
    └── React + Leaflet + Zustand, no server

packages/eslint-config, typescript-config  ◄── devDependencies only
legacy/prototype                            (not a package, not built)
```

- **No circular dependency** between workspace packages: `shared` imports only
  `fuse.js`; the app imports `shared`; configs are dev-only.
- **No backend boundary to violate** — there is no API layer, so there is no
  controller/service/repository split to audit.
- The shared package is genuinely framework-free: `types.ts`, `geo.ts`,
  `categories.ts` and `search.ts` contain no React, DOM or Leaflet imports.

## Findings

### A1 — The map layer is a single 400-line hook (UNI-006, UNI-012)

`useLeafletMap.js` owns map creation, tile configuration, GeoJSON rendering,
clustering, heatmap, GPS watching, routing, point picking, and zoom actions. It
is a **God hook**: about a dozen refs and nine exported callbacks in one unit.
Every concern shares one lifecycle, so a change in heatmap loading can affect
layer reconstruction, and it cannot be unit-tested without a real map DOM.

Recommendation: split by lifecycle — `useMapInstance`, `useCampusLayers`,
`useGeolocation`, `useRoute` — keeping the imperative Leaflet boundary in one
place. This is a refactor to schedule, not a migration task.

### A2 — Domain rules live on both sides of the boundary (UNI-020)

`Place.cat` is typed `string`, while the layer map is keyed by `CategoryKey`.
Rendering uses `layers[place.cat] !== false`, so an unknown category is silently
rendered and cannot be filtered out. Category validation is a domain concern and
belongs in `@unimaps/shared` (with runtime schema validation, UNI-018), not
implicit in a JSX lookup.

### A3 — UI constants are duplicated across components

The same lists are repeated in three places:

- layers: `SidePanel` (extra layers), `Legend`/`LayerPanel`, `BottomNav` (heat),
- category metadata: already shared — good,
- overlay offsets: computed in `App.tsx` (`announceH`, `headerTop`, `campusTop`,
  `ctrlsTop`) while heights live in CSS custom properties
  (`--header-h`, `--campus-h`, `--nav-h`). The browser and React can disagree if
  a CSS value changes, and the announcement bar height is hard-coded to `32`.

Recommendation: export the layer catalogue from `@unimaps/shared` and read layout
heights from CSS variables (`getComputedStyle` or a single JS constant mirrored
in CSS).

### A4 — Presentation and persistence are mixed in the store (UNI-023)

One Zustand store holds preferences, favourites, history, layer flags, campus
data, selection, panels, routing info, geolocation, compass, toasts and
navigation. That is pragmatic for a single SPA, but it means:

- every component subscribes to the **whole** store (`const { … } = useStore()`),
  so a toast re-renders the map overlays, the header and the sheets;
- transient UI state (toasts, loader, compass) is mixed with persisted user
  preferences, making the persistence boundary dependent on `partialize` being
  correct.

Recommendation: keep one store but add selector hooks (`useFavorites()`,
`useLayers()`) and move ephemeral signals (toasts) to their own slice.

### A5 — No composition seam for the application shell

`App.tsx` hard-codes every overlay and its offset. There is no layout component,
no route, and no provider abstraction. This is acceptable at this size, but it
means any new screen (e.g. a public landing page) would be added by editing the
shell rather than by composing. Related: UNI-008 (no URL state).

## Positive observations

- The migration did not invent `packages/ui` or `packages/map`; with one consumer
  that would have been pure indirection.
- The coordinate contract is documented and enforced by types at the shared
  boundary (`Position` vs `GeoCoordinate`), which is the correct place for it.
- `@unimaps/shared` is consumed as source, eliminating a stale-build failure mode
  (ADR 0005).

## Scalability outlook

The architecture scales to **more campuses and more places in the same SPA** as
long as rendering cost is fixed (UNI-012) and data is validated (UNI-018). It
does not scale to a second client (admin, public site) without extracting UI and
map components — which should only happen when that second client exists.

## Related findings

UNI-006, UNI-008, UNI-012, UNI-018, UNI-020, UNI-023.
