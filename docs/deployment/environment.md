# Environment variables

UniMaps needs **no secrets**. The SPA is static and all configuration is either
build-time or container-level.

## Compose variables

Defined in `.env` (copy from `.env.example`):

| Variable               | Default     | Used by                  | Description                                                                                                                              |
| ---------------------- | ----------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `COMPOSE_PROJECT_NAME` | `unimaps`   | Compose                  | Container/network prefix                                                                                                                 |
| `APP_BIND_IP`          | `127.0.0.1` | `docker-compose.yml`     | Host interface for the production port. Keep loopback behind a same-host proxy; set `0.0.0.0` only when the proxy cannot reach loopback. |
| `APP_PORT`             | `8080`      | `docker-compose.yml`     | Host port published for production                                                                                                       |
| `APP_DEV_PORT`         | `5173`      | `docker-compose.dev.yml` | Host port published for the dev server                                                                                                   |
| `UNIMAPS_VERSION`      | `local`     | `docker-compose.yml`     | Image tag                                                                                                                                |
| `TZ`                   | `UTC`       | Both                     | Container timezone                                                                                                                       |

## Build-time variables

| Variable           | Default | Where           | Description                                    |
| ------------------ | ------- | --------------- | ---------------------------------------------- |
| `VITE_USE_POLLING` | unset   | Vite dev server | Enables polling watcher for Docker bind mounts |

Only variables prefixed with `VITE_` are exposed to client code. Do not put
secrets in them: they are embedded in the bundle.

## Third-party endpoints

The browser contacts these origins at runtime. They are allowed by the CSP in
`infrastructure/nginx/security-headers.conf`; changing a provider requires
updating the CSP too.

| Origin                            | Purpose                       | Failure mode                           |
| --------------------------------- | ----------------------------- | -------------------------------------- |
| `https://*.basemaps.cartocdn.com` | CARTO Voyager raster tiles    | Grey map, "API KEY REQUIRED" watermark |
| `https://unpkg.com`               | Leaflet default marker images | Broken marker icons                    |
| `https://fonts.googleapis.com`    | Google Fonts CSS              | Fallback system font                   |
| `https://fonts.gstatic.com`       | Google Fonts files            | Fallback system font                   |

No API key is configured today. CARTO's public tile service is rate-limited and
watermarks production traffic; see audit **UNI-002**.

Leaflet's default marker images are **not** fetched from unpkg: they are vendored
under `apps/app/public/icons/`, so the CSP no longer needs that origin.

## Campus data

Campus JSON/GeoJSON is **not** an environment variable. It is served as static
files from `/data/` and documented in
[`apps/app/public/data/README.md`](../../apps/app/public/data/README.md).

## Adding configuration

1. If it is a container setting, add it to `.env.example` and the compose files.
2. If it must reach the browser, prefix it with `VITE_` and rebuild — Vite
   inlines values at build time.
3. Update this table and the CSP if a new origin is involved.
