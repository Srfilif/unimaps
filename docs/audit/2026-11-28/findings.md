# Findings registry

Authoritative list of audit findings. IDs use the short form `UNI-###`
throughout the repository (the long form would be `UNIMAPS-AUDIT-###`).

> **Snapshot notice.** The `Status:` lines below record the audit snapshot.
> Current remediation status (fixed / partial / open) and the evidence for each
> change are in [remediation-log.md](remediation-log.md).

Severity reflects **impact on students and the institution**, not effort.
Confidence reflects how the finding was established: **High** = reproduced or
read directly in code/config; **Medium** = strong static inference, not observed
end-to-end; **Low** = plausible risk needing verification.

| ID      | Severity      | Title                                                                                     |
| ------- | ------------- | ----------------------------------------------------------------------------------------- |
| UNI-001 | Critical      | No campus dataset exists; the deployed app renders an empty map                           |
| UNI-002 | High          | Public CARTO raster tiles used without an API key                                         |
| UNI-003 | High          | Data-loading failures are silent and cannot be retried                                    |
| UNI-004 | Medium        | Map marker icons depend on the unpkg CDN at runtime                                       |
| UNI-005 | Medium        | Dataset values are interpolated into `innerHTML` icon templates                           |
| UNI-006 | Medium        | UI components and hooks are JS/JSX and not type-checked                                   |
| UNI-007 | Medium        | No error boundary; a render exception blanks the app                                      |
| UNI-008 | Low           | Application state is not represented in the URL                                           |
| UNI-009 | High          | Map-adjacent controls are not keyboard operable and dialogs lack semantics                |
| UNI-010 | Medium        | “Walking route” is a straight line with a distance-based ETA                              |
| UNI-011 | Low           | Compass does not request iOS device-orientation permission                                |
| UNI-012 | Medium        | Any layer toggle rebuilds every map layer, with an O(n²) join                             |
| UNI-013 | Low           | Heatmap async import can add a stale layer after teardown                                 |
| UNI-014 | Medium        | Critical paths (data loading, Leaflet, routing, deep links) are untested                  |
| UNI-015 | Medium        | No client error telemetry or operational monitoring beyond `/healthz`                     |
| UNI-016 | Low           | Container base images are pinned by tag, not digest                                       |
| UNI-017 | Low           | Dependencies have drifted several majors behind latest                                    |
| UNI-018 | Medium        | Campus data is never validated (no schema, no coordinate checks)                          |
| UNI-019 | High          | `featureCenter` returns `[0, 0]` for MultiPolygon geometries                              |
| UNI-020 | Low           | `Place.cat` is an unvalidated `string`, so unknown categories cannot be toggled           |
| UNI-021 | Informational | Client-side location/search data retention and third-party requests need a privacy notice |
| UNI-022 | Informational | CSP requires `style-src 'unsafe-inline'` because styling is inline                        |
| UNI-023 | Medium        | Every component subscribes to the whole store, causing whole-tree re-renders              |
| UNI-024 | Medium        | Compose publishes the container port on all interfaces                                    |

---

# Finding: No campus dataset exists; the deployed app renders an empty map

- ID: UNI-001
- Category: Data / Product readiness
- Severity: Critical
- Status: Open
- Location: `apps/app/public/data/`, `legacy/prototype/campus1.geojson`
- Confidence: High

## Description

The application is data-driven and ships no campus data. A deployment of this
repository therefore loads, fails to obtain `campuses.json`, and shows an empty
map. No campus data exists elsewhere in the migrated sources either.

## Evidence

- `apps/app/public/data/` contains only `README.md`.
- `legacy/prototype/campus1.geojson` is **0 bytes** (`ls -l`).
- Against the built container: `GET /data/campuses.json` → `200 text/html`
  (nginx SPA fallback), so `r.json()` rejects.
- `useCampusData` catches the failure and shows a transient toast only.

## Impact

The product is unusable out of the box. Because the SPA fallback answers 200,
uptime monitoring reports the site as healthy, so the failure can go unnoticed.

## Recommendation

Obtain the real dataset from the university and add it as a deployment input;
ship a validation step (UNI-018) and a fixture dataset for tests. Do not invent
campus data.

## Estimated complexity

Medium (data acquisition is organisational; the engineering part is small).

## Dependencies

UNI-003 (error surfacing), UNI-018 (validation).

## Notes

The README and data contract already document this honestly; the audit confirms
it is still open.

