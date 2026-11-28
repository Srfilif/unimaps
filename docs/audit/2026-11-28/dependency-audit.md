# Dependency audit

## Resolution and lockfile

- Package manager: pnpm 10.18.0 (`packageManager`, `.npmrc`, `onlyBuiltDependencies: esbuild`).
- One lockfile for five workspace projects; `pnpm install --frozen-lockfile`
  succeeds and reports the lockfile up to date.
- Workspace packages (`@unimaps/app`, `@unimaps/shared`,
  `@unimaps/eslint-config`, `@unimaps/typescript-config`) are linked with
  `workspace:*`, so there is no internal version skew to manage.
- Install scripts are blocked by default; only `esbuild` is allowed. This is a
  meaningful supply-chain control and should be preserved.

## Advisories

```
pnpm audit --audit-level moderate  →  No known vulnerabilities found
```

No action required at audit time. The CI `dependency-audit` job runs the same
command but is `continue-on-error: true`, so a future advisory will be visible in
the log without blocking merges — intentional while the project is pre-release,
but it must be revisited before the product is relied on.

## Version drift (`pnpm outdated -r`, 2026-11-28)

| Package                     | Installed | Latest  | Type           |
| --------------------------- | --------- | ------- | -------------- |
| `leaflet.heat`              | 0.2.0     | 1.0.1   | runtime, major |
| `leaflet.markercluster`     | 1.5.3     | 2.0.0   | runtime, major |
| `eslint`                    | 9.39.5    | 10.16.0 | dev, major     |
| `typescript`                | 6.0.3     | 7.0.2   | dev, major     |
| `vitest`                    | 4.1.12    | 5.1.2   | dev, major     |
| `@eslint/js`                | 9.39.5    | 10.0.1  | dev, major     |
| `@testing-library/jest-dom` | 6.10.0    | 8.0.0   | dev, major     |
| `@types/node`               | 24.19.4   | 26.6.11 | dev, major     |

Everything else is current. No security advisories are associated with these
versions; the risk is upgrade debt, not known exploits.

Notes:

- **Leaflet itself is current at 1.9.4** (2.x is a separate, larger migration and
  not part of this roadmap).
- The two Leaflet plugins are the highest-risk upgrades: `useLeafletMap.js` calls
  `L.markerClusterGroup` and `L.heatLayer` directly. Upgrade them only with a
  populated fixture and manual map verification (UNI-014).
- Tooling majors (ESLint 10, TypeScript 7, Vitest 5) should be sequenced before
  the plugin upgrades so the checks are modern when behaviour changes land.

## Direct dependencies — necessity

| Dependency                                | Used for            | Assessment                                             |
| ----------------------------------------- | ------------------- | ------------------------------------------------------ |
| `react`, `react-dom` 19                   | UI                  | Required                                               |
| `leaflet` 1.9.4                           | Map                 | Required (ADR 0003)                                    |
| `leaflet.markercluster` 1.5.3             | Point clustering    | Used unconditionally in the layer effect               |
| `leaflet.heat` 0.2.0                      | Optional heatmap    | Used only for a toggleable layer; correctly code-split |
| `zustand` 5                               | State + persistence | Required                                               |
| `fuse.js` 7 (via `@unimaps/shared`)       | Search index        | Required; isolated in the shared package               |
| `vite` 8, `@vitejs/plugin-react` 6        | Build               | Required                                               |
| `vitest` 4, `@testing-library/*`, `jsdom` | Tests               | Required                                               |
| `eslint` 9 + `typescript-eslint`          | Lint                | Required                                               |
| `typescript` ~6                           | Types               | Required                                               |
| `prettier` 3                              | Formatting          | Required (root only)                                   |

No unused direct dependency and **no duplicate package** was identified: the
lockfile resolves a single version of each major runtime library.

## Licenses

Verified from installed package manifests:

| Package                 | Version | License                                                          |
| ----------------------- | ------- | ---------------------------------------------------------------- |
| `leaflet`               | 1.9.4   | **BSD-2-Clause**                                                 |
| `leaflet.markercluster` | 1.5.3   | **MIT**                                                          |
| `react`, `react-dom`    | 19.3.1  | **MIT**                                                          |
| `zustand`               | 5.1.0   | **MIT**                                                          |
| `leaflet.heat`          | 0.2.0   | **No `license` field in `package.json`**; ships a `LICENSE` file |

`leaflet.heat`’s missing SPDX field is a packaging defect in an old release, not
a copyleft signal; its `LICENSE` file should be read before redistribution.

**Not verified in this pass:** the transitive tree and dev-tooling licenses
(`fuse.js` was not read because its `exports` map blocks `package.json`
resolution from the workspace). Run `pnpm licenses list` and review the output
before any public release.

Project licensing is itself unresolved: all workspace packages are `UNLICENSED`
(ADR 0008), for reasons unrelated to third-party licenses.

## Runtime supply chain (not npm)

| Dependency                   | Pinning                | Risk                                       |
| ---------------------------- | ---------------------- | ------------------------------------------ |
| CARTO raster tiles           | none (public endpoint) | Rate limit/watermark; no key (`UNI-002`)   |
| Leaflet icons on `unpkg.com` | versioned URL          | Third-party runtime dependency (`UNI-004`) |
| Google Fonts                 | none                   | Third-party request, privacy (`UNI-021`)   |
| Base images                  | mutable tags           | Reproducibility (`UNI-016`)                |

## Compatibility notes

- CI runs Node 22; local verification used Node 25.2.1 with `engines >= 20.19`.
  Node 25 ships an experimental global `localStorage` that shadows jsdom's, which
  is why `src/test/setup.ts` installs an in-memory `Storage`. Keep that shim.
- TypeScript 6 with `moduleResolution` from the shared base resolves the
  `exports`-only `@unimaps/shared` correctly; a tool that requires `main` would
  fail (ADR 0005).
- Vite 8 requires Node 20.19+/22.12+ — consistent with `engines`.

## Recommendations

1. Upgrade tooling majors first (`UNI-017`), one PR per tool, running the full
   gate each time.
2. Add a fixture dataset before touching the Leaflet plugins (`UNI-014`).
3. Run `pnpm licenses list` and read `leaflet.heat`’s LICENSE before publishing
   anything.
4. Keep `onlyBuiltDependencies` minimal; review any new entry explicitly.
5. Pin base-image digests (`UNI-016`) and remove the unpkg runtime dependency
   (`UNI-004`).

## Related findings

UNI-002, UNI-004, UNI-016, UNI-017, UNI-021.
