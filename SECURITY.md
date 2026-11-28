# Security policy

## What UniMaps is

UniMaps is a **public, unauthenticated, static single-page application**. It has
no server, database, accounts, sessions or write endpoints. The security-relevant
surface is:

- the static bundle served by nginx,
- the campus dataset (operator-provided JSON/GeoJSON),
- the browser session (geolocation, localStorage, map rendering),
- third-party runtime requests (CARTO tiles, Google Fonts),
- the container image and its supply chain.

## Reporting a vulnerability

Please do **not** open a public issue for a security problem.

Send a private report to the repository maintainers through the institution's
internal channel, including:

- affected version or commit,
- a description of the issue and its impact,
- reproduction steps or a proof of concept,
- any suggested fix.

You should receive an acknowledgement within a few working days. Please allow
time for a fix before any public disclosure.

## Supported versions

Only the current `main` branch is supported. There are no long-term support
branches and no released versions yet.

## Known accepted risks

These are documented audit findings, not unknown vulnerabilities:

| ID      | Risk                                                                                        | Status               |
| ------- | ------------------------------------------------------------------------------------------- | -------------------- |
| UNI-001 | Deployments ship without a campus dataset; the app renders an empty map                     | Open (requires data) |
| UNI-002 | CARTO public raster tiles are used without an API key; usage may be rate-limited            | Open                 |
| UNI-021 | Favourites/search history persist in localStorage; fonts and tiles are third-party requests | Disclosed            |
| UNI-022 | CSP allows `style-src 'unsafe-inline'` because styling is inline                            | Accepted for now     |

Full evidence: `docs/audit/2026-11-28/findings.md`.

## For operators

- Terminate TLS at the reverse proxy; geolocation requires a secure context.
- Keep the container port bound to loopback and never publish it publicly over
  HTTP (`APP_BIND_IP=127.0.0.1`, the default).
- Never bake secrets into the image: everything prefixed with `VITE_` is public.
- Keep the nginx security headers intact; they are intentionally repeated in
  each location because nginx does not inherit `add_header`.
- Run the image as delivered: uid 101, read-only root filesystem, dropped
  capabilities.

## Dependency advisories

`pnpm audit --audit-level moderate` runs in CI. It is currently informational
(`continue-on-error`) so advisories are triaged before they block merges; do not
treat a green pipeline as proof that dependencies are vulnerability-free.