---

# Finding: Public CARTO raster tiles used without an API key

- ID: UNI-002
- Category: Map provider / Operations
- Severity: High
- Status: Open
- Location: `apps/app/src/hooks/useLeafletMap.js`
- Confidence: High

## Description

Tiles come from `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/...` with
no key, token or account. This is a public endpoint subject to CARTO's usage
policy and rate limiting.

## Evidence

- Tile URL in `useLeafletMap.js`; no `VITE_*` key, no key in `.env.example`.
- `docs/deployment/environment.md` states the public service is rate-limited and
  watermarks production traffic.

## Impact

Production traffic can be throttled or watermarked; attribution and terms of use
must be respected. A tile outage degrades the core feature to a blank canvas.

## Recommendation

Register a CARTO (or alternative) key restricted by HTTP referrer, keep the key
in build-time `VITE_` configuration (it is public by nature), and document the
attribution/licensing obligation. Alternatively self-host a tile cache.

## Estimated complexity

Small to medium (account + configuration + CSP unchanged if same provider).

## Dependencies

None. Related: ADR 0003.

## Notes

This is a product/operations decision, not a code defect.

---

# Finding: Data-loading failures are silent and cannot be retried

- ID: UNI-003
- Category: Frontend / Resilience
- Severity: High
- Status: Open
- Location: `apps/app/src/hooks/useCampusData.js`
- Confidence: High

## Description

`fetch` results are not checked for `response.ok` or content type. Every failure
path collapses into a 3-second toast, with no persistent error state, no retry
and no loading state.

## Evidence

```js
fetch('/data/campuses.json')
  .then((r) => r.json())
  .then((list) => { … })
  .catch(() => addToast('Error cargando sedes', '⚠️'));
```

Same pattern for `geo.json`/`places.json`. No `AbortController`, no request
generation guard. Store has no `error`/`loading` field.

## Impact

A misconfigured deployment looks like an empty campus. Users cannot retry, and
switching campus quickly can write stale data (out-of-order responses).
Combined with UNI-001, this hides the critical failure.

## Recommendation

Check `response.ok` and `Content-Type: application/json`, abort superseded
requests, add `dataStatus: 'idle' | 'loading' | 'error'`, render a persistent
error panel with a retry button, and keep the map in an explicit empty state.

## Estimated complexity

Small.

## Dependencies

UNI-001, UNI-018.

## Notes

The container proof (`200 text/html`) is reproduced in the migration verification
table.

---

# Finding: Map marker icons depend on the unpkg CDN at runtime

- ID: UNI-004
- Category: Frontend / Supply chain
- Severity: Medium
- Status: Open
- Location: `apps/app/src/hooks/useLeafletMap.js`
- Confidence: High

## Description

Leaflet's default marker images are configured with absolute `unpkg.com` URLs to
work around Vite's handling of the package-relative icon path.

## Evidence

```js
L.Icon.Default.mergeOptions({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  …
});
```

The CSP `img-src` explicitly allows `https://unpkg.com` because of this.

## Impact

If unpkg is blocked (corporate network, CSP change, outage), default markers and
shadows break. It adds a third-party origin and a supply-chain surface for a
trivial asset.

## Recommendation

Copy the three PNGs into `apps/app/public/` (or import them so Vite hashes them),
point Leaflet at those paths, and remove `unpkg.com` from the CSP.

## Estimated complexity

Small.

## Dependencies

None; CSP edit in `infrastructure/nginx/security-headers.conf`.

## Notes

Custom `divIcon` markers are unaffected — only the default icon is fetched.

---

# Finding: Dataset values are interpolated into `innerHTML` icon templates

- ID: UNI-005
- Category: Security / XSS
- Severity: Medium
- Status: Open
- Location: `apps/app/src/hooks/useLeafletMap.js`
- Confidence: High

## Description

Marker icons are built as HTML strings that interpolate dataset fields
(`place.emoji`), and `L.divIcon` assigns them through `innerHTML`.

## Evidence

```js
const icon = L.divIcon({
  html: `… <span style="…">${place.emoji}</span> …`,
});
```

No escaping or sanitisation. React code elsewhere is safe (text nodes only).

## Impact

A malformed or malicious dataset can inject markup and event handlers into the
page and execute script in the app's origin. Likelihood depends on who can edit
the dataset, which is usually more than one person.

## Recommendation

