# Data model

All shared types live in `packages/shared/src/types.ts` and are re-exported from
`@unimaps/shared`.

## Coordinate systems

| Context                          | Order                   | Type            |
| -------------------------------- | ----------------------- | --------------- |
| GeoJSON files                    | `[longitude, latitude]` | `GeoCoordinate` |
| Leaflet APIs and campus `center` | `[latitude, longitude]` | `Position`      |

This split is intentional and matches the GeoJSON spec and Leaflet's API.
`featureCenter()` converts a feature to a Leaflet `Position`, or `null` when the
feature has no usable location; never pass raw GeoJSON coordinates to Leaflet or
treat `null` as `[0, 0]`.

`featureCenter` supports `Point`, `Polygon` and `MultiPolygon`:

- polygons use an area-weighted centroid of the outer ring, falling back to the
  bounding-box centre for degenerate rings;
- MultiPolygon uses the largest polygon by outer-ring area.

Callers must handle `null` (no marker placed, no route, infinite distance).

## Entities

### `Campus`

```ts
interface Campus {
  id: string; // directory name under /data/campuses/
  name: string; // full display name
  short: string; // chip label
  emoji?: string;
  center: Position; // [lat, lng]
  zoom: number;
}
```

### `Place`

```ts
interface Place {
  id: string; // deep-link key: ?lugar=<id>
  nombre: string;
  cat: string; // CategoryKey (validated at render time)
  emoji: string;
  desc?: string;
  tags?: string[];
  piso?: number;
  hrs?: string;
  visitas?: number; // heatmap weight
  label?: boolean; // permanent map label
}
```

### GeoJSON

```ts
type Geometry = PointGeometry | PolygonGeometry | MultiPolygonGeometry;

interface GeoFeature {
  type: 'Feature';
  geometry: Geometry;
  properties: { placeId: string; [key: string]: unknown };
}

interface FeatureCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}
```

Features are joined to places by `properties.placeId`. Features without a
matching place are ignored; places without geometry remain searchable but
cannot be shown on the map.

## Categories

`packages/shared/src/categories.ts` defines the seven categories and their
visual style:

| Key              | Label          | Emoji |
| ---------------- | -------------- | ----- |
| `academico`      | Académico      | 🎓    |
| `comida`         | Comida         | 🍽️    |
| `administrativo` | Administrativo | 🏛️    |
| `deporte`        | Deporte        | ⚽    |
| `salud`          | Salud          | 🏥    |
| `servicio`       | Servicio       | 🛎️    |
| `transporte`     | Transporte     | 🚌    |

Unknown categories fall back to a neutral style rather than throwing.

## Search

`buildIndex(places)` wraps Fuse.js with keys for name, tags, description and
category. `searchPlaces(index, query, limit)` returns ranked matches. The index
is rebuilt whenever a campus's places change.

## Persistence

Zustand `persist` stores four fields under the key `unimaps-storage`:

- `dark`
- `favorites` (max 30)
- `searchHistory` (max 10)
- `layers`

The previous key `campusmap-storage` is read once and migrated transparently on
first load. Persisted data is versioned (`version: 1`); the migrate function
accepts legacy payloads because the shape is unchanged.

## Data files

The runtime contract for `campuses.json`, `places.json` and `geo.json` is
documented in
[`apps/app/public/data/README.md`](../../apps/app/public/data/README.md).

## Validation

Types are erased at build time, so the contract is enforced at runtime by
`packages/shared/src/validate.ts`:

- `validateCampuses` — non-empty array, unique ids, `[lat, lng]` in range, zoom.
- `validatePlaces` — known category, required emoji, unique ids, optional field
  types and non-negative numbers.
- `validateGeo` — `FeatureCollection`, non-empty `placeId`, validated positions,
  rings and supported geometry types.
- `validateCampusData` — the three together plus referential integrity: every
  `placeId` must exist in `places.json` and may not be duplicated.

Every load is validated before data reaches the store. Failure produces a
persistent error panel with the offending paths (e.g. `places[3].cat`), not an
empty map.
