# Remediation roadmap

Nothing below was implemented during the migration itself. A follow-up pass then
worked through the roadmap in order; current status and evidence are in
[remediation-log.md](remediation-log.md). Each item references its finding ID
from [findings.md](findings.md). Ordering is by risk first, then by the
dependencies that unblock later work.

## Delivered in the follow-up pass

- **Phase 0** except data acquisition: schema validation, robust loading with
  retry, MultiPolygon/null centroids, HTML escaping, error boundary, `/data` 404.
- **Phase 1**: keyboard/ARIA/dialog accessibility, vendored icons + CSP, loopback
  port, honest distance labelling, start of the TypeScript conversion.
- **Phase 2**: layer groups and O(1) joins, race-safe heatmap, `useShallow`
  selectors, `?sede=` URL state, iOS compass permission, route cleanup, fixtures
  and data-loading tests.
- **Phase 3 (partial)**: vendor chunks + gzip budget in CI, `CONTRIBUTING.md`,
  `SECURITY.md`, base-image digests. Telemetry, dependency upgrades and the CSS
  migration remain open.

Still blocking a launch: a real dataset (UNI-001) and tile licensing (UNI-002).

Complexity: **S** ≤ 1 day, **M** 2–4 days, **L** ≥ 1 week (single engineer,
including review and verification).

## Phase 0 — Critical data integrity and stability

Goal: make a deployment trustworthy — real data, validated, surfaced, and
impossible to corrupt silently.

| Order | Priority | Task                                                                                                                                                                                             | Findings         | Deps        | Complexity         |
| ----- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- | ----------- | ------------------ |
| 0.1   | P0       | Obtain the real campus dataset and add it as a deployment input (not invented)                                                                                                                   | UNI-001          | —           | M (organisational) |
| 0.2   | P0       | Validate datasets with a shared schema: file shape, coordinate ranges, unique ids, `cat` membership, place↔feature referential integrity. Run in CI and on load with an operator-readable report | UNI-018, UNI-020 | 0.1         | M                  |
| 0.3   | P0       | Check `response.ok` and JSON content type; abort superseded requests; add persistent `loading`/`error` state with retry; stop serving `/data/*` from the SPA fallback                            | UNI-003, UNI-001 | —           | S                  |
| 0.4   | P0       | Fix `featureCenter`: MultiPolygon support, proper polygon centroid, `null` instead of `[0, 0]`, update callers and tests                                                                         | UNI-019          | 0.2 (tests) | S                  |
| 0.5   | P0       | Stop interpolating dataset values into `innerHTML`; build icons with DOM/text and constrain `emoji` in the schema                                                                                | UNI-005          | 0.2         | S                  |
| 0.6   | P0       | Add a top-level error boundary with a recoverable fallback and a reporting hook                                                                                                                  | UNI-007          | —           | S                  |

Exit criteria: a populated, schema-valid dataset renders; a broken dataset
produces a visible, actionable error instead of an empty map; no data-driven
script execution is possible.

## Phase 1 — High-priority product and access risks

| Order | Priority | Task                                                                                                                                                           | Findings | Deps | Complexity              |
| ----- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---- | ----------------------- |
| 1.1   | P1       | Resolve tile licensing: register a referrer-restricted key or self-host; document terms and attribution                                                        | UNI-002  | —    | S–M                     |
| 1.2   | P1       | Accessibility pass: keyboard-operable layer toggles, `aria-label`/`aria-pressed`, dialog semantics with focus trap/restore, `aria-live` toasts, reduced motion | UNI-009  | —    | M                       |
| 1.3   | P1       | Vendor Leaflet marker images; drop `unpkg.com` from the CSP                                                                                                    | UNI-004  | —    | S                       |
| 1.4   | P1       | Relabel the straight line as direct distance/estimate and add a caveat; decide whether real routing is in scope                                                | UNI-010  | —    | S (label) / L (routing) |
| 1.5   | P1       | Bind the published port to loopback (or remove it) and document the proxy contract                                                                             | UNI-024  | —    | S                       |
| 1.6   | P1       | Begin incremental TypeScript conversion of the two hooks, then components as they are touched                                                                  | UNI-006  | —    | L                       |