Build the icon with DOM APIs and `textContent`, or escape interpolated values;
constrain `emoji` in the schema (UNI-018) to a short string.

## Estimated complexity

Small.

## Dependencies

UNI-018.

## Notes

Cluster icons interpolate only `c.getChildCount()` (safe).

---

# Finding: UI components and hooks are JS/JSX and not type-checked

- ID: UNI-006
- Category: Frontend / Type safety
- Severity: Medium
- Status: Open
- Location: `apps/app/src/components/*.jsx`, `apps/app/src/hooks/*.js`
- Confidence: High

## Description

The store, entry point and shared package are strict TypeScript, but all UI
components and both map/data hooks are JavaScript with `checkJs: false`.

## Evidence

- `apps/app/tsconfig.app.json` extends a base with `allowJs: true`,
  `checkJs: false`.
- Untyped files: `Header`, `DetailSheet`, `SidePanel`, `Legend`, `MapControls`,
  `CampusBar`, `UI`, `useCampusData`, `useLeafletMap`.

## Impact

Prop and store-field mistakes, wrong coordinate order and missing null checks
compile cleanly. `pnpm typecheck` is green but covers a minority of the UI.

## Recommendation

Convert incrementally, starting with the two hooks (highest risk: coordinates and
data shapes), then components touched for other work. Add typed selectors.

## Estimated complexity

Large (spread over several PRs).

## Dependencies

None, but pairs with UNI-018 and UNI-023.

## Notes

Deliberate migration decision, documented in ADR 0004.

---

# Finding: No error boundary; a render exception blanks the app

- ID: UNI-007
- Category: Frontend / Resilience
- Severity: Medium
- Status: Open
- Location: `apps/app/src/main.tsx`, `apps/app/src/App.tsx`
- Confidence: High

## Description

The React tree has no error boundary. Any render-time exception unmounts the
whole app, leaving a blank page.

## Evidence

`main.tsx` renders `<StrictMode><App /></StrictMode>`; no boundary component
exists in the source tree.

## Impact

Users get a white screen with no message or recovery path; nothing is reported.

## Recommendation

Add a top-level boundary with a branded fallback, a reload action and a hook for
future error reporting (UNI-015). Optionally wrap the sheet/panels separately.

## Estimated complexity

Small.

## Dependencies

UNI-015 for reporting.

## Notes

Imperative Leaflet errors are not caught by React boundaries; keep the existing
`try/catch` in map teardown.

---

# Finding: Application state is not represented in the URL

- ID: UNI-008
- Category: Frontend / Navigation
- Severity: Low
- Status: Open
- Location: `apps/app/src/App.tsx`
- Confidence: High

## Description

The only URL parameter is `?lugar=<placeId>`. Active campus, open panel, layer
visibility and heatmap state are not reflected in the URL, and there is no
router.

## Evidence

Deep-link effect reads `lugar`; no `react-router`/`history` dependency; panels are
store booleans.

## Impact

Links cannot capture a view (campus + layers + filter), the back button does not
close a panel, and there is no per-place page for SEO or sharing beyond one id.

## Recommendation

Sync a small set of parameters (`campus`, `lugar`, `capas`) via `history
.replaceState`, or adopt a minimal router when more screens appear.

## Estimated complexity

Medium.

## Dependencies

None.

## Notes

Deliberate minimalism; not a migration regression.

---

# Finding: Map-adjacent controls are not keyboard operable and dialogs lack semantics

- ID: UNI-009
- Category: Accessibility
- Severity: High
- Status: Open
- Location: `apps/app/src/components/*.jsx`
- Confidence: High

## Description

Layer and legend toggles are clickable `<div>`s; icon-only buttons rely on
`title`; the sheet, side panel and welcome popup have no dialog role, focus
management or Escape handling; toasts are not announced; markers are not
focusable; animations ignore `prefers-reduced-motion`.

## Evidence

See `accessibility-audit.md` for the code excerpts and the element-by-element
list.

## Impact

Keyboard and screen-reader users cannot toggle layers or learn about GPS/route
feedback, and cannot identify or navigate markers. For a public university
service this is a compliance and equity issue.

## Recommendation

Use real `<button role="switch" aria-checked>` controls, `aria-label`/
`aria-pressed` on icon buttons, dialog semantics with focus trap/restore,
`aria-live` for toasts, `aria-busy` for the loader, reduced-motion CSS, and a
keyboard path to map features.

