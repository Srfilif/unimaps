# Migration report

- Execution date: **2026-11-28**
- Scope: repository consolidation, rebranding to UniMaps, monorepo migration,
  workspace/tooling setup, Docker and CI, documentation.
- What did **not** happen: no feature was rewritten, no map provider was
  changed, no coordinate system was converted, and no campus data was invented.

## 1. Starting point

Two repositories, both inherited without changes:

| Repository     | Contents                                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `mapauv-react` | React 19 + Vite SPA: Leaflet map, marker clustering, heatmap, Fuse.js search, Zustand store, JSX UI                         |
| `mapauv-back`  | Static prototype: `index.html`, `map.js`, `routing.js`, `search.js`, `ui.js`, `style.css`, `sw.js`, empty `campus1.geojson` |

Shared concepts (coordinates, categories, search, distance formatting) existed
in both, duplicated. There was no shared package, no single CI pipeline, no
Docker image and no operational documentation.

Both source repositories are preserved untouched as a backup; the prototype is
also copied into this repository under `legacy/prototype/`.

## 2. Before / after

### Before (conceptual)

```
mapauv-react/                 mapauv-back/
├── src/                      ├── index.html
│   ├── components/*.jsx      ├── map.js
│   ├── hooks/*.js            ├── routing.js
│   ├── store/useStore.ts     ├── search.js
│   └── lib helpers (mixed)   ├── ui.js
├── public/                   ├── style.css
├── index.html                ├── sw.js
├── vite.config.ts            ├── geojson-handler.js
└── package.json              ├── campus1.geojson (0 bytes)
                              └── LICENSE (CC0)
```

### After

```
unimaps/
├── apps/
│   └── app/                    # the only deployable application
│       ├── src/{components,hooks,store,styles,test}
│       ├── public/data/        # data contract, no dataset
│       └── vite|vitest|tsconfig|eslint configs
├── packages/
│   ├── shared/                 # types, geo, categories, search (+ tests)
│   ├── eslint-config/          # base, react, node presets
│   └── typescript-config/      # base, node, react-app tsconfig bases
├── infrastructure/
│   ├── docker/app.Dockerfile   # base → deps → build → dev / runner
│   ├── nginx/                  # SPA server + security headers
│   ├── scripts/clean.mjs
│   └── monitoring/README.md
├── legacy/prototype/           # preserved prototype, not a workspace package
├── docs/{architecture,development,deployment,infrastructure,decisions,migration,audit}
├── .github/workflows/ci.yml
├── docker-compose{,.dev,.prod}.yml
├── pnpm-workspace.yaml / pnpm-lock.yaml
└── package.json
```

