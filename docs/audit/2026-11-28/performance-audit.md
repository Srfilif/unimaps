# Performance audit

## What was measured

Only build output was measured in this audit. No Lighthouse, WebPageTest or
profiler run was executed, and no populated map existed to benchmark, so
statements about runtime cost are derived from code structure, not timings.

Production build (`pnpm build`, Vite 8):

| Artifact                                | Size        | Gzip        |
| --------------------------------------- | ----------- | ----------- |
| `assets/index-*.js`                     | 485.28 KB   | 144.66 KB   |
| `assets/index-*.css`                    | 20.09 KB    | 7.73 KB     |
| `assets/leaflet-heat-*.js` (lazy chunk) | 4.84 KB     | 1.91 KB     |
| `index.html`                            | 0.84 KB     | 0.45 KB     |
| **Initial JS+CSS**                      | **~505 KB** | **~152 KB** |

43 modules transformed; build ~1.4 s. The heatmap chunk is correctly split by
the dynamic `import('leaflet.heat')`.

## Bundle composition

Everything else is in one chunk: React 19, ReactDOM, Leaflet, markercluster,
Fuse.js, Zustand and all application components. There is no `manualChunks`
configuration and no route-level splitting (there are no routes).

- ~150 KB gzip for a map SPA is **acceptable but not lean**; Leaflet alone is
  significant, and markercluster is small.
- Vendor and app code are merged, so an app-only change invalidates the whole
  bundle hash. Splitting `leaflet`, `react` and `fuse.js` into stable vendor
  chunks would improve cache reuse across deploys (the assets are served
  immutable for a year, so this matters).
- No bundle-size budget in CI, so growth is invisible until someone looks.

## Map rendering cost — the dominant risk (UNI-012)

```
features.forEach(feature => {
  place = places.find(p => p.id === feature.properties.placeId);  // O(n) per feature
  ...create L.geoJSON / divIcon marker, tooltips, handlers
});
```

- **O(n²) join** on every rebuild. At 300 places this is 90k comparisons; at
  1,000 it is a million, on the main thread, plus DOM creation.
- **Rebuild on any layer toggle**: the effect depends on the whole `layers`
  object, tears down every geometry layer, cluster group and heat layer, then
  recreates all of them. Toggling “labels” re-renders every polygon and marker.
- No `L.featureGroup` per category, so category visibility cannot be applied
  without rebuilding.
- `detectRetina: true` doubles tile requests on HiDPI screens (intentional, worth
  knowing for CARTO rate limits).
- Heatmap rebuild recomputes the feature join again for every place.

Expected effect: visible jank (hundreds of ms) when toggling layers on a mid-range
phone with a few hundred places. This is the highest-leverage performance fix and
does not require changing the map stack.

## Re-render cost (UNI-023)

Every component subscribes to the entire store:

```js
const { selectedPlace, sheetOpen, … } = useStore();
```

A toast being added or removed re-renders the header, legend, campus bar, map
controls, detail sheet and side panel. Toasts are frequent (route feedback, GPS
errors, campus switch), so unrelated UI work happens on every notification.

Derived values recomputed per render:

| Location                              | Cost                                                                              |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| `DetailSheet` nearby list             | `features.find` per place + sort → O(n log n) with O(n²) lookups, on every render |
| `DetailSheet` `maxVisitas`            | O(n) scan                                                                         |
| `Legend` / `LayerPanel` / `SidePanel` | 7 × O(n) category counts each                                                     |
| `Header` results                      | `features.find` per result on each keystroke render                               |

Selectors plus `useMemo` on the campus data would remove most of this.

## Loading sequence

1. `index.html` → module script → fetch `campuses.json`.
2. Then `geo.json` + `places.json` in parallel (good).
3. Then map layers are built and the loader hides immediately on `setMapReady`
   (map creation), not when data or layers are ready — so the “Cargando UniMaps”
   screen can disappear onto an empty map.

- No `preload`/`modulepreload` hints, no HTTP/2 push (proxy concern), no
  service-worker caching (the prototype's `sw.js` was an empty stub).
- Google Fonts are imported from CSS, which adds a render-blocking cross-origin
  stylesheet on first load and a third-party privacy dependency.
- No data caching between campus switches: returning to a campus refetches both
  files. Acceptable for small files, wasteful on slow campus Wi-Fi.

## CSS and rendering effects

- Heavy use of `backdrop-filter: blur(...)` on the header, campus bar, panels,
  sheet, toasts and compass. Multiple stacked blurs over a live map are expensive
  on low-end GPUs and can drop frames while panning.
- Inline style objects are recreated on every render (minor allocation, plus it
  forces `'unsafe-inline'` in the CSP — UNI-022).
- Animations are CSS keyframes with no `prefers-reduced-motion` branch (UNI-009).

## Test-suite performance (informational)

`apps/app` tests take ~15 s for 7 tests, of which ~9 s is jsdom setup; the shared
package finishes in ~1 s. Not a product issue, but it makes the watch loop
sluggish on Windows and discourages adding tests (UNI-014).

## Recommendations, in order

1. Replace the O(n²) join with a `Map<placeId, Place>` built once per data load;
   keep one `featureGroup` per category and toggle groups instead of rebuilding
   (UNI-012).
2. Add Zustand selectors and memoise derived lists (UNI-023).
3. Split vendor chunks (`leaflet`, `react-dom`, `fuse.js`) and add a size budget
   to CI.
4. Hide the loader when data/layers are ready, not when the map object exists.
5. Self-host fonts or make them non-blocking.
6. Reduce stacked backdrop blurs on small screens.

None of these were implemented during the migration; they are roadmap items.

## Related findings

UNI-012, UNI-014, UNI-023, UNI-022.
