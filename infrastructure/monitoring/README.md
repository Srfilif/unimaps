# Monitoring

UniMaps currently runs as a single stateless container, so there is no
Prometheus/Grafana stack in this repository. The operational signals available
today are:

| Signal                 | Where                                                               |
| ---------------------- | ------------------------------------------------------------------- |
| Container liveness     | Docker `HEALTHCHECK` → `GET /healthz` (HTTP 200 `ok`)               |
| HTTP access/error logs | `docker compose logs -f app` (json-file driver, 10 MB × 3 rotation) |
| Image/build health     | GitHub Actions `docker` job (build + compose validation)            |

## Recommended external checks

1. **Uptime**: probe `https://<domain>/healthz` every 60 s from an external
   monitor (Uptime Kuma, Better Stack, Coolify health check).
2. **TLS expiry**: alert 14 days before certificate expiry.
3. **Error rate**: forward nginx access logs to the platform log drain and
   alert on 5xx ratio.
4. **Client errors**: the SPA has no telemetry; adding an error reporter is a
   roadmap item (see `docs/audit/2026-11-28/findings.md`).

Do not add a monitoring stack to this repository until there is a second
service or a concrete SLO to satisfy.
