# Campus data contract

UniMaps is a data-driven client: the SPA ships **no campus data** in this
repository. The files described here are served statically from this directory
(`/data/...`) and must be provided by whoever deploys the app.

> **Status:** the original repositories never contained a campus dataset
> (verified in their git history). Without these files the map renders empty
> and the UI only shows a generic "Error cargando sedes" toast. This is tracked
> as a critical finding in `docs/audit/2026-11-28/`.

## Required files

```
public/data/
├── campuses.json
└── campuses/
    └── <campusId>/
        ├── geo.json
        └── places.json
```

### `campuses.json`

An array of campuses. The first entry is selected on first load.

```json
[
  {
    "id": "campus1",
    "name": "Campus Principal",
    "short": "Principal",
    "emoji": "🏫",
    "center": [6.2177, -75.5918],
    "zoom": 17
  }
]
```

- `center` is `[latitude, longitude]` (Leaflet order).
- `id` must match the directory name under `campuses/`.
- `zoom` is the Leaflet zoom level used when flying to the campus.

### `campuses/<id>/places.json`

An array of points of interest. `id` is the stable key used by deep links
(`?lugar=<id>`), favourites and search history.

```json
[
  {
    "id": "cafeteria",
    "nombre": "Cafetería Central",
    "cat": "comida",
    "emoji": "🍽️",
    "desc": "Almuerzos y café.",
    "tags": ["cafe", "comida"],
    "piso": 1,
    "hrs": "7:00-18:00",
    "visitas": 2400,
    "label": true
  }
]
```

- `cat` must be one of: `academico`, `comida`, `administrativo`, `deporte`,
  `salud`, `servicio`, `transporte`.
- `visitas` feeds the optional heatmap layer.
- `label: true` renders a permanent name label on the map.

### `campuses/<id>/geo.json`

A GeoJSON `FeatureCollection`. Each feature carries a `placeId` property that
links it to an entry in `places.json`. Supported geometries: `Point`,
`Polygon`, `MultiPolygon`.

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "placeId": "cafeteria" },
      "geometry": { "type": "Point", "coordinates": [-75.5918, 6.2177] }
    }
  ]
}
```

GeoJSON coordinates are `[longitude, latitude]`, as required by the spec.

## Validation rules

- Every `placeId` in `geo.json` should exist in `places.json`; unknown ids are
  skipped silently.
- Places without geometry still appear in search, favourites and lists, but
  cannot be located on the map.
- The client fetches these files at runtime with `fetch()`; there is no build
  step or schema validation yet (see the audit roadmap).
