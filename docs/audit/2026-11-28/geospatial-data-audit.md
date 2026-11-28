# Geospatial data audit

Scope: coordinate contract, geometry handling, centroid computation, data
joining, validation and dataset availability.

## Dataset availability — the blocking issue

| Path                                 | State                                    |
| ------------------------------------ | ---------------------------------------- |
| `apps/app/public/data/`              | Contains only `README.md` (the contract) |
| `apps/app/public/data/campuses.json` | **Does not exist**                       |
| `legacy/prototype/campus1.geojson`   | **0 bytes**                              |

Both source repositories were migrated; neither contained usable campus data.
The application therefore starts, fetches, fails to parse the SPA fallback, and
renders an empty map with a transient toast (confirmed against the running
container: `GET /data/campuses.json` → `200 text/html`). This is **UNI-001**, the
only Critical finding.

Because of this, every statement below about rendering is derived from code and
static reasoning, not from observing a populated map.

## Coordinate contract

Documented in `docs/architecture/data-model.md` and enforced by two types:

- `GeoCoordinate = [number, number]` — GeoJSON order, `[longitude, latitude]`
  inside `geometry.coordinates`.
- `Position = [number, number]` — Leaflet order, `[latitude, longitude]` for
  `campus.center`, markers and `featureCenter`.

TypeScript cannot distinguish two identical tuple types, so the contract is
enforced by naming and discipline. Every conversion point is a hand-written
index swap (`coordinates[1], coordinates[0]`), and there is **no runtime
assertion** that a coordinate is in range (UNI-018). A dataset with swapped
coordinates renders in the ocean, not as an error.

## Geometry support vs. actual handling

| Geometry       | Declared in types | Rendered                   | Centroid (`featureCenter`)          |
| -------------- | ----------------- | -------------------------- | ----------------------------------- |
| `Point`        | Yes               | Yes, clustered `divIcon`   | Correct                             |
| `Polygon`      | Yes               | Yes, `L.geoJSON` + tooltip | Mean of **all outer-ring vertices** |
| `MultiPolygon` | Yes               | Yes, `L.geoJSON`           | **Returns `[0, 0]`**                |

### UNI-019 — MultiPolygon centroids are silently `[0, 0]`

`featureCenter` implements `Point` and `Polygon`, then falls through to
`return [0, 0]`. Consequences:

- `drawRoute` to a MultiPolygon place draws a line to `0,0` (Gulf of Guinea) or
  returns early because `!toLL[0]`;
- the heatmap weights those places at `[0,0]`;
- “nearby” distances to such a place use `haversine` against `[0,0]`, producing
  a meaningless but finite distance.

The type system and the renderer both claim MultiPolygon support, so this is a
correctness bug, not a missing feature.

### Polygon centroid quality

The arithmetic mean of ring vertices is **not** a polygon centroid:

- it is biased toward vertices with dense coordinate sampling;
- it can fall outside a concave shape (courtyards, L-shaped buildings);
- it ignores interior rings (`coordinates[1..]`).

Acceptable for flying a camera at campus scale; misleading for “distance to the
building” and for heatmap placement on large or concave footprints.

## Joining features to places

```js
const place = campusPlaces.find((p) => p.id === feature.properties.placeId);
if (!place) return; // feature without a place is dropped silently
```

- Join key is `properties.placeId`; missing places are skipped **without any
  diagnostic**, so a typo in the dataset removes a building from the map with no
  error (UNI-018).
- Places without geometry remain searchable/favouritable but cannot be located —
  documented, but users get no explanation when a search result cannot fly.
- Rebuilding the join is O(features × places) on every layer toggle (UNI-012).

## Categories as geospatial grouping

- `Place.cat` is `string` (UNI-020); unknown categories render with the neutral
  default style and are always visible because `layers[place.cat] !== false` is
  true for `undefined`.
- Category keys are persisted in `localStorage`; renaming one would silently
  reset that layer preference. The code comments acknowledge this
  (`categories.ts`: "Keys are persisted … must stay stable"), but there is no
  version guard beyond Zustand's `version: 1`.

## Heatmap data

`visitas` is an optional counter used as a heat weight:

```js
[lat, lng, (p.visitas ?? 100) / 3200];
```

Issues: places default to a weight, so missing data looks like real traffic;
weights are unbounded and not normalized against the dataset maximum; the
quantity is a static counter, not live occupancy. The UI calls it “zonas más
visitadas”, which is defensible only if `visitas` is a real aggregate.

## Indoor / multi-floor data

`piso` exists on `Place` and is displayed in the detail sheet and search results,
but **geometry is two-dimensional**: two places on different floors share the same
coordinates and both markers are drawn at street level. There is no level
selector, floor plan or indoor routing. This is a modelling limitation to
document (and a candidate feature), not a bug introduced by the migration.

## Validation and tooling

- No JSON schema, no `zod`/`ajv`, no schema check in CI.
- No coordinate bounds check (lat −90..90, lng −180..180).
- No uniqueness check on `place.id`; duplicate ids break deep links and favourites
  silently.
- No check that `campuses.json` ids match directory names.
- No fixture dataset in the repository for tests or local development.

## Recommendations

1. Add a shared schema (UNI-018) and run it in CI against the real dataset and a
   fixture.
2. Fix `featureCenter` for MultiPolygon and return `null` (or `undefined`) instead
   of the `[0, 0]` sentinel; update callers that test `!toLL[0]` (UNI-019).
3. Compute polygon centroids properly (largest ring → bbox centre or
   polygon-centroid formula).
4. Validate coordinates and ids at load, with an operator-facing error list.
5. Ship a small fixture dataset (2 places, 2 geometries) for tests and local dev;
   it is test data, not invented campus content, and should live under
   `apps/app/src/test/fixtures`, not `public/data`.

## Related findings

UNI-001, UNI-003, UNI-012, UNI-018, UNI-019, UNI-020.
