# ADR 0006 — Serve the build with unprivileged nginx, TLS outside the container

- Status: Accepted
- Date: 2026-11-28

## Context

The build output is a static bundle. The repository needs a reference deployment
that works on a VPS and on platforms such as Coolify, without a bespoke server.

The app requires SPA fallback, immutable caching for hashed assets, a health
probe, security headers and a strict CSP that allows the map tiles, marker icons
and fonts.

## Decision

Ship a multi-stage Docker image whose runtime is
`nginxinc/nginx-unprivileged:1.27-alpine`:

- The container listens on **8080** and runs as uid 101, never root.
- `docker-compose.yml` holds the base service; `docker-compose.dev.yml` runs the
  Vite dev server; `docker-compose.prod.yml` hardens the runtime
  (`read_only`, `tmpfs /tmp`, `cap_drop: ALL`, `no-new-privileges`, resource and
  log limits).
- TLS terminates at the platform proxy. The container never holds certificates
  or secrets.
- `/healthz` returns `200 ok` and drives both the Docker `HEALTHCHECK` and the
  platform health check.

## Consequences

- The deployment is stateless and safe to replace; no volumes are required.
- Port 8080 (not 80) must be configured in the proxy/Coolify domain mapping.
- Security headers must be maintained in
  `infrastructure/nginx/security-headers.conf`, including in every location that
  declares its own `add_header` — nginx does not inherit them.
- A read-only root filesystem means nginx may only write to `/tmp`, which is
  provided as tmpfs.
- Base images are pinned to manifest-list digests (update 2026-11-28: `UNI-016`
  fixed). Refresh version and digest deliberately.

## Alternatives considered

- **Root nginx on port 80.** Rejected: needless privilege and a port that
  conflicts with platform proxies.
- **Caddy in-container with automatic TLS.** Rejected: duplicates the platform
  proxy, requires certificate storage in the container and breaks zero-config
  Coolify deployment.
- **Node static server.** Rejected: larger image, no hardened defaults, no need.

## References

- [Docker deployment](../deployment/docker.md)
- [Reverse proxy and TLS](../deployment/reverse-proxy-tls.md)
- [Infrastructure overview](../infrastructure/overview.md)
