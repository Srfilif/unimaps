# Docker

## Image stages

`infrastructure/docker/app.Dockerfile` defines four stages:

| Stage    | Base                                      | Purpose                                                 |
| -------- | ----------------------------------------- | ------------------------------------------------------- |
| `base`   | `node:22-alpine` + pnpm                   | Common environment, `CI=true`                           |
| `deps`   | `base`                                    | Copies manifests only, installs with a BuildKit cache   |
| `build`  | `deps`                                    | Copies sources, runs `pnpm --filter @unimaps/app build` |
| `dev`    | `deps`                                    | Runs the Vite dev server on 5173                        |
| `runner` | `nginxinc/nginx-unprivileged:1.27-alpine` | Serves `dist` on 8080                                   |

The runner image:

- runs as uid 101 (nginx user), never root;
- exposes 8080;
- has a `HEALTHCHECK` hitting `/healthz`;
- contains only nginx, the config and the static bundle — no Node, no sources.

## Build

```bash
docker build -f infrastructure/docker/app.Dockerfile --target runner -t unimaps/app:local .
```

or via pnpm:

```bash
pnpm docker:build
```

Build arguments:

| Argument       | Default                  | Purpose                                       |
| -------------- | ------------------------ | --------------------------------------------- |
| `NODE_VERSION` | `22-alpine@sha256:1314…` | Build image reference (tag + manifest digest) |
| `PNPM_VERSION` | `10.18.0`                | pnpm installed in base                        |

## Run

### Production

```bash
cp .env.example .env
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Hardening applied by the prod override:

- `read_only: true` with a 16 MB `tmpfs` at `/tmp`
- `cap_drop: ALL`
- `no-new-privileges:true`
- CPU 1.0 / memory 256 MB limits
- JSON log rotation (10 MB × 3)

The container is stateless: no volumes, no writable filesystem, safe to
restart or replace.

### Development

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Only `apps/app/src`, `apps/app/public`, `index.html`, `vite.config.ts` and
`packages/shared/src` are bind-mounted. `node_modules` stays inside the image so
pnpm symlinks remain valid. `VITE_USE_POLLING=true` makes HMR work on Docker
Desktop.

## Verification

```bash
# Compose syntax
docker compose -f docker-compose.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.dev.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet

# Health
curl -i http://localhost:8080/healthz

# Security headers
curl -sI http://localhost:8080/ | grep -i -E 'content-security|x-frame|permissions'

# SPA fallback
curl -o /dev/null -w '%{http_code}\n' http://localhost:8080/lugar/cafeteria

# Immutable assets
curl -sI http://localhost:8080/assets/<hashed-file>.js | grep -i cache-control
```

## Image size and caching

- Dependencies are installed in their own layer, keyed by the lockfile and
  package manifests, so source edits do not reinstall packages.
- The BuildKit cache mount (`id=pnpm-store`) keeps the pnpm store between
  builds.
- The final image contains no build toolchain.

## Notes

- Base images are pinned to manifest-list **digests** (node and nginx). Update
  version and digest together; a republished tag cannot change the build.
- The dev image runs as root inside the container by default; it is not intended
  for production.
