# Reverse proxy and TLS

The UniMaps container speaks **plain HTTP on port 8080** and never holds
certificates. TLS, hostnames, HSTS and redirects belong to the platform proxy.

## Requirements the proxy must satisfy

| Requirement                                | Why                                                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Terminate TLS (`HTTPS`)                    | The Geolocation API, `deviceorientation`, `navigator.share` and `navigator.clipboard` only work in a secure context |
| Forward to container port **8080**         | The image runs as uid 101 and cannot bind 80/443                                                                    |
| Pass `Host` and `X-Forwarded-*`            | Correct absolute URLs for share links and logs                                                                      |
| Do **not** strip `Content-Security-Policy` | The CSP comes from nginx (`security-headers.conf`)                                                                  |
| Add HSTS at the edge                       | The container does not know whether the client arrived over TLS                                                     |
| Allow large-ish static responses           | Tiles are third-party; the bundle is ~500 KB uncompressed                                                           |
| No WebSocket upgrade needed                | The app has no live channel                                                                                         |

## Caddy

```caddyfile
unimaps.example.edu {
    encode gzip
    header Strict-Transport-Security "max-age=31536000; includeSubDomains"
    reverse_proxy 127.0.0.1:8080
}
```

Caddy obtains and renews certificates automatically.

## Traefik (labels)

```yaml
services:
  app:
    labels:
      - traefik.enable=true
      - traefik.http.routers.unimaps.rule=Host(`unimaps.example.edu`)
      - traefik.http.routers.unimaps.entrypoints=websecure
      - traefik.http.routers.unimaps.tls.certresolver=letsencrypt
      - traefik.http.services.unimaps.loadbalancer.server.port=8080
```

## nginx as the edge proxy

```nginx
server {
    listen 80;
    server_name unimaps.example.edu;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name unimaps.example.edu;

    ssl_certificate     /etc/letsencrypt/live/unimaps.example.edu/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/unimaps.example.edu/privkey.pem;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_http_version 1.1;
        proxy_read_timeout 30s;
        proxy_buffering on;
    }
}
```

Do not add `add_header` directives for CSP, `X-Frame-Options` or
`Permissions-Policy` here — they are already set by the application container.
Duplicating them creates two policies that browsers intersect, which silently
breaks tiles or fonts.

## Coolify

Coolify configures Traefik/Caddy for you: create the domain, point it at service
`app` and **container port 8080**, and enable HTTPS. See
[Coolify deployment](coolify.md).

## Headers the container already sends

From `infrastructure/nginx/security-headers.conf`, included in every location:

- `Content-Security-Policy` — self-only scripts/styles, tiles and marker images
  from CARTO/unpkg, fonts from Google.
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-Frame-Options` and `frame-ancestors 'none'` — the app is not embeddable.
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=()`

Cache policy is also set in the container: `/assets/*` immutable for a year,
everything else `no-cache` so new deploys are picked up.

## Verification

```bash
curl -sI https://unimaps.example.edu/ | grep -iE 'strict-transport|content-security|x-frame'
curl -sI https://unimaps.example.edu/assets/<hash>.js | grep -i cache-control
curl -s  -o /dev/null -w '%{http_code}\n' https://unimaps.example.edu/lugar/cafeteria   # 200
curl -s  -o /dev/null -w '%{http_code}\n' https://unimaps.example.edu/healthz           # 200
```

If the map shows a CARTO watermark or grey tiles, check the CSP `img-src` and
`connect-src` entries still include `https://*.basemaps.cartocdn.com`, and that
the proxy is not stripping the header.

## Certificate renewal

Handled by the proxy (Caddy/Traefik/Coolify or certbot). Monitor expiry at least
14 days ahead; a stale certificate disables geolocation because the page stops
being a secure context.
