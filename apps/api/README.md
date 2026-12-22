# `@unimaps/api`

Minimal read-only HTTP API for the campus dataset. It is an auxiliary service
for local development and tooling: the production container still serves the
static bundle and `apps/app/public/data`, not this API.

## Run

```bash
pnpm dev:api   # tsx watch, http://127.0.0.1:5174
pnpm dev       # web (5173) + API (5174) together
```

The web dev server proxies `/api` to the API, so both are reachable from
`http://localhost:5173` with no CORS setup.

## Endpoints

| Method     | Path                       | Returns                           |
| ---------- | -------------------------- | --------------------------------- |
| `GET/HEAD` | `/health`                  | `{ "status": "ok", "uptime": n }` |
| `GET/HEAD` | `/api/campuses`            | `campuses.json`                   |
| `GET/HEAD` | `/api/campuses/:id/places` | `campuses/<id>/places.json`       |
| `GET/HEAD` | `/api/campuses/:id/geo`    | `campuses/<id>/geo.json`          |

Unknown paths, unknown campuses and missing files return `404` with
`{ "error": "..." }`. Unsupported methods return `405` with an `Allow` header.

## Configuration

| Variable           | Default                | Purpose                          |
| ------------------ | ---------------------- | -------------------------------- |
| `API_PORT`         | `5174`                 | Listening port (`0` = ephemeral) |
| `API_HOST`         | `127.0.0.1`            | Bind interface                   |
| `UNIMAPS_DATA_DIR` | `apps/app/public/data` | Dataset directory                |

The dataset layout is documented in
[`apps/app/public/data/README.md`](../app/public/data/README.md). Without a
dataset the API answers `404` for campus routes, mirroring the empty web map.

## Build

```bash
pnpm --filter @unimaps/api build   # → apps/api/dist
pnpm --filter @unimaps/api start   # node dist/server.js
```
