# ADR 0003 — Preserve the Leaflet + CARTO raster map stack

- Status: Accepted
- Date: 2026-11-28

## Context

The map is the product. The existing implementation uses:

- **Leaflet 1.9.4** for map, layers, markers, popups and geolocation plumbing.
- **leaflet.markercluster 1.5.3** for clustered point markers.
- **leaflet.heat 0.2.0** for the optional popularity heatmap.
- **CARTO Voyager raster tiles** (`https://{s}.basemaps.cartocdn.com/...`)
  with OpenStreetMap data and attribution.
- Leaflet's default marker images pulled from **unpkg** because Vite breaks the
  package-relative icon path.

All geographic behaviour, coordinate handling and styling depend on this stack.

## Decision

Do not change the map provider, tile source or map library during the
migration. Keep the existing versions and configuration, and move the code
without altering its behaviour.

Provider-specific facts are now documented instead of implicit:

- Tiles are CARTO's public raster endpoint, used **without an API key**.
- Attribution (`© OSM © CARTO`) is rendered by Leaflet's attribution control and
  must not be removed.
- The nginx CSP whitelists `*.basemaps.cartocdn.com`, `unpkg.com` and the Google
  Fonts origins; changing providers requires updating that CSP.
- Marker images are fetched from `unpkg.com` at runtime.

## Consequences

- No data migration, no re-tiling, no coordinate changes: existing GeoJSON keeps
  working.
- The public tile endpoint is rate-limited and watermarks production traffic;
  this is a live operational risk (audit `UNI-002`).
- Two runtime third-party dependencies (tiles, unpkg icons) mean the map is not
  fully self-hosted and cannot work in an air-gapped network.
- Upgrading to a keyed provider, vector tiles or a different library is a
  separate decision with its own ADR; the cost is a security-policy change plus
  a tile-configuration change, not a rewrite of the domain code.

## Alternatives considered

- **MapLibre + vector tiles.** Rejected: a rewrite of every layer, style and
  interaction for no functional gain in this migration.
- **Self-hosted tiles.** Rejected: storage and bandwidth cost with no owner
  identified.

## References

- [Map system audit](../audit/2026-11-28/map-system-audit.md)
- [Environment / third-party endpoints](../deployment/environment.md)
