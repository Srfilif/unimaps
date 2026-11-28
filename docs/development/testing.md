# Testing

## Tooling

- **Vitest 4** with the `jsdom` environment for the app and `node` for the
  shared package.
- **@testing-library/react** for component tests, with manual cleanup because
  globals are disabled.
- `src/test/setup.ts` provides `matchMedia` and an in-memory `Storage`
  implementation (Node 25 exposes a global `localStorage` that otherwise
  shadows jsdom's).

## Commands

```bash
pnpm test            # run once, all packages
pnpm --filter @unimaps/app test:watch
pnpm --filter @unimaps/shared test
```

## Current coverage

| Suite                                  | Tests | What it protects                                              |
| -------------------------------------- | ----- | ------------------------------------------------------------- |
| `shared/src/geo.test.ts`               | 12    | `haversine`, polygon/MultiPolygon centroids, formatting       |
| `shared/src/categories.test.ts`        | 4     | Category lookup and fallback styling                          |
| `shared/src/search.test.ts`            | 9     | Fuse.js index, ranking, limits                                |
| `shared/src/validate.test.ts`          | 13    | Coordinates, ids, categories, geometry, referential integrity |
| `shared/src/html.test.ts`              | 4     | HTML escaping used in Leaflet templates                       |
| `app/src/store/useStore.test.ts`       | 4     | Favourites, history, layers, persistence key migration        |
| `app/src/hooks/useCampusData.test.tsx` | 5     | Load success, HTTP error, HTML fallback, invalid data, retry  |
| `app/src/components/Legend.test.tsx`   | 3     | Legend counts and layer toggles                               |

Total: **54 tests** (42 shared + 12 app), verified with `pnpm test`.

`apps/app/src/test/fixtures.ts` provides a small synthetic campus for the app
tests; it is test data, not campus content.

## Gaps

Not yet automated:

- Leaflet layer construction (`useLeafletMap`) — requires a map DOM and canvas.
- Deep-link resolution (`?lugar=`, `?sede=`) and dialog/Escape behaviour.
- Accessibility (no axe integration).

Data loading **is** covered (`useCampusData.test.tsx`), including the
`200 text/html` SPA-fallback case that previously produced an empty map, plus the
validation schema, HTML escaping and MultiPolygon centroids.

These gaps are tracked in the audit (`UNI-014`) and the remediation log.

## Writing tests

- Place app tests next to the code as `*.test.ts(x)`; Vitest includes
  `src/**/*.test.{ts,tsx,js,jsx}`.
- Reset store state between tests. Because `useStore` is a module singleton,
  tests that mutate it should restore the fields they touch (see
  `useStore.test.ts`).
- Avoid asserting on Leaflet internals; test the pure helpers in
  `@unimaps/shared` instead.

## CI

`.github/workflows/ci.yml` runs `format:check`, `lint`, `typecheck`, `test`,
`build` and `check:bundle` on every push and pull request. The Docker job builds
the production image and probes `/healthz`; it does not yet validate a campus
dataset (no dataset exists in the repository).
