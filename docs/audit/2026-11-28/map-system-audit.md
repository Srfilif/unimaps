# Map system audit

Scope: map provider, Leaflet usage, markers, polygons, layers, clustering,
heatmap, controls, geolocation, routing, responsiveness of the map itself.

## Provider and stack

| Item         | Value                                             | Assessment                                                                                       |
| ------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Library      | Leaflet 1.9.4                                     | Stable, BSD-2-Clause; 2.x is a separate migration                                                |
| Tiles        | CARTO Voyager raster, `{s}.basemaps.cartocdn.com` | No API key, public endpoint; attribution present; rate-limit and watermarks possible (`UNI-002`) |
| Clustering   | `leaflet.markercluster` 1.5.3                     | Works; no cluster tap-to-zoom handler beyond the default                                         |
| Heatmap      | `leaflet.heat` 0.2.0, lazy `import()`             | Loaded on first enable; race on teardown (`UNI-013`)                                             |
| Marker icons | Default Leaflet images from `unpkg.com`           | Runtime third-party dependency (`UNI-004`)                                                       |
| Attribution  | `© OSM © CARTO`                                   | Correct and required                                                                             |

## Initialization

`useLeafletMap` creates the map with `center: [6.2177, -75.5918]` (a hard-coded
campus default), `zoom: 17`, `zoomControl: false`, `minZoom: 11`, `maxZoom: 22`.
The real camera is set by `activeCampus.center/zoom` when data arrives. A
hard-coded fallback is acceptable, but it means a failed dataset still shows a
real place rather than an explicit "no data" state (UNI-001/UNI-003).

No provider abstraction exists: the tile URL, CSP origins and attribution are
spread across `useLeafletMap.js`, `security-headers.conf` and the docs. A provider
change touches three files (documented in ADR 0003).

## Rendering pipeline

```
campusGeo.features.forEach(feature => {
  place = campusPlaces.find(p => p.id === feature.properties.placeId)   // O(n²)
  if (Polygon|MultiPolygon) → L.geoJSON(feature) + tooltip + handlers
  if (Point)               → L.divIcon marker → cluster group
})
if (layers.heatmap) → dynamic import → heatLayer(all places)
```

- **Rebuild strategy:** the whole layer set is torn down and rebuilt whenever
  `campusGeo`, `campusPlaces` or **any** layer flag changes (`UNI-012`). Toggling
  “labels” destroys and recreates every polygon and marker.
- **Complexity:** for `n` places and `n` features, the join is O(n²); with a
  1,000-place campus that is a million comparisons per rebuild, plus tooltip and
  DOM work.
- Polygons are individual `L.geoJSON` layers (no `featureGroup` per category), so
  there is no cheap way to hide a category without a rebuild.
- Point markers are `divIcon`s with inline SVG-like HTML; clustering is enabled
  with `maxClusterRadius: 50`. The cluster icon itself is built from a template
  string (count only, low risk), while marker icons interpolate `place.emoji`
  (`UNI-005`).
- `fitToFeature` handles Point and anything else via `L.geoJSON(...).getBounds()`,
  which is correct for MultiPolygon — unlike `featureCenter` (`UNI-019`).

## Interaction

- Search result → `openPlaceById` → select, open sheet, fly to feature. Works,
  including before the map exists (it reads live store state).
- Deep link `?lugar=` is resolved once; a shared link opens the place and
  suppresses the welcome popup.
- Marker/polygon click opens the detail sheet; polygon hover changes fill
  opacity.
- `pickPointOnMap` uses `map.once('click')` — if the user never taps, the handler
  stays attached until the next call, and the sheet's "cancel" path does not
  remove it.

## Route rendering

`drawRoute(from, to)` draws a dashed `L.polyline([from, to])`, a green origin dot
and flies to the bounds. Distance is haversine; time is `distance / 80 m/min`.
There is no road, path or indoor graph, and the line can cross buildings, walls
and the river (`UNI-010`). The UI calls it “Cómo llegar” and “~N min caminando”,
which overstates accuracy.

Also: `if (!toLL[0]) return;` treats latitude 0 as missing (harmless on this
campus, wrong as a rule, and relevant to UNI-019), and the origin dot
`L.circleMarker` is never stored in a ref, so `clearRoute` removes only the
polyline and leaves the dot on the map.

## Geolocation and compass

- `watchPosition` with `enableHighAccuracy: true`, `timeout: 10000`,
  `maximumAge: 0`; first fix flies to zoom 18; subsequent fixes move the marker.
- `stopGPS` clears the watch and removes the marker — correct.
- No handling for `permission denied` beyond a toast; no fallback to IP/rough
  location.
- Compass listens to `deviceorientation` and reads `webkitCompassHeading` or
  `360 - alpha`. On iOS 13+ the event requires `DeviceOrientationEvent
.requestPermission()` inside a user gesture, which is not implemented, so the
  compass silently stays at 0 (`UNI-011`).

## Responsiveness and controls

Map container is `position: fixed; inset: 0` inside a `fixed` app shell; Leaflet
handles resize only when the window resizes. Overlay controls are absolutely
positioned and do not use Leaflet's control positions, so they do not reflow with
the map. Zoom in/out and recenter are custom buttons; there is no scale bar and
no “locate me” visual feedback while the GPS is acquiring.

## Testing of the map

Nothing in the automated suite touches Leaflet (`UNI-014`). The layer-building
logic, the join, the route polyline and the GPS state machine are verified
manually at best. Because no dataset exists, even manual verification of marker
rendering was impossible in this audit.

## Related findings

UNI-001, UNI-002, UNI-004, UNI-005, UNI-010, UNI-011, UNI-012, UNI-013, UNI-019.