Full tree: [repository layout](../../README.md#repository-layout).

## 3. File movements

| From (original)                        | To (this repository)                                   | Notes                                    |
| -------------------------------------- | ------------------------------------------------------ | ---------------------------------------- |
| `mapauv-react/src/*`                   | `apps/app/src/*`                                       | Imports rewritten to `@unimaps/shared`   |
| `mapauv-react/public/*`                | `apps/app/public/*`                                    | `/data/README.md` documents the contract |
| `mapauv-react/index.html`              | `apps/app/index.html`                                  | Branding updated, `lang="es"` kept       |
| `mapauv-react/vite.config.ts`          | `apps/app/vite.config.ts`                              | Polling flag for Docker added            |
| `mapauv-react` tsconfig/eslint configs | `apps/app/tsconfig*.json`, `apps/app/eslint.config.js` | Now extend shared presets                |
| Geo/category/search helpers (in-app)   | `packages/shared/src/{geo,categories,search,types}.ts` | Logic extracted, not rewritten           |
| `mapauv-back/*`                        | `legacy/prototype/*`                                   | Verbatim, including CC0 `LICENSE`        |
| — (new)                                | `infrastructure/*`, `docker-compose*.yml`              | New deployment layer                     |
| — (new)                                | `.github/workflows/ci.yml`                             | New pipeline                             |

## 4. Rebranding

Every user-visible and package-level identifier moved to **UniMaps**:

| Surface                   | Before                 | After                                      |
| ------------------------- | ---------------------- | ------------------------------------------ |
| Root/npm package names    | `mapauv` / unspecified | `unimaps`, `@unimaps/*`                    |
| Page title / meta         | mapauv campus map      | `UniMaps — Mapa Universitario Interactivo` |
| Header brand              | —                      | `UniMaps`                                  |
| Store persistence key     | `campusmap-storage`    | `unimaps-storage`                          |
| Welcome popup session key | —                      | `unimaps-welcome`                          |
| Docker image / container  | —                      | `unimaps/app`, `unimaps-app`               |
| Compose project / network | —                      | `unimaps`                                  |
| CI artifact               | —                      | `unimaps-dist`                             |
| Docker build args / env   | —                      | `UNIMAPS_VERSION`                          |

**Backward compatibility:** `useStore` reads the legacy
`campusmap-storage` key once and copies it to `unimaps-storage`, so existing
favourites, theme, layer preferences and search history survive the rebrand.
The persisted shape is unchanged (`version: 1`, same four fields), and the
migrate function accepts old payloads as-is.

Deep links (`?lugar=<placeId>`), `/data/...` paths, category keys
(`academico`, `comida`, …) and the GeoJSON coordinate order were **not**
changed, because they are data contracts rather than branding.

## 5. Workspace configuration

- `pnpm-workspace.yaml` includes `apps/*` and `packages/*` — `legacy/` is not a
  package.
- `package.json` pins `packageManager: pnpm@10.18.0`, `node >=20.19`, and exposes
  root scripts that call real workspace scripts (`dev`, `build`, `lint`,
  `typecheck`, `test`, `format`, `clean`, `verify`, `docker:*`).
- `onlyBuiltDependencies: [esbuild]` records the single lifecycle script pnpm 10
  is allowed to run.
- `.npmrc` keeps pnpm strict and disables update notifiers.
- `packages/shared`, `packages/eslint-config` and `packages/typescript-config`
  are `private` workspace packages consumed by name.

No `packages/ui` or `packages/map` was created: there is only one client, so
extracting UI or map components would add indirection without a second
consumer. The map stays in `apps/app/src/hooks/useLeafletMap.js`; only the pure
geo helpers moved to `@unimaps/shared`.

## 6. Docker and infrastructure

- New multi-stage `infrastructure/docker/app.Dockerfile`
  (`base → deps → build`, plus `dev` and `runner`).
- New nginx configuration with SPA fallback, `/healthz`, immutable asset caching,
  `no-cache` on `index.html`, dotfile denial and a CSP scoped to CARTO, unpkg and
  Google Fonts.
- `docker-compose.yml` (base) + `.dev.yml` (Vite, bind-mounted sources) +
  `.prod.yml` (`read_only`, `tmpfs`, `cap_drop: ALL`, `no-new-privileges`,
  CPU/memory and log limits).
- `.dockerignore` excludes `node_modules`, `dist`, `docs`, `legacy`, `.git`,
  compose files and env files so the build context stays small and
  secret-free.
- `.env.example` documents the only variables: compose project name, ports,
  image tag, timezone. The application needs no secrets.

## 7. CI

`.github/workflows/ci.yml` replaced no existing pipeline (there was none):

- `quality`: pnpm install `--frozen-lockfile`, `format:check`, `lint`,
  `typecheck`, `test`, `build`, upload `apps/app/dist`.
- `docker`: validate all three compose combinations, build the runner target,
  start the container and poll `/healthz`.
- `dependency-audit`: `pnpm audit` at `moderate`, informational
  (`continue-on-error: true`) while upstream advisories are triaged.

No CI result is claimed here that was not executed locally — see §9.

## 8. Environment and compatibility

| Concern                | Result                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| Secrets in repository  | None. `.env` is git-ignored; only `.env.example` is tracked.                                 |
| Env var breakage       | No application env vars existed before; only compose-level ones were added.                  |
| Map API keys           | None required today; CARTO public tiles are used without a key (audit `UNI-002`).            |
| Frontend/backend split | Not applicable — no backend exists.                                                          |
| Data contract          | Unchanged: `campuses.json` → `campuses/<id>/geo.json` + `places.json`, GeoJSON `[lng, lat]`. |
| Persisted client state | Migrated transparently from `campusmap-storage`.                                             |
| Deep links             | `?lugar=<id>` preserved, including the one-shot resolution race fix.                         |

## 9. Verification results

Executed on the migrated tree on 2026-11-28 (Windows, Node 25.2.1, pnpm 10.18.0,
Docker 29.3.1). Commands run from the repository root.

| #   | Command                                                                                    | Result                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `pnpm install --frozen-lockfile`                                                           | **Pass** — lockfile up to date, 5 workspace projects, no changes                                                                                                                                 |
| 2   | `pnpm format:check`                                                                        | **Failed initially** — 12 files were not Prettier-formatted. Fixed with `pnpm format`; re-run passes (see §10)                                                                                   |
| 3   | `pnpm lint`                                                                                | **Pass** — all packages                                                                                                                                                                          |
| 4   | `pnpm typecheck`                                                                           | **Pass** — `@unimaps/app` (app + node configs), `@unimaps/shared`                                                                                                                                |
| 5   | `pnpm test`                                                                                | **Pass** — 30 tests: 23 in `@unimaps/shared`, 7 in `@unimaps/app`                                                                                                                                |
| 6   | `pnpm build`                                                                               | **Pass** — 43 modules, `index.js` 474 KB (144.66 KB gzip), `index.css` 20.09 KB (7.73 KB gzip), `leaflet-heat.js` 4.84 KB                                                                        |
| 7   | `pnpm verify`                                                                              | **Pass** — lint + typecheck + test + build, exit 0                                                                                                                                               |
| 8   | `docker compose -f docker-compose.yml config --quiet`                                      | **Pass**                                                                                                                                                                                         |
| 9   | `… -f docker-compose.dev.yml config --quiet`                                               | **Pass**                                                                                                                                                                                         |
| 10  | `… -f docker-compose.prod.yml config --quiet`                                              | **Pass**                                                                                                                                                                                         |
| 11  | `docker build -f infrastructure/docker/app.Dockerfile --target runner -t unimaps:verify .` | **Pass**                                                                                                                                                                                         |
| 12  | `docker run … -p 18080:8080` + `GET /healthz`                                              | **Pass** — `200 ok`                                                                                                                                                                              |
| 13  | Container identity                                                                         | **Pass** — `uid=101(nginx) gid=101(nginx)`                                                                                                                                                       |
| 14  | `GET /` response headers                                                                   | **Pass** — CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-cache`                                                            |
| 15  | `GET /campus/cafeteria` (SPA fallback)                                                     | **Pass** — `200`                                                                                                                                                                                 |
| 16  | `GET /data/campuses.json`                                                                  | **Expected failure, confirmed** — `200 text/html` because the dataset does not exist and the SPA fallback serves `index.html`; the client's `r.json()` then rejects (audit `UNI-001`, `UNI-003`) |
| 17  | `pnpm audit --audit-level moderate`                                                        | **Pass** — no known vulnerabilities reported                                                                                                                                                     |
| 18  | `pnpm outdated -r`                                                                         | **Reported** — 8 packages behind latest (audit `UNI-017`)                                                                                                                                        |

### Not verified

- **Rendering with real campus data** — no dataset exists (`campus1.geojson` in
  the prototype is 0 bytes, `apps/app/public/data/` contains only its README).
  Markers, polygons, heatmap, routing and search were therefore not exercised
  against real coordinates in this verification.
- **Mobile behaviour** — geolocation, compass orientation and touch interactions
  were not tested on a device.
- **Deployment platform** — the Coolify flow was not executed (no Coolify
  instance); only the compose configuration and container runtime were verified.
- **DNS/TLS** — terminated outside this repository, not exercised.

These are limitations of the environment, not passing checks.

## 10. Documentation drift fixed during this pass

The migration had already produced the architecture/development/deployment
documents but left four referenced sections unwritten (empty directories):
`docs/decisions/`, `docs/migration/`, `docs/infrastructure/` and
`docs/audit/2026-11-28/`. They are now written, so every link in the README and
in the docs resolves.

Two documentation claims were corrected to match the code:

- `docs/development/scripts.md` listed a `build` script for
  `@unimaps/shared` that does not exist in `packages/shared/package.json`.
- `docs/development/testing.md` listed per-suite test counts (9/7/7) that did not
  match the actual suites (10/4/9 = 23). It now states the real numbers.

`.env.example` also began with a stray `[TEMPLATE]` line that was not a valid
compose variable; it was removed.

## 11. Rollback strategy

The migration is a set of file moves plus new files, and the product is a
stateless static bundle.

1. **Runtime rollback:** redeploy the previous image tag
   (`UNIMAPS_VERSION=<previous>`); no data migration is involved.
2. **Source rollback:** the original repositories are preserved untouched; check
   out their last commits and redeploy from there if the monorepo must be
   abandoned.
3. **Client state:** the old key (`campusmap-storage`) is still readable by the
   legacy bundle because this migration never deleted it — it is only copied
   forward.
4. **Do not** roll back by deleting `unimaps-storage` in production users'
   browsers; the shim is one-way by design.

## 12. Preserved legacy code

`legacy/prototype/` is intentionally not built, linted, formatted or copied into
the image. See [ADR 0007](../decisions/0007-legacy-prototype-preserved.md).

## 13. Remaining work

The migration is structurally complete. The inherited functional and security
gaps are catalogued, evidenced and prioritised in the
[post-migration audit](../audit/2026-11-28/README.md); the delivery order is in
the [remediation roadmap](../audit/2026-11-28/remediation-roadmap.md). No
finding was silently fixed as part of the migration.
