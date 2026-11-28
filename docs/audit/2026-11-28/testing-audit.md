# Testing audit

## Current state

Tooling: Vitest 4 (jsdom for the app, node for `@unimaps/shared`),
@testing-library/react, jest-dom. `restoreMocks: true`, manual cleanup, custom
`matchMedia` and `Storage` shims in `apps/app/src/test/setup.ts`.

| Suite                                | Tests  | Runtime                    | Protects                                 |
| ------------------------------------ | ------ | -------------------------- | ---------------------------------------- |
| `shared/src/geo.test.ts`             | 10     | <10 ms                     | `haversine`, `featureCenter`, formatting |
| `shared/src/categories.test.ts`      | 4      | <10 ms                     | Category lookup, fallback                |
| `shared/src/search.test.ts`          | 9      | ~12 ms                     | Fuse index, intent, ranking, limits      |
| `app/src/store/useStore.test.ts`     | 4      | <10 ms                     | Favourites, history, layers, legacy key  |
| `app/src/components/Legend.test.tsx` | 3      | ~80 ms                     | Counts, toggling                         |
| **Total**                            | **30** | app run ~15 s (≈9 s setup) |                                          |

All 30 pass (`pnpm test`, verified).

## What is tested well

- Pure domain logic: distance maths, category resolution and search ranking are
  covered, including the accent-insensitive normalisation.
- The store's persistence behaviour, including the legacy `campusmap-storage`
  key migration, has a dedicated test — this protects the rebrand.
- One component test verifies that the legend reflects category counts and that
  toggling updates the store.

## Gaps (UNI-014)

### Untested critical paths

1. **Data loading** (`useCampusData`): success, HTTP error, malformed JSON, SPA
   fallback HTML, campus switch races. This is where the product's biggest
   failure mode lives (UNI-001/UNI-003).
2. **Map layer construction** (`useLeafletMap`): join by `placeId`, layer
   visibility per category, cluster membership, teardown. Untested because it
   needs a DOM + Leaflet; a jsdom map is possible but flaky, so a Playwright test
   with a fixture dataset is the better target.
3. **Deep links** (`?lugar=`): one-shot resolution, popup suppression. Verified
   manually once, then not automated.
4. **Routing**: polyline creation, distance/ETA formatting, `clearRoute`
   removing the origin dot (currently it does not — the bug is invisible to the
   suite).
5. **Geospatial edge cases**: MultiPolygon centroids (`UNI-019`), empty rings,
   invalid coordinates, latitude 0.
6. **Error boundary / toasts**: timing, stacking, cleanup on unmount.

### Missing infrastructure

- No coverage configuration and **no coverage measurement** — the 30-test count
  says nothing about line coverage.
- No end-to-end suite (Playwright/Cypress absent). Routing, geolocation,
  clustering and responsive layout cannot be verified in jsdom.
- No fixture dataset. There is no way to render a populated map in a test.
- No accessibility testing (`axe`/`jest-axe`) despite known a11y gaps
  (UNI-009).
- No visual regression for the map or sheets.
- No contract tests for the data files (UNI-018).

### CI reliability

- `.github/workflows/ci.yml` runs format check, lint, typecheck, tests and build
  on push/PR with a single Node 22, plus a Docker build and `/healthz` probe.
- **It would have failed before this audit**: `pnpm format:check` reported 12
  unformatted files. Formatting was applied during this pass and the check now
  passes — but the fact that it drifted means the gate had not been run against
  the final tree.
- The Docker job validates only `/healthz`; it does not assert security headers,
  the SPA fallback or that `/data` returns 404 (I1 in the infrastructure audit).
- The dependency audit job is `continue-on-error`, so advisories never block.
  Intentional and documented, but it means a real vulnerability would not stop a
  merge.
- No test sharding or dependency caching beyond pnpm's store cache; the app suite
  is slow enough (≈15 s) that a larger suite would need it.

## Recommendations

1. Add a fixture dataset under `apps/app/src/test/fixtures` (test data, clearly
   not campus content) and cover `useCampusData` success/error/HTML-response
   paths.
2. Unit-test `featureCenter` for MultiPolygon and invalid input as part of fixing
   UNI-019.
3. Add Playwright smoke: load with fixture data, assert a marker renders, search
   finds a place, deep link opens the sheet, layer toggle keeps markers.
4. Enable `vitest --coverage` with a modest threshold (e.g. 60 % lines in
   `packages/shared`, no threshold for the app yet) to make regressions visible.
5. Add `jest-axe` to the existing component tests when accessibility work starts.
6. Turn the data validation step (UNI-018) into a CI test so invalid datasets
   fail the build.

## Related findings

UNI-001, UNI-003, UNI-010, UNI-014, UNI-019.