## Estimated complexity

Medium (several components, but mechanical once patterns are chosen).

## Dependencies

None; add `jest-axe` alongside.

## Notes

Search remains a keyboard-accessible alternative path to a place, which limits
but does not remove the impact.

---

# Finding: “Walking route” is a straight line with a distance-based ETA

- ID: UNI-010
- Category: Map / Product correctness
- Severity: Medium
- Status: Open
- Location: `apps/app/src/hooks/useLeafletMap.js`, `DetailSheet.jsx`
- Confidence: High

## Description

`drawRoute` draws a dashed polyline between two points and estimates time as
`distance / 80 m/min`. There is no path graph, so the line ignores buildings,
walls, doors and floors while the UI says “Cómo llegar” and “~N min caminando”.

## Evidence

`L.polyline([fromLL, toLL], …)`, `fmtWalk(distM)`; architecture docs state there
is no routing engine.

## Impact

Students can be directed through buildings or across impassable areas, and the
ETA is optimistic. This is a trust issue for a navigation product.

## Recommendation

Immediately relabel as “distancia en línea recta / estimación” and show the
caveat. Later, add real routing (campus path graph or an external routing
service) as a product decision with a dataset requirement.

## Estimated complexity

Small for labelling; large for real routing.

## Dependencies

Real routing needs a dataset and likely a backend or prebuilt graph (ADR 0002).

## Notes

Also: `clearRoute` removes the polyline but not the green origin dot, because the
`circleMarker` is not stored in a ref.

---

# Finding: Compass does not request iOS device-orientation permission

- ID: UNI-011
- Category: Map / Mobile
- Severity: Low
- Status: Open
- Location: `apps/app/src/hooks/useLeafletMap.js`
- Confidence: High

## Description

The compass listens to `deviceorientation` and reads `webkitCompassHeading` or
`360 - alpha`. iOS 13+ requires `DeviceOrientationEvent.requestPermission()` from
a user gesture; no permission flow exists, and no capability detection hides the
control.

## Evidence

`window.addEventListener('deviceorientation', onOrientation, true)` is added
unconditionally; no `requestPermission` reference in the codebase.

## Impact

On iOS the compass silently shows 0° (north) or arbitrary values, which is worse
than hiding it.

## Recommendation

Feature-detect, request permission on first compass tap, handle denial, and hide
the control when unsupported.

## Estimated complexity

Small.

## Dependencies

None.

## Notes

Compass heading is display-only; nothing else depends on it.

---

# Finding: Any layer toggle rebuilds every map layer, with an O(n²) join

- ID: UNI-012
- Category: Performance / Map
- Severity: Medium
- Status: Open
- Location: `apps/app/src/hooks/useLeafletMap.js`
- Confidence: High

## Description

The layer effect depends on the entire `layers` object. Toggling one layer tears
down every polygon, marker, cluster group and heat layer, then rebuilds them,
joining each feature to its place with `campusPlaces.find(...)` — O(features ×
places).

## Evidence

```js
useEffect(() => {
  Object.values(geoLayerRef.current).forEach(l => map.removeLayer(l));
  …
  campusGeo.features.forEach(feature => {
    const place = campusPlaces.find(p => p.id === feature.properties.placeId);
    …
  });
}, [campusGeo, campusPlaces, layers]);
```

## Impact

Visible jank and battery cost on mobile with a realistic campus (hundreds of
places). Also causes tooltips and hover state to flicker on toggles.

## Recommendation

Build `Map<placeId, Place>` once per data load; keep one `L.featureGroup` (or
layer group) per category; toggle group membership instead of rebuilding; split
the effect so data changes and visibility changes are separate.

## Estimated complexity

Medium.

## Dependencies

Best done after adding layer tests (UNI-014) or a fixture dataset.

## Notes

No measurement was possible without a dataset; impact is inferred from loop
structure, not timed.

---

# Finding: Heatmap async import can add a stale layer after teardown

- ID: UNI-013
- Category: Map / Concurrency
- Severity: Low
- Status: Open
- Location: `apps/app/src/hooks/useLeafletMap.js`
- Confidence: Medium

## Description

Enabling the heatmap triggers `import('leaflet.heat')` and adds the layer in the
promise callback. If the heatmap is toggled off or the campus changes before the
import resolves, the callback still calls `.addTo(map)`, and `heatRef` may be
overwritten.

## Evidence

