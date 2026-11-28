# Deployment overview

## Artifact

`pnpm build` produces a static bundle in `apps/app/dist`:

```
dist/
├── index.html
├── assets/index-<hash>.js
├── assets/index-<hash>.css
├── assets/leaflet-heat-<hash>.js
├── data/            # operator-provided campus files (not in git)
└── favicon.svg
```

Any static host works. This repository ships a hardened nginx container as the
reference deployment.

## Reference deployment

```
Client ──HTTPS──► Platform proxy (Coolify / Caddy / Traefik)
                        │
                        ▼
              unimaps-app :8080 (nginx-unprivileged)
                        │
                        ├── /            SPA, no-cache
                        ├── /assets/*    immutable, 1 year
                        ├── /data/*      campus data
                        └── /healthz     200 "ok"
```

- The container listens on **8080** because it runs as a non-root user.
- TLS is always terminated by the platform proxy; the container serves HTTP.
- No secrets are required by the application. Environment variables only
  configure ports, timezone and image tag.
- Campus data is mounted or copied into `/usr/share/nginx/html/data` at build or
  deploy time. It is **not** part of the repository.

## Compose files

| File                      | Purpose                                            |
| ------------------------- | -------------------------------------------------- |
| `docker-compose.yml`      | Base service, port mapping, healthcheck, network   |
| `docker-compose.dev.yml`  | Vite dev server with source mounts and HMR polling |
| `docker-compose.prod.yml` | Read-only rootfs, dropped capabilities, log limits |

Always combine the base file with exactly one override:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

## First deployment checklist

1. Copy `.env.example` to `.env` and set `APP_PORT` (or let the platform inject
   the port) and `TZ`.
2. Provide campus data under `apps/app/public/data/` before building, or mount
   it into the container at `/usr/share/nginx/html/data`.
3. Build and start the stack.
4. Verify `GET /healthz` returns `ok`.
5. Verify the SPA loads, assets are cached and `/data/campuses.json` returns
   JSON (not `index.html`).
6. Point the platform domain at container port **8080** and enable TLS.

## Platform guides

- [Docker](docker.md)
- [Coolify](coolify.md)
- [Environment variables](environment.md)
- [Reverse proxy and TLS](reverse-proxy-tls.md)
- [Operations](operations.md)
