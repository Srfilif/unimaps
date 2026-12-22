# UniMaps

Interactive university campus map: find buildings, services and points of
interest, search them, see them on a map and get an approximate walking route.

UniMaps is the consolidated successor of two separate repositories,
`mapauv-react` (student SPA) and `mapauv-back` (early static prototype). Both
were merged into this pnpm monorepo on **2026-11-28**; the original repositories
are preserved untouched as a backup and the prototype lives on under
[`legacy/prototype`](legacy/prototype).

> **Important — no campus data is bundled.** The app is data-driven and ships
> with an empty `public/data/` directory. Until a dataset is supplied the map
> renders empty. The expected file format is documented in
> [`apps/app/public/data/README.md`](apps/app/public/data/README.md) and the
> missing dataset is tracked as a critical finding in the
> [post-migration audit](docs/audit/2026-11-28/).

## Stack

| Layer   | Technology                                                      |
| ------- | --------------------------------------------------------------- |
| UI      | React 19, TypeScript (app shell + store), JS/JSX components     |
| Build   | Vite 8, TypeScript 6                                            |
| Map     | Leaflet 1.9 + markercluster + heat, CARTO Voyager raster tiles  |
| State   | Zustand 5 with `persist` (localStorage)                         |
| Search  | Fuse.js over the campus places index                            |
| Runtime | Static SPA served by unprivileged nginx in Docker               |
| API     | `apps/api` — read-only Node HTTP server over the campus dataset |
| Tooling | pnpm 10 workspace, ESLint 9, Prettier 3, Vitest 4               |

## Repository layout

```
.
├── apps/
│   ├── app/                    # Student SPA (React + Vite + Leaflet)
│   └── api/                    # Read-only campus data API (Node http)
├── packages/
│   ├── shared/                 # @unimaps/shared — types, geo, categories, search
│   ├── eslint-config/          # @unimaps/eslint-config — shared ESLint presets
│   └── typescript-config/      # @unimaps/typescript-config — shared tsconfig bases
├── infrastructure/
│   ├── docker/app.Dockerfile   # deps → build → dev / runner stages
│   ├── nginx/                  # SPA server config + security headers
│   ├── scripts/clean.mjs       # workspace clean
│   └── monitoring/             # monitoring notes (no stack deployed yet)
├── legacy/prototype/           # Original static prototype, untouched, not a workspace package
├── docs/                       # Architecture, development, deployment, decisions, migration, audit
├── docker-compose.yml          # Base service definition
├── docker-compose.dev.yml      # Dev override (Vite + HMR)
├── docker-compose.prod.yml     # Prod override (hardened runtime)
└── .github/workflows/ci.yml    # Quality, Docker and informational audit jobs
```

## Quick start

Requirements: Node.js >= 20.19, pnpm 10 (see `.nvmrc` / `packageManager`).

```bash
pnpm install
pnpm dev          # web + API: http://localhost:5173 and http://127.0.0.1:5174
pnpm dev:web      # only the Vite dev server (5173)
pnpm dev:api      # only the campus data API (5174)
```

Production build and local preview:

```bash
pnpm build
pnpm preview      # http://localhost:4173
```

Full quality gate:

```bash
pnpm verify       # lint + typecheck + test + build + bundle budget
```

Docker:

```bash
pnpm docker:dev   # Vite dev server on http://localhost:5173
pnpm docker:prod  # nginx on http://localhost:8080
```

## Providing campus data

Create `apps/app/public/data/campuses.json` and one directory per campus under
`apps/app/public/data/campuses/<id>/` containing `geo.json` and `places.json`.
The complete contract, including coordinate order and category keys, is in
[`apps/app/public/data/README.md`](apps/app/public/data/README.md). The API
reads those same files and serves them under `/api`.

## Documentation

- [Architecture](docs/architecture/overview.md)
- [Development](docs/development/getting-started.md)
- [Deployment](docs/deployment/overview.md)
- [Infrastructure](docs/infrastructure/overview.md)
- [Architecture decisions](docs/decisions/README.md)
- [Migration report](docs/migration/README.md)
- [Post-migration audit (2026-11-28)](docs/audit/2026-11-28/README.md)
- [Remediation log](docs/audit/2026-11-28/remediation-log.md)
- [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md)

## Status

The migration is complete and verified (`lint`, `typecheck`, **54 tests**, build,
bundle budget, Docker builds and runtime checks). A follow-up remediation pass
then closed the highest-risk findings from the audit: runtime data validation
with a persistent error panel, MultiPolygon centroids, HTML escaping, an error
boundary, keyboard/ARIA accessibility, vendored marker icons, loopback port
binding, O(1) layer rendering with per-category groups, `useShallow` selectors,
`?sede=` URL state, iOS compass permission, and base-image digests.

Two things still block a production launch and cannot be solved in the
repository: a real **campus dataset** (UNI-001) and the **tile provider quota**
(UNI-002). The open items and their evidence are tracked in the
[remediation log](docs/audit/2026-11-28/remediation-log.md). No feature was
rewritten and no campus data was invented.

## License

`UNLICENSED` for now — see [the licensing decision](docs/decisions/0008-licensing-pending.md).
The legacy prototype retains its original CC0 `LICENSE` file.