```js
import('leaflet.heat').then(() => {
  heatRef.current = L2.heatLayer(pts, {…}).addTo(map);
});
```

No cancellation flag or state check inside the callback.

## Impact

A heat layer can persist after being disabled or after the places changed,
leaking layers and confusing users. Low frequency, hard to reproduce.

## Recommendation

Track a request id or check the current store state before adding; remove the
layer if it is no longer desired. `leaflet.heat` is also a candidate for a static
import to remove the race entirely.

## Estimated complexity

Small.

## Dependencies

UNI-012 (same effect refactor).

## Notes

The race was not exercised; this is a static-inference finding.

---

# Finding: Critical paths (data loading, Leaflet, routing, deep links) are untested

- ID: UNI-014
- Category: Testing
- Severity: Medium
- Status: Open
- Location: `apps/app/src/**/*.test.*`, `packages/shared/src/*.test.ts`
- Confidence: High

## Description

30 tests cover domain helpers, the store and the legend. Nothing covers
`useCampusData`, `useLeafletMap`, routing, deep-link resolution, toasts or
accessibility. No coverage is measured and no end-to-end suite exists.

## Evidence

See `testing-audit.md`: suite table, missing paths and CI behaviour.

## Impact

The most failure-prone code is unverified; two bugs found by this audit
(MultiPolygon centroids, origin dot not cleared) would have been caught by the
obvious tests.

## Recommendation

Add fixtures plus tests for data loading, `featureCenter` edge cases, and a
Playwright smoke over a populated fixture map. Enable coverage reporting.

## Estimated complexity

Medium.

## Dependencies

UNI-019 (test the fix), UNI-018 (fixtures/schema), UNI-001 (fixture dataset).

## Notes

Do not gate the app suite on a coverage threshold until Leaflet paths are covered.

---

# Finding: No client error telemetry or operational monitoring beyond `/healthz`

- ID: UNI-015
- Category: Operations / Observability
- Severity: Medium
- Status: Open
- Location: `infrastructure/monitoring/`, `apps/app/src`
- Confidence: High

## Description

The only signal is container liveness. There is no client error reporting, no
analytics, no tile-failure detection and no dataset health check. Client
exceptions are invisible.

## Evidence

No telemetry dependency; `infrastructure/monitoring/README.md` says the stack is
not deployed; `/healthz` is a static nginx response.

## Impact

Blank maps, broken tiles and JS crashes are discovered only by users. There is
no SLO or error-rate signal to alert on.

## Recommendation

Add an external uptime probe on `/healthz`, a proxy log drain with 5xx alerting,
and an opt-in client error reporter (privacy review required). Add a dataset
health endpoint or build-time check.

## Estimated complexity

Small for probes; medium for client telemetry (privacy).

## Dependencies

UNI-007 (boundary hook), UNI-021 (privacy policy).

## Notes

Do not add a Prometheus/Grafana stack for a single static container.

---

# Finding: Container base images are pinned by tag, not digest

- ID: UNI-016
- Category: Infrastructure / Supply chain
- Severity: Low
- Status: Open
- Location: `infrastructure/docker/app.Dockerfile`
- Confidence: High

## Description

`node:22-alpine` and `nginxinc/nginx-unprivileged:1.27-alpine` are mutable tags.

## Evidence

Dockerfile `FROM` lines and the `NODE_VERSION` default argument.

## Impact

A republished tag changes the runtime without any repository change, breaking
reproducibility and making image diffs unauditable.

## Recommendation

Pin `@sha256:…` digests and update them with a scheduled PR or Renovate/Dependabot.

## Estimated complexity

Small.

## Dependencies

None.

## Notes

Tags were kept during the migration to avoid pinning to an unverified digest.

---

# Finding: Dependencies have drifted several majors behind latest

- ID: UNI-017
- Category: Dependencies
- Severity: Low
- Status: Open
- Location: `pnpm-lock.yaml`, `package.json` files
- Confidence: High

## Description

`pnpm outdated -r` reports 8 packages behind, including majors: ESLint 9→10,
TypeScript 6→7, Vitest 4→5, `@eslint/js` 9→10, `@testing-library/jest-dom` 6→8,
`@types/node` 24→26, `leaflet.markercluster` 1.5.3→2.0.0, `leaflet.heat`
0.2.0→1.0.1.

## Evidence

`pnpm audit --audit-level moderate` → no known vulnerabilities; `pnpm outdated -r`
output captured on 2026-11-28.

