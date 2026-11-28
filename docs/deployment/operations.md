# Operations

Runbooks for the single UniMaps container. All commands assume the repository
root and the base + prod compose files.

## Deploy

```bash
git pull
cp .env.example .env        # first time only; adjust APP_PORT/TZ
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
```

Success criteria:

1. `ps` shows `healthy` (not merely `running`).
2. `GET /healthz` returns `200 ok`.
3. `GET /` returns the SPA with the CSP header.
4. `GET /data/campuses.json` returns **JSON** when a dataset is deployed.

A missing dataset now returns `404` from the dedicated `/data/` location (not
the app shell), and the client shows a persistent error panel with a retry
button and the failing paths. Monitoring that only checks `/healthz` will still
report the site as healthy, so probe `/data/campuses.json` as well (accept
`404` only while intentionally running without data).

## Verify a deployment

```bash
BASE=https://unimaps.example.edu
curl -fsS  $BASE/healthz
curl -sI   $BASE/ | grep -iE 'content-security|x-frame|permissions|cache-control'
curl -s    $BASE/data/campuses.json | head -c 200
curl -s -o /dev/null -w '%{http_code}\n' "$BASE/?lugar=cafeteria"
curl -sI   $BASE/assets/<hashed>.js | grep -i cache-control
```

Manual checks that cannot be scripted: tiles render, markers appear, clustering
works at low zoom, search returns results, a route draws, geolocation prompts,
and the layout holds on a phone.

## Logs

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f --tail=100 app
docker inspect --format '{{json .State.Health}}' unimaps-app | jq
```

Logs are rotated by Docker (10 MB × 3). nginx writes access and error logs to the
container's stdout/stderr; there is no log file inside the read-only filesystem.

## Update campus data

**Baked-in dataset (default):**

1. Update `apps/app/public/data/` in the source repository.
2. Rebuild and redeploy the image.
3. Verify `/data/campuses.json` returns JSON and spot-check one place.

**Mounted dataset:**

1. Update the host directory mounted at `/usr/share/nginx/html/data`.
2. No rebuild needed; the change is served immediately (mount is read-only to
   the container, not to the host).
3. Browsers may cache data briefly (`no-cache` means revalidate, not "never
   store"), so a hard refresh may be needed.

Invalid data does not crash the server: the client fails soft to an empty map.

## Rollback

The container is stateless, so rollback is a redeploy:

```bash
# Previous image tag built by CI or by hand
UNIMAPS_VERSION=previous docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

Or check out the previous commit and rebuild. No database or volume state is
involved, and client localStorage is untouched (the `campusmap-storage` shim is
read-only and one-way).

## Restart / stop

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml restart app
docker compose -f docker-compose.yml -f docker-compose.prod.yml down
```

`down` removes the container and network; it never deletes data, because there
are no volumes.

## Health and uptime

- External probe: `GET /healthz` every 60 s, alert after 3 failures.
- TLS: alert 14 days before expiry (a stale certificate breaks geolocation).
- 5xx: alert on the platform log drain / proxy metrics.
- There is no application telemetry today (`UNI-015`); client-side failures are
  invisible unless a user reports them.

## Capacity

| Resource  | Limit  | Reality                                                              |
| --------- | ------ | -------------------------------------------------------------------- |
| CPU       | 1.0    | Static file serving; well under 1% at campus scale                   |
| Memory    | 256 MB | nginx needs a few MB                                                 |
| Bandwidth | —      | The bundle is ~145 KB gzip plus cached assets; tiles are third-party |
| Storage   | none   | Immutable image, no volumes                                          |

Scale the CDN/proxy before the container. Replicas are safe (stateless), but a
single instance is appropriate.

## Troubleshooting matrix

| Symptom                     | Check                      | Likely cause                                                                        |
| --------------------------- | -------------------------- | ----------------------------------------------------------------------------------- |
| 502 from proxy              | `docker ps`, port mapping  | Container down or proxy points at a port other than 8080                            |
| Blank page with error panel | `curl /data/campuses.json` | Dataset missing or invalid → `404` or validation errors in the panel                |
| Watermarked / grey tiles    | CSP `img-src`, network tab | CARTO public tile rate limit (`UNI-002`) or blocked origin                          |
| Broken marker icons         | Network to `unpkg.com`     | CSP or network blocking the icon CDN                                                |
| Container restarts          | `docker inspect`, events   | Missing `/tmp` tmpfs with `read_only: true`, or OOM at 256 MB                       |
| Old assets after deploy     | `Cache-Control` of `/`     | Proxy/CDN caching `index.html`                                                      |
| Geolocation does nothing    | URL scheme, permissions    | Not HTTPS, or permission denied at OS level                                         |
| Compass stuck north         | Device/OS                  | No `deviceorientation` events; iOS needs an explicit permission gesture (`UNI-011`) |

## Backups

Nothing in the container needs backing up. Back up:

1. the campus dataset (source repository or host mount),
2. `.env` configuration (ports, timezone, image tag),
3. the TLS certificates at the proxy (renewable, but usually easier to keep).

## Related

- [Docker](docker.md)
- [Coolify](coolify.md)
- [Reverse proxy and TLS](reverse-proxy-tls.md)
- [Infrastructure overview](../infrastructure/overview.md)