## Phase 2 — Architecture and maintainability

| Order | Priority | Task                                                                                                                                           | Findings        | Deps     | Complexity |
| ----- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------- | ---------- |
| 2.1   | P2       | Replace the O(n²) join with a `Map<placeId, Place>`; one layer group per category; toggle groups instead of rebuilding; split the layer effect | UNI-012         | 0.2, 2.4 | M          |
| 2.2   | P2       | Add Zustand selector hooks and memoise derived lists (counts, nearby, max visits)                                                              | UNI-023         | 2.1      | M          |
| 2.3   | P2       | Guard or remove the heatmap dynamic import race (or static-import the plugin)                                                                  | UNI-013         | 2.1      | S          |
| 2.4   | P2       | Add a fixture dataset plus tests for `useCampusData` (success/error/HTML), `featureCenter` edge cases and a Playwright map smoke test          | UNI-014         | 0.1, 0.2 | M          |
| 2.5   | P2       | Sync view state to URL parameters (`campus`, `lugar`, `capas`) or adopt a minimal router                                                       | UNI-008         | —        | M          |
| 2.6   | P2       | Fix iOS compass permission flow and hide the control when unsupported                                                                          | UNI-011         | —        | S          |
| 2.7   | P2       | Correct route cleanup: remove the origin dot in `clearRoute`; cancel pending `map.once('click')`                                               | UNI-010 (notes) | 2.4      | S          |

## Phase 3 — Performance, observability, supply chain

| Order | Priority | Task                                                                                                              | Findings            | Deps | Complexity |
| ----- | -------- | ----------------------------------------------------------------------------------------------------------------- | ------------------- | ---- | ---------- |
| 3.1   | P3       | Split vendor chunks (Leaflet, React, Fuse) and add a bundle-size budget to CI                                     | Performance audit   | 2.1  | S          |
| 3.2   | P3       | External uptime probe, proxy log drain with 5xx alerting, dataset health check                                    | UNI-015             | 0.3  | S          |
| 3.3   | P3       | Opt-in client error reporting (privacy review first)                                                              | UNI-015, UNI-007    | 0.6  | M          |
| 3.4   | P3       | Publish a privacy note (local storage retention, third-party requests, log retention); consider self-hosted fonts | UNI-021             | 3.2  | S–M        |
| 3.5   | P3       | Pin base-image digests and automate updates                                                                       | UNI-016             | —    | S          |
| 3.6   | P3       | Upgrade tooling (ESLint 10, TypeScript 7, Vitest 5, jest-dom 8, @types/node 26) in focused PRs                    | UNI-017             | 1.6  | M          |
| 3.7   | P3       | Upgrade `leaflet.markercluster` 2.x and `leaflet.heat` 1.x with manual map verification                           | UNI-017             | 2.4  | M          |
| 3.8   | P3       | Migrate inline styles to classes and drop CSP `'unsafe-inline'`                                                   | UNI-022             | 1.2  | L          |
| 3.9   | P3       | Add `CONTRIBUTING.md`, `SECURITY.md`, release/versioning note                                                     | Documentation audit | —    | S          |

## Sequencing rationale

- **0.2 before 0.4/0.5**: the schema defines what a valid `emoji`, `cat` and
  geometry are, so escaping and centroid fixes can rely on it.
- **0.1 gates most data work**: without a dataset, rendering and performance
  changes cannot be verified. The fixture in 2.4 is test data, not campus
  content, and should land early if the real dataset is delayed.
- **2.1 before 2.2**: both touch the same data access pattern; layering
  selectors on top of a rebuilt layer pipeline avoids doing it twice.
- **3.6/3.7 last**: major upgrades are cheapest after tests (2.4) cover the map
  and data paths.

## Not recommended

- Adding a backend, database or routing service before 1.4 decides that real
  routing is in scope.
- Extracting `packages/ui` or `packages/map` with a single consumer.
- Converting all JSX to TypeScript in one pass.
- Adding a monitoring stack for one static container.
- Removing `'unsafe-inline'` before styles are extracted.