## Impact

Security risk is currently low (no advisories), but plugin/major drift makes
future upgrades larger and riskier. `leaflet.markercluster` 2.x and
`leaflet.heat` 1.x may change APIs used directly by the map hook.

## Recommendation

Upgrade tooling (ESLint/TypeScript/Vitest/types) first in focused PRs, then the
Leaflet plugins with manual map verification. Keep the lockfile frozen in CI.

## Estimated complexity

Medium.

## Dependencies

UNI-012/UNI-014 for safe plugin upgrades.

## Notes

No abandoned or duplicate packages were identified; all direct dependencies are
used.

---

# Finding: Campus data is never validated (no schema, no coordinate checks)

- ID: UNI-018
- Category: Data / Correctness
- Severity: Medium
- Status: Open
- Location: `apps/app/src/hooks/useCampusData.js`, `packages/shared/src/types.ts`
- Confidence: High

## Description

The data contract exists only as documentation and TypeScript types (erased at
runtime). Nothing validates JSON shape, coordinate ranges, id uniqueness,
category membership or place/feature joins.

## Evidence

`fetch(...).then(r => r.json())` with no validation; `packages/shared` has no
schema dependency; the data README states “there is no build step or schema
validation yet”.

## Impact

Bad data renders a partially empty map, silently drops features whose
`placeId` is missing, and can put markers in the ocean. Errors surface as a
generic toast at best (UNI-003).

## Recommendation

Add a shared schema (e.g. zod) used by (a) a CI validation script over the
dataset, (b) runtime validation on load with an operator-readable error list, and
(c) tests. Validate coordinates, ids, categories and referential integrity.

## Estimated complexity

Medium.

## Dependencies

UNI-001 (needs a dataset to validate), UNI-020, UNI-005.

## Notes

This is the highest-leverage non-critical fix: it prevents whole classes of
silent data bugs.

---

# Finding: `featureCenter` returns `[0, 0]` for MultiPolygon geometries

- ID: UNI-019
- Category: Geospatial / Correctness
- Severity: High
- Status: Open
- Location: `packages/shared/src/geo.ts`
- Confidence: High

## Description

`featureCenter` implements `Point` and `Polygon`, then falls through to
`return [0, 0]`. `MultiPolygon` is declared in the types and rendered on the map,
so a supported geometry silently has no location.

## Evidence

```ts
if (geometry.type === 'Polygon') { … }
return [0, 0];   // MultiPolygon and any future geometry
```

Callers: `drawRoute` (checks `if (!toLL[0]) return;`), heatmap weights, nearby
distances, `App.handleRouteFromPlace`.

## Impact

Routing to a MultiPolygon place fails or targets 0°/0°; the heatmap plots it in
the Gulf of Guinea; distances become meaningless but finite. The UI gives no
error.

## Recommendation

Implement MultiPolygon support (largest ring, bbox centre or polygon centroid),
return `null` instead of a sentinel, and make callers handle “no location”. Add
tests for Point/Polygon/MultiPolygon/empty/invalid.

## Estimated complexity

Small.

## Dependencies

UNI-014 for tests; UNI-018 for input validation.

## Notes

Polygon vertex-mean centroids can also fall outside concave shapes — improve
together.

---

# Finding: `Place.cat` is an unvalidated `string`, so unknown categories cannot be toggled

- ID: UNI-020
- Category: Data model
- Severity: Low
- Status: Open
- Location: `packages/shared/src/types.ts`, `useLeafletMap.js`, `SidePanel.jsx`
- Confidence: High

## Description

`Place.cat` is `string`, but layers are keyed by the `CategoryKey` union.
Rendering uses `layers[place.cat] !== false`, which is true for unknown keys, and
the legend/layer panel only lists known categories.

## Evidence

`types.ts`: `cat: string`; `useLeafletMap`: `const visible = layers[place.cat] !== false;`;
`CAT_KEYS` drives the toggle UI.

## Impact

A place with a typo’d category renders with neutral styling and can never be
hidden. Renaming a category would silently reset persisted layer preferences.

## Recommendation

Validate `cat` against the union at load (UNI-018) and type it as `CategoryKey`
after validation; ignore or report unknown categories explicitly.

## Estimated complexity

Small.

## Dependencies

UNI-018.

## Notes

Category keys are persisted in `localStorage`; treat them as a stable contract.

---

