# Coolify deployment

Coolify can deploy UniMaps as a Docker Compose application from this repository.
No database, volume or persistent storage is required.

## Prerequisites

- A server with Coolify installed and a configured proxy (Traefik or Caddy).
- This repository pushed to a Git provider Coolify can reach.
- A domain or subdomain pointing to the server.

## Create the resource

1. **Project → New resource → Docker Compose** (or "Public/Private
   Repository" with the Compose build pack).
2. Select the repository and the branch to deploy (typically `main`).
3. Set **Compose file location** to `docker-compose.yml`.
4. Add `docker-compose.prod.yml` as the compose override (Coolify supports
   multiple compose files; combine base + prod).
5. Set the **base directory** to `/` (the repository root).

## Environment variables

In the resource's _Environment Variables_ tab:

| Variable          | Value                 | Notes                                                                                                      |
| ----------------- | --------------------- | ---------------------------------------------------------------------------------------------------------- |
| `APP_BIND_IP`     | `127.0.0.1`           | Keep loopback when the proxy runs on the host; use `0.0.0.0` only if Coolify's proxy cannot reach loopback |
| `APP_PORT`        | `8080`                | Host-side port inside the compose net                                                                      |
| `UNIMAPS_VERSION` | `production`          | Image tag                                                                                                  |
| `TZ`              | e.g. `America/Bogota` | Container timezone                                                                                         |

Do **not** set `APP_DEV_PORT` in production. Never commit a `.env` file.

## Domain and port

- Create a domain for the service.
- Point it to the `app` service and **container port 8080**.
- Enable "HTTPS" so Coolify's proxy obtains and renews the certificate.
- The container speaks plain HTTP; do not enable TLS termination inside it.

## Health check

Coolify reads the compose healthcheck automatically. If you configure a
separate health check, use:

```
GET /healthz   → 200 "ok"
```

The same path is used by the Docker `HEALTHCHECK`, so a healthy container in
`docker ps` means the SPA server is responding.

## Campus data

The image serves whatever is inside `/usr/share/nginx/html/data`. Two options:

1. **Bake it in (simplest):** commit the dataset to the deployment branch under
   `apps/app/public/data/` (or copy it in CI before building). The Docker build
   includes `public/` in `dist`.
2. **Mount it:** add a read-only bind mount in an override file:

   ```yaml
   services:
     app:
       volumes:
         - /srv/unimaps/data:/usr/share/nginx/html/data:ro
   ```

   This conflicts with `read_only: true` only for the mount target, which is
   explicitly read-only — it is safe.

Verify after deployment:

```bash
curl -s https://<domain>/data/campuses.json | head
```

It must return JSON. A `404` means the dataset is missing (the `/data/` location
no longer falls back to `index.html`); the app then shows an error panel with a
retry button instead of an empty map (see audit **UNI-001**/**UNI-003**).

## Deploy and update

- **Deploy**: Coolify builds the image and recreates the container.
- **Update**: push to the tracked branch, or click _Redeploy_. Because the
  container is stateless, zero-downtime replacement is possible if the proxy
  supports it.
- **Rollback**: redeploy a previous commit, or pin `UNIMAPS_VERSION` to a
  previously built image tag.

## Post-deploy checks

```bash
curl -sI https://<domain>/healthz                 # 200
curl -sI https://<domain>/                        # CSP, X-Frame-Options, etc.
curl -s -o /dev/null -w '%{http_code}\n' https://<domain>/lugar/cafeteria  # 200
```

## Troubleshooting

| Symptom                       | Likely cause                                              |
| ----------------------------- | --------------------------------------------------------- |
| 502 from the proxy            | Container not healthy / wrong port (must be 8080)         |
| Blank page, HTML 200 for JSON | Dataset missing, SPA fallback returned `index.html`       |
| Map tiles show a watermark    | CARTO tile usage without an API key (audit **UNI-002**)   |
| Old bundle after deploy       | Proxy/CDN caching `index.html`; it is sent `no-cache`     |
| Container restarts            | Read-only filesystem needs `/tmp` tmpfs (already in prod) |
