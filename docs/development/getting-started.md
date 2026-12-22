# Getting started

## Prerequisites

| Tool    | Version                 | Notes                          |
| ------- | ----------------------- | ------------------------------ |
| Node.js | >= 20.19 (`.nvmrc`: 22) | Node 22 LTS is the CI baseline |
| pnpm    | 10.18.0                 | Declared via `packageManager`  |
| Docker  | 24+ with Compose v2     | Only for container workflows   |

`corepack enable` will install the pinned pnpm version automatically.

## Install

```bash
git clone <repository-url> unimaps
cd unimaps
pnpm install
```

The lockfile is committed; CI uses `--frozen-lockfile`.

## Run the app

```bash
pnpm dev        # web + API
pnpm dev:web    # only the Vite dev server
pnpm dev:api    # only the campus data API
```

- Vite dev server: <http://localhost:5173>
- API: <http://127.0.0.1:5174> (proxied as `/api` from the Vite dev server)
- HMR is enabled; the port is strict, so free 5173 first.

The API is a read-only auxiliary service: it serves the same
`apps/app/public/data` files the static build uses. See
[`apps/api/README.md`](../../apps/api/README.md) for endpoints and environment
variables. `API_PORT` / `API_HOST` / `UNIMAPS_DATA_DIR` configure it;
`API_PROXY_TARGET` points the Vite proxy elsewhere.

Without a dataset under `apps/app/public/data/` the map loads but stays empty
and a transient "Error cargando sedes" toast appears. Provide data as described
in [`apps/app/public/data/README.md`](../../apps/app/public/data/README.md).

## Build and preview

```bash
pnpm build     # type-check + Vite production build → apps/app/dist
pnpm preview   # serve dist on http://localhost:4173
```

## Quality gate

```bash
pnpm format        # write formatting
pnpm format:check  # verify formatting (CI)
pnpm lint          # ESLint across packages
pnpm typecheck     # tsc --noEmit across packages
pnpm test          # Vitest run
pnpm verify        # lint + typecheck + test + build + bundle budget
```

## Docker workflows

```bash
pnpm docker:dev    # Vite dev server in a container, port 5173
pnpm docker:prod   # nginx + static build, port 8080 (detached)
pnpm docker:down   # stop the production stack
pnpm docker:config # validate compose configuration
pnpm docker:logs   # follow container logs
```

Ports and timezone are configurable through `.env` (copy `.env.example`).

## Cleaning

```bash
pnpm clean   # removes node_modules, dist and coverage directories
```

## Troubleshooting

### `pnpm install` fails on a stale lockfile

The old repositories used npm with an out-of-sync `package-lock.json`. This
monorepo uses pnpm exclusively; delete any leftover `package-lock.json` and run
`pnpm install` again.

### Docker commands fail with "cannot connect to the Docker daemon"

Start Docker Desktop. On Windows the `com.docker.service` service must be
running; starting the desktop app is usually enough.

### Tests fail with `localStorage` errors on Node 25

Node 25 exposes an experimental `localStorage` global that shadows jsdom's.
`src/test/setup.ts` installs an in-memory `Storage` implementation to keep tests
deterministic. Do not remove it.

### HMR does not react inside Docker

The dev compose override sets `VITE_USE_POLLING=true` and mounts only source
directories. Bind-mounting the host `node_modules` would break pnpm symlinks.

### Port already in use

Both Vite configs use `strictPort`. Stop the previous process or change
`APP_DEV_PORT` / `APP_PORT` for containers.

## Where to go next

- [Scripts reference](scripts.md)
- [Testing](testing.md)
- [Code style](code-style.md)
- [Deployment](../deployment/overview.md)
