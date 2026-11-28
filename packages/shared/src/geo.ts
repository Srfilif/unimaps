import type { FeatureCollection, GeoCoordinate, GeoFeature, Position } from './types';

const EARTH_RADIUS_METERS = 6_371_000;

/**
 * Haversine distance in meters between two [lat, lng] pairs.
 *
 * Returns `Infinity` when either endpoint is not a finite coordinate, so callers
 * can sort or format without special-casing invalid data.
 */
export function haversine([lat1, lon1]: Position, [lat2, lon2]: Position): number {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return Infinity;

  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;

  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Format a distance in meters into a human-readable string.
 */
export function fmtDist(meters: number): string {
  if (!Number.isFinite(meters)) return '-';
  return meters < 1000 ? `${Math.round(meters)}m` : `${(meters / 1000).toFixed(1)}km`;
}

/**
 * Walking time estimate, based on an average speed of 80 m/min.
 */
export function fmtWalk(meters: number): string {
  if (!Number.isFinite(meters)) return '-';
  const minutes = Math.round(meters / 80);
  return minutes < 1 ? '<1 min' : `~${minutes} min`;
}

/** Shoelace area of a GeoJSON ring, in square degrees (sign indicates winding). */
function ringArea(ring: GeoCoordinate[]): number {
  let area = 0;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const currentPoint = ring[index];
    const previousPoint = ring[previous];
    if (!currentPoint || !previousPoint) continue;
    const [x1, y1] = previousPoint;
    const [x2, y2] = currentPoint;
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/** Axis-aligned centre of a ring; used when the ring has no meaningful area. */
function boundingBoxCenter(ring: GeoCoordinate[]): Position | null {
  const lngs = ring.map(([lng]) => lng).filter(Number.isFinite);
  const lats = ring.map(([, lat]) => lat).filter(Number.isFinite);
  if (lngs.length === 0 || lats.length === 0) return null;

  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);

  return [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
}

/**
 * Centre of a polygon ring in Leaflet order: [lat, lng].
 *
 * Uses the area-weighted centroid when the ring encloses area, falling back to
 * the bounding-box centre for degenerate rings (a line, a repeated point).
 */
function ringCenter(ring: GeoCoordinate[]): Position | null {
  if (ring.length === 0) return null;

  const area = ringArea(ring);
  if (Math.abs(area) > 1e-12) {
    let weightedLng = 0;
    let weightedLat = 0;

    for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
      const currentPoint = ring[index];
      const previousPoint = ring[previous];
      if (!currentPoint || !previousPoint) continue;
      const [x1, y1] = previousPoint;
      const [x2, y2] = currentPoint;
      const cross = x1 * y2 - x2 * y1;
      weightedLng += (x1 + x2) * cross;
      weightedLat += (y1 + y2) * cross;
    }

    const lng = weightedLng / (6 * area);
    const lat = weightedLat / (6 * area);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  }

  return boundingBoxCenter(ring);
}

/**
 * Extract the centre [lat, lng] of a GeoJSON feature.
 *
 * - `Point` returns its coordinates.
 * - `Polygon` uses the outer ring's centroid.
 * - `MultiPolygon` uses the centroid of the largest polygon by outer-ring area.
 * - Returns `null` for empty, invalid or unsupported geometries. Never returns a
 *   sentinel such as `[0, 0]`: callers must handle "no location" explicitly.
 */
export function featureCenter(feature: GeoFeature | null | undefined): Position | null {
  if (!feature) return null;

  const { geometry } = feature;

  if (geometry.type === 'Point') {
    const [lng, lat] = geometry.coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return [lat, lng];
  }

  if (geometry.type === 'Polygon') {
    const outerRing = geometry.coordinates[0];
    return outerRing ? ringCenter(outerRing) : null;
  }

  if (geometry.type === 'MultiPolygon') {
    let largestRing: GeoCoordinate[] | null = null;
    let largestArea = -1;

    for (const polygon of geometry.coordinates) {
      const outerRing = polygon[0];
      if (!outerRing) continue;
      const area = Math.abs(ringArea(outerRing));
      if (area > largestArea) {
        largestArea = area;
        largestRing = outerRing;
      }
    }

    return largestRing ? ringCenter(largestRing) : null;
  }

  return null;
}

/**
 * Find the GeoJSON feature linked to a place id.
 */
export function findFeature(geo: FeatureCollection | null | undefined, placeId: string): GeoFeature | null {
  return geo?.features.find((feature) => feature.properties.placeId === placeId) ?? null;
}
