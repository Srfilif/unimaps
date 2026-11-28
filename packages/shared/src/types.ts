/**
 * Domain model shared by every UniMaps client.
 *
 * Coordinates follow the GeoJSON / Leaflet convention: [longitude, latitude]
 * inside geometries, and [latitude, longitude] for Leaflet-facing positions.
 */

/** Leaflet-facing coordinate pair: [latitude, longitude]. */
export type Position = [number, number];

/** Geographic coordinate pair as stored in GeoJSON: [longitude, latitude]. */
export type GeoCoordinate = [number, number];

export type CategoryKey = 'academico' | 'comida' | 'administrativo' | 'deporte' | 'salud' | 'servicio' | 'transporte';

/** Toggleable map layers: one per category plus synthetic overlays. */
export type LayerKey = CategoryKey | 'labels' | 'heatmap' | 'routes';

export interface CategoryStyle {
  color: string;
  bg: string;
  border: string;
  label: string;
  emoji: string;
}

/** A point of interest as published in `places.json`. */
export interface Place {
  id: string;
  nombre: string;
  cat: string;
  emoji: string;
  desc?: string;
  tags?: string[];
  piso?: number;
  hrs?: string;
  /** Stored popularity counter used by the heatmap overlay. */
  visitas?: number;
  /** When true, a permanent label is rendered on the map. */
  label?: boolean;
}

/** Campus metadata as published in `campuses.json`. */
export interface Campus {
  id: string;
  name: string;
  short: string;
  emoji?: string;
  /** Leaflet center: [latitude, longitude]. */
  center: Position;
  zoom: number;
}

export interface PointGeometry {
  type: 'Point';
  coordinates: GeoCoordinate;
}

export interface PolygonGeometry {
  type: 'Polygon';
  coordinates: GeoCoordinate[][];
}

export interface MultiPolygonGeometry {
  type: 'MultiPolygon';
  coordinates: GeoCoordinate[][][];
}

export type Geometry = PointGeometry | PolygonGeometry | MultiPolygonGeometry;

export interface GeoFeatureProperties {
  /** Links a geometry to the place with the same id. */
  placeId: string;
  [key: string]: unknown;
}

export interface GeoFeature {
  type: 'Feature';
  geometry: Geometry;
  properties: GeoFeatureProperties;
}

export interface FeatureCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}
