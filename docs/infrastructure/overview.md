# Infrastructure overview

UniMaps runs as a **single stateless container** serving a static bundle. There
is no database, queue, worker, cache or object storage in this repository.

```
Internet
   │  HTTPS (proxy)
   ▼
Platform reverse proxy (Coolify / Traefik / Caddy / nginx)
   │  HTTP, container port 8080
   ▼
unimaps-app  (nginx-unprivileged, uid 101)
   ├── /usr/share/nginx/html       ← apps/app/dist baked into the image
   ├── /etc/nginx/conf.d           ← infrastructure/nginx/app.conf
   └── /tmp                        ← tmpfs (read-only rootfs)
```

## Services

| Service     | Image                                                        | Container         | Purpose                               |
| ----------- | ------------------------------------------------------------ | ----------------- | ------------------------------------- |
| `app`       | built from `infrastructure/docker/app.Dockerfile` (`runner`) | `unimaps-app`     | Serves the SPA, `/data/*`, `/healthz` |
| `app` (dev) | same Dockerfile, `dev` target                                | `unimaps-app-dev` | Vite dev server with HMR on 5173      |

Development and production use the same base file with different overrides —
never both at once.

## Ports

| Port                                          | Where                | Notes                                                  |
| --------------------------------------------- | -------------------- | ------------------------------------------------------ |
| `8080`                                        | container (`runner`) | nginx unprivileged; the only port exposed by the image |
| `${APP_BIND_IP:-127.0.0.1}:${APP_PORT:-8080}` | host (production)    | Published by `docker-compose.yml`; loopback by default |
| `5173`                                        | container (`dev`)    | Vite; published as `${APP_DEV_PORT:-5173}`             |
| `18080` / etc.                                | host                 | Only if you override `APP_PORT` for a local smoke test |

TLS is **not** handled in the container. The proxy maps `443 → 8080`.

## Networks

One bridge network, `unimaps`, created by `docker-compose.yml`. A single service
needs no internal DNS, but the named network keeps the stack isolated from other
compose projects on the same host and gives the proxy a stable target.

## Volumes

**None for production.** The image is immutable and the filesystem is read-only;
nginx writes only to a 16 MB `/tmp` tmpfs. This is deliberate: no persistent
storage means no backup, restore or data-loss procedure for the application
itself.

Campus data is the one piece of state the product needs, and it is an operator
input, not runtime state:

- **Baked in:** place files under `apps/app/public/data/` before building, so
  they end up in the image at `/usr/share/nginx/html/data`.
- **Mounted:** add a read-only bind mount to `/usr/share/nginx/html/data`
  (compatible with `read_only: true` because the mount is itself read-only).

Back up the dataset wherever it is authored (repository, CI variable, or the
host path you mount) — not the container.

## Image build

| Stage    | Base                                               | Contents                                                                                 |
| -------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `base`   | `node:22-alpine` pinned by digest (+ pnpm 10.18.0) | Shared build environment, `CI=true`                                                      |
| `deps`   | `base`                                             | Manifests only + `pnpm install --frozen-lockfile` with a BuildKit pnpm-store cache mount |
| `build`  | `deps`                                             | Sources + `pnpm --filter @unimaps/app build` (type-check + Vite build)                   |
| `dev`    | `deps`                                             | Sources + Vite dev server on 5173                                                        |
| `runner` | `nginxinc/nginx-unprivileged:1.27-alpine`          | nginx config, security headers, `dist` only — no Node, no sources                        |

The dependency layer is keyed on `package.json` files and `pnpm-lock.yaml`, so
source edits do not reinstall packages.

## Runtime hardening (production override)

| Control              | Setting                                              |
| -------------------- | ---------------------------------------------------- |
| User                 | `uid 101 (nginx)`, never root                        |
| Root filesystem      | `read_only: true`                                    |
| Writable path        | `/tmp` tmpfs, 16 MB, mode `1777`                     |
| Capabilities         | `cap_drop: ALL`                                      |
| Privilege escalation | `no-new-privileges:true`                             |
| Resources            | `cpus: 1.0`, `memory: 256M`                          |
| Logs                 | json-file, `max-size: 10m`, `max-file: 3`            |
| Restart policy       | `always`                                             |
| Health               | `wget -qO- http://127.0.0.1:8080/healthz` every 30 s |

The `dev` target does **not** apply these controls; it is a development tool, not
a deployment target.

## Health checks

`GET /healthz` → `200 ok` (plain text, no access log). It is defined in three
places that must stay consistent: the Dockerfile `HEALTHCHECK`, the compose
`healthcheck`, and the nginx `location = /healthz`. The CI pipeline polls the
same path after starting the image.

## External dependencies

| Dependency                                  | Direction        | Failure mode                |
| ------------------------------------------- | ---------------- | --------------------------- |
| `*.basemaps.cartocdn.com`                   | browser → CARTO  | Grey map / watermark        |
| `unpkg.com`                                 | browser → CDN    | Broken default marker icons |
| `fonts.googleapis.com`, `fonts.gstatic.com` | browser → Google | System font fallback        |
| Docker Hub / registry                       | host at deploy   | Cannot build or pull        |

All four are allowed by the CSP. There is no server-side outbound traffic.

## Scripts

| Script                       | Location                           | Purpose                                                      |
| ---------------------------- | ---------------------------------- | ------------------------------------------------------------ |
| `clean.mjs`                  | `infrastructure/scripts/clean.mjs` | Cross-platform removal of `node_modules`, `dist`, `coverage` |
| `docker:build`               | root `package.json`                | Builds the runner target locally                             |
| `docker:dev` / `docker:prod` | root `package.json`                | Compose base + override                                      |
| `docker:config`              | root `package.json`                | Validates production compose                                 |
| `docker:logs`                | root `package.json`                | Follows production logs                                      |

## Operability

- **Deploy:** build the image, start base + prod override, wait for `healthy`,
  then verify `/healthz`, `/`, `/data/campuses.json` and the asset cache headers.
- **Update:** replace the container; the proxy keeps serving during the swap if
  it supports graceful replacement.
- **Scale:** the service is stateless, so replicas are safe, but a single small
  container is enough for a campus map. Scale the proxy/CDN before the app.
- **Monitor:** external uptime probe on `/healthz`, TLS expiry, 5xx rate from the
  platform log drain. The app emits no client telemetry (audit `UNI-015`).
- **Incident:** `docker compose logs --tail=200 app`; if nginx is healthy but the
  page is blank, check `/data/` (audit `UNI-001`).

## Known limitations

- Base images are pinned to manifest-list digests (`UNI-016` fixed); refresh
  them deliberately.
- No monitoring stack is deployed; the available signals and recommended
  external probes are listed in `infrastructure/monitoring/README.md`.
- The dev container runs as root internally and is not production-safe.
- Missing campus data is served as `index.html` with `200`, not `404`, so
  monitoring cannot distinguish "no dataset" from "healthy" (`UNI-001`).

## Related

- [Docker](../deployment/docker.md)
- [Reverse proxy and TLS](../deployment/reverse-proxy-tls.md)
- [Operations](../deployment/operations.md)
- [ADR 0006 — nginx-unprivileged runtime](../decisions/0006-nginx-unprivileged-runtime.md)
