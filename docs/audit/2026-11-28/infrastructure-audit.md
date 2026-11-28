# Infrastructure audit

Scope: Dockerfile, Compose files, nginx configuration, networking, ports,
volumes, health checks, logs, secrets, deployment and CI.

## What was actually executed

| Check                                                 | Result                                               |
| ----------------------------------------------------- | ---------------------------------------------------- |
| `docker compose -f docker-compose.yml config --quiet` | exit 0                                               |
| `… -f docker-compose.dev.yml config --quiet`          | exit 0                                               |
| `… -f docker-compose.prod.yml config --quiet`         | exit 0                                               |
| `docker build --target runner -t unimaps:verify .`    | exit 0                                               |
| `docker run -p 18080:8080`                            | started                                              |
| `GET /healthz`                                        | `200 ok`                                             |
| `GET /` headers                                       | CSP + 4 security headers + `Cache-Control: no-cache` |
| Container identity                                    | `uid=101(nginx) gid=101(nginx)`                      |
| `GET /campus/cafeteria`                               | `200` (SPA fallback)                                 |
| `GET /data/campuses.json`                             | `200 text/html` (missing dataset served as HTML)     |

Docker 29.3.1, image built locally. Not executed: Coolify deploy, TLS, DNS,
external monitoring.

## Image design — good

- Four useful stages (`base`, `deps`, `build`, `dev`, `runner`) with the
  dependency layer keyed on manifests and the lockfile.
- BuildKit cache mount for the pnpm store; no toolchain in the final image.
- `runner` is `nginx-unprivileged`, uid 101, exposes 8080, ships a `HEALTHCHECK`
  and OCI labels.
- `.dockerignore` excludes `.git`, `node_modules`, `dist`, `docs`, `legacy`,
  compose files and env files. (It keeps an exception for
  `apps/app/README.md`, which does not exist — harmless dead rule.)

## Runtime hardening — good

The production override adds `read_only`, a `/tmp` tmpfs, `cap_drop: ALL`,
`no-new-privileges`, CPU/memory limits, log rotation and `restart: always`.
Combined with the non-root image, this is a solid baseline for a static service.

## Findings

### I1 — Missing data is served as `200 text/html` (UNI-001, UNI-003)

`location / { try_files $uri $uri/ /index.html; }` is correct for SPA routes and
wrong for `/data/*`. A missing `campuses.json` returns the app shell with status
200, so:

- the browser's `fetch` resolves successfully and `r.json()` fails with a parse
  error;
- external uptime checks see 200 and report the site healthy;
- operators cannot distinguish “no dataset” from “working”.

Recommendation: add a dedicated location before the fallback:

```nginx
location /data/ {
    include /etc/nginx/snippets/security-headers.conf;
    add_header Cache-Control "no-cache" always;
    try_files $uri =404;
}
```

and handle non-JSON responses in the client.

### I2 — Port binding bypasses the proxy (UNI-024)

The base compose file publishes `${APP_PORT:-8080}:8080` on `0.0.0.0`. Behind a
same-host proxy the mapping should bind loopback (`127.0.0.1:…`) or be removed
entirely in favour of the compose network. Otherwise plain HTTP is exposed
directly whenever the host firewall allows it.

### I3 — Fixed `container_name` blocks scaling

`container_name: unimaps-app` (and `unimaps-app-dev`) prevents running more than
one replica and can collide with another compose project on the same host. The
service is stateless, so scaling is otherwise trivial. Remove `container_name` if
replicas are ever wanted. Informational; no finding ID because nothing is broken
today.

### I4 — No operational monitoring (UNI-015)

`/healthz` proves nginx is alive. It says nothing about the dataset, client
errors, tile failures or TLS expiry. `infrastructure/monitoring/README.md`
acknowledges this and recommends external probes, but none is configured. For a
service whose main failure mode is “client renders empty map”, this is the most
important observability gap.

### I5 — Base images are tag-pinned (UNI-016)

`node:22-alpine` and `nginxinc/nginx-unprivileged:1.27-alpine` can be
re-published by their maintainers. Pin digests and update deliberately (or with a
bot) for reproducible builds.

### I6 — CI cannot run the dataset check it needs (UNI-001, UNI-018)

The `docker` job builds and probes `/healthz` only. Even with a dataset present,
CI would not notice a schema error or a missing place/feature join. A validation
step over `apps/app/public/data` is the missing control (roadmap Phase 0).

### I7 — Duplicated security headers are fragile

nginx does not inherit `add_header` into locations that declare their own, so the
snippet is re-included in `/assets/` and `/`. This is correct today but easy to
break in a future `location` block; a regression test that asserts the headers on
`/` and `/assets/` would catch it.

## Networking and volumes

- One bridge network (`unimaps`), no internal service-to-service traffic.
- **No volumes**, deliberately: the container is immutable and stateless.
- No `client_max_body_size`, no rate limiting — acceptable because the service
  only serves GETs and no uploads exist. Exposure is now the proxy's job.

## Deployment and rollback

- Deployment requires a proxy that terminates TLS; the container never holds
  certificates.
- Rollback is redeploying a previous image tag or commit; there is no data
  migration or volume to restore. Documented in
  `docs/deployment/operations.md`.
- Health depends on a `wget` binary existing in the nginx base (verified working
  in the built image).

## Related findings

UNI-001, UNI-003, UNI-015, UNI-016, UNI-018, UNI-024.
