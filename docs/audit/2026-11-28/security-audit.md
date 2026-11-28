# Security and privacy audit

Scope: authentication/authorization (where applicable), input handling, XSS,
CSRF, injection, secrets, CORS, headers, location privacy, dependency risk,
container security.

## Threat model in one paragraph

UniMaps is a **public, unauthenticated, static SPA**. There is no server-side
data, no accounts, no writes and no database, so entire finding classes (SQL
injection, CSRF on state-changing endpoints, broken object-level authorization,
server-side SSRF) do not apply — there is no endpoint to attack. The assets that
matter are: the campus dataset (integrity), the browser session of a student
(script execution, location privacy), the container (host compromise), and the
supply chain (npm packages, tile/icon/font CDNs).

## Secrets and configuration

- No credentials are committed. `.gitignore` excludes `.env` and `.env.*` while
  keeping `.env.example`; `.dockerignore` also excludes them from the image.
- `.env.example` contains only compose-level values (project name, ports, image
  tag, timezone) and is documented in `docs/deployment/environment.md`.
- The app requires **no** map API key today, which is itself a security-adjacent
  risk because the public tile endpoint has no authenticated quota (`UNI-002`).
- pnpm 10 lifecycle scripts are restricted to `esbuild` via
  `onlyBuiltDependencies`, which limits arbitrary install-time execution from
  new transitive dependencies — a good control worth keeping.

## Injection and XSS

**UNI-005 (Medium).** Dataset values are interpolated into HTML strings:

```js
const icon = L.divIcon({
  html: `… <span style="…">${place.emoji}</span> …`,
});
```

`L.divIcon` assigns the string via `innerHTML`, so markup in `emoji` (or any
other interpolated field) is parsed. A malicious or compromised dataset could
execute script through an event-handler attribute or an `img` error payload. The
dataset is operator-controlled, which lowers likelihood but not impact: campus
data may be edited by many staff, and “trusted input” is not a security boundary.

React code is otherwise safe: there is no `dangerouslySetInnerHTML`, and
`place.nombre`/`desc`/`tags` are rendered as text nodes. Tooltips use
`bindTooltip(place.nombre)` (text, not HTML).

**UNI-018** (no schema validation) amplifies this: a field intended as a short
emoji can be an arbitrary string.

Recommendation: escape interpolated values, or build the icon via DOM
(`document.createElement` + `textContent`), and constrain `emoji` to a short
string in the schema.

## Security headers (verified)

Observed on the running container over HTTP:

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=()
Content-Security-Policy: default-src 'self'; base-uri 'self'; form-action 'self';
  frame-ancestors 'none'; object-src 'none'; script-src 'self';
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: blob: https://*.basemaps.cartocdn.com https://unpkg.com;
  connect-src 'self' https://*.basemaps.cartocdn.com;
  worker-src 'self' blob:; manifest-src 'self'
```

Strengths: no `unsafe-eval`, scripts only from self, framing denied, base-uri and
form-action locked, object-src none.

Gaps:

- `style-src 'unsafe-inline'` is required by the inline-style architecture
  (`UNI-022`). It permits CSS injection but not script execution.
- `img-src https://unpkg.com` exists solely for default Leaflet marker images
  (`UNI-004`); vendoring those images would remove an origin.
- No `Strict-Transport-Security` from the container — correct, since TLS ends at
  the proxy; the proxy must add HSTS (documented).
- No COOP/COEP/CORP headers. Not needed for this app; note if cross-origin
  isolation is ever required.

Headers are duplicated deliberately in each nginx `location` because `add_header`
is not inherited. That is a maintenance trap: a new location that forgets the
snippet silently loses the CSP.

## CORS

No CORS headers are set, and none are needed: the app only fetches same-origin
`/data/*` files and loads tiles/images/fonts as subresources. There is no API
with an origin policy to misconfigure.

## Location privacy

This area is **better than typical**: `navigator.geolocation.watchPosition` data
stays in the Zustand store (memory) and is never transmitted — there is no
network call that includes coordinates, and no analytics/tracking code. `userLoc`
is not persisted (only `dark`, `favorites`, `searchHistory`, `layers` are).

Exposure that does exist (`UNI-021`):

- **Favourites and search history** are stored in `localStorage` indefinitely.
  Search history can reveal intentions (“enfermería”, “baño”), visible to anyone
  with access to the browser profile. There is a clear-history action and caps
  (10/30 entries), which mitigates but does not expire data.
- **`?lugar=` deep links** are shared via `navigator.share`/clipboard and appear
  in proxy access logs and browser history.
- **Google Fonts** and **CARTO/unpkg** receive the user's IP and referrer on every
  visit. For an EU institution this may need a privacy notice or self-hosted
  fonts.
- **nginx access logs** record IPs and paths (including place ids) and are kept in
  Docker's rotated logs (10 MB × 3).

## Container security (verified)

| Control         | Observed                                          |
| --------------- | ------------------------------------------------- |
| User            | `uid=101(nginx) gid=101(nginx)` — non-root        |
| Root filesystem | `read_only: true` (prod override)                 |
| Writable paths  | `/tmp` tmpfs 16 MB only                           |
| Capabilities    | `cap_drop: ALL`                                   |
| Escalation      | `no-new-privileges:true`                          |
| Server tokens   | `server_tokens off`                               |
| Image contents  | nginx + config + static dist; no Node, no sources |
| Log rotation    | json-file, 10 MB × 3                              |
| Resource limits | 1 CPU / 256 MB                                    |

The `dev` target runs as root and bind-mounts writable sources. It is a
development tool, is not published by the production compose file, and is
documented as such — acceptable, but it must never be deployed.

## Network exposure

**UNI-024 (Medium).** `docker-compose.yml` publishes
`'${APP_PORT:-8080}:8080'`, which binds to **all interfaces**. On a VPS without a
host firewall, the container is reachable directly on port 8080 over plain HTTP,
bypassing the proxy's TLS and any edge controls. The secure default is
`'127.0.0.1:${APP_PORT:-8080}:8080'` when a proxy runs on the same host, or an
explicit firewall rule. Coolify/other platforms may isolate the network, but the
compose file should not depend on that.

## Dependency and supply-chain risk

- `pnpm audit --audit-level moderate` → **no known vulnerabilities** at audit
  time.
- Runtime CDN dependencies (tiles, marker images, fonts) are not integrity-pinned
  and cannot be checked with SRI for tiles; vendoring the icons removes one
  (`UNI-004`).
- Base images are pinned by tag, not digest (`UNI-016`), so a republished tag
  changes the image without any change in this repository.
- `@unimaps/shared` is source-consumed, so there is no internal package
  provenance to verify — good.

## Positive controls worth preserving

1. No secrets and no server: the attack surface is a static bundle.
2. Strict CSP with explicit third-party origins, verified at runtime.
3. Non-root, read-only, capability-free container with a health check.
4. pnpm install-script allow-list.
5. Geolocation never leaves the device.

## Related findings

UNI-002, UNI-004, UNI-005, UNI-016, UNI-018, UNI-021, UNI-022, UNI-024.