# Finding: Client-side location/search data retention and third-party requests need a privacy notice

- ID: UNI-021
- Category: Privacy
- Severity: Informational
- Status: Open
- Location: `apps/app/src/store/useStore.ts`, `global.css`, `nginx` logs
- Confidence: High

## Description

Geolocation is never transmitted (good), but favourites and search history are
persisted indefinitely in `localStorage`; Google Fonts, CARTO and unpkg receive
IP/referrer; proxy access logs record place ids and IPs.

## Evidence

`partialize` persists `favorites`/`searchHistory`; `global.css` imports Google
Fonts; no privacy documentation exists.

## Impact

Search history can reveal health- or service-related intentions to anyone with
device access. Third-party requests and log retention may require disclosure
under institutional or GDPR policy.

## Recommendation

Publish a short privacy note, add “clear history” (exists) with a data-retention
statement, and consider self-hosting fonts. Document log retention.

## Estimated complexity

Small (policy) to medium (self-hosting fonts).

## Dependencies

UNI-015 if telemetry is added.

## Notes

No tracking/analytics code exists today — this is about disclosure and retention.

---

# Finding: CSP requires `style-src 'unsafe-inline'` because styling is inline

- ID: UNI-022
- Category: Security / Frontend architecture
- Severity: Informational
- Status: Open
- Location: `infrastructure/nginx/security-headers.conf`, all components
- Confidence: High

## Description

All component styling is inline `style={{…}}`, so the CSP must allow
`style-src 'unsafe-inline'`. Scripts remain locked to `'self'`, so this is not a
script-execution vector.

## Evidence

CSP verified over HTTP; inline styles throughout components.

## Impact

Weakens style-injection protection and prevents a future nonce-based CSP. Also
allocates style objects on every render.

## Recommendation

Migrate to CSS classes/modules with design tokens, then drop `'unsafe-inline'`.
Acceptable to keep while the UI is being refactored for other reasons.

## Estimated complexity

Large (touches every component).

## Dependencies

None.

## Notes

Do not remove `'unsafe-inline'` before the styles are extracted, or the app will
render unstyled.

---

# Finding: Every component subscribes to the whole store, causing whole-tree re-renders

- ID: UNI-023
- Category: Performance / Frontend
- Severity: Medium
- Status: Open
- Location: `apps/app/src/components/*.jsx`, `App.tsx`
- Confidence: High

## Description

Components call `useStore()` without selectors, subscribing to the entire state.
Any change — a toast appearing, compass heading, GPS fix — re-renders every
overlay. Derived data is recomputed in render (O(n) counts, O(n²) nearby lookup).

## Evidence

`const { selectedPlace, sheetOpen, … } = useStore();` in all components; store
holds toasts, compass, geolocation and campus data together.

## Impact

Unnecessary renders while panning, after every toast, and on each GPS update;
wasted CPU and battery on mobile. It also makes render cost scale with the number
of places.

## Recommendation

Add selector hooks (`useFavorites`, `useLayers`, `useSelectedPlace`), memoise
derived lists, and separate ephemeral signals (toasts, compass) from persisted
preferences.

## Estimated complexity

Medium.

## Dependencies

UNI-012 (shared refactor of map data access).

## Notes

No profiling was done (no dataset); impact is inferred from subscription shape.

---

# Finding: Compose publishes the container port on all interfaces

- ID: UNI-024
- Category: Infrastructure / Security
- Severity: Medium
- Status: Open
- Location: `docker-compose.yml`
- Confidence: High

## Description

The base compose file publishes `'${APP_PORT:-8080}:8080'`, which binds
`0.0.0.0`. Behind a same-host reverse proxy this exposes the container over plain
HTTP on every interface.

## Evidence

```yaml
ports:
  - '${APP_PORT:-8080}:8080'
```

`docs/deployment/reverse-proxy-tls.md` assumes TLS terminates at the proxy.

## Impact

On a VPS without a host firewall, students could reach the app over HTTP,
bypassing TLS/HSTS and edge controls; the proxy could be skipped entirely.

## Recommendation

Bind loopback (`'127.0.0.1:${APP_PORT:-8080}:8080'`) for the reference deployment,
or remove the published port when the proxy joins the compose network. Document
the choice in the deployment guide and Coolify guide.

## Estimated complexity

Small.

## Dependencies

None.

## Notes

Platforms that isolate the container network may not be affected, but the
reference configuration should be secure by default.
