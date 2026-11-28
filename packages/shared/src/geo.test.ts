import { describe, expect, it } from 'vitest';
import { featureCenter, findFeature, fmtDist, fmtWalk, haversine } from './geo';
import type { FeatureCollection, GeoFeature } from './types';

const polygon: GeoFeature = {
  type: 'Feature',
  properties: { placeId: 'bloque-a' },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [-75.59, 6.21],
        [-75.58, 6.21],
        [-75.58, 6.22],
        [-75.59, 6.22],
        [-75.59, 6.21],
      ],
    ],
  },
};

const multiPolygon: GeoFeature = {
  type: 'Feature',
  properties: { placeId: 'complejo' },
  geometry: {
    type: 'MultiPolygon',
    coordinates: [
      // Small annexe near the equator.
      [
        [
          [-75.6, 6.2],
          [-75.599, 6.2],
          [-75.599, 6.201],
          [-75.6, 6.201],
          [-75.6, 6.2],
        ],
      ],
      // Larger main building; its centroid should win.
      [
        [
          [-75.59, 6.21],
          [-75.57, 6.21],
          [-75.57, 6.23],
          [-75.59, 6.23],
          [-75.59, 6.21],
        ],
      ],
    ],
  },
};

describe('haversine', () => {
  it('returns zero for the same point', () => {
    expect(haversine([6.2177, -75.5918], [6.2177, -75.5918])).toBe(0);
  });

  it('approximates one degree of latitude as 111.2 km', () => {
    expect(haversine([0, 0], [0, 1])).toBeCloseTo(111_195, -2);
  });

  it('returns Infinity for invalid coordinates', () => {
    expect(haversine([0, 0], [Number.NaN, 0])).toBe(Infinity);
    expect(haversine([0, Number.POSITIVE_INFINITY], [0, 0])).toBe(Infinity);
  });
});

describe('formatting helpers', () => {
  it('formats meters and kilometers', () => {
    expect(fmtDist(950)).toBe('950m');
    expect(fmtDist(1500)).toBe('1.5km');
    expect(fmtDist(Infinity)).toBe('-');
  });

  it('estimates walking time', () => {
    expect(fmtWalk(30)).toBe('<1 min');
    expect(fmtWalk(800)).toBe('~10 min');
    expect(fmtWalk(Infinity)).toBe('-');
  });
});

describe('featureCenter', () => {
  it('swaps GeoJSON [lng, lat] into Leaflet [lat, lng] for points', () => {
    const point: GeoFeature = {
      type: 'Feature',
      properties: { placeId: 'cafeteria' },
      geometry: { type: 'Point', coordinates: [-75.5918, 6.2177] },
    };

    expect(featureCenter(point)).toEqual([6.2177, -75.5918]);
  });

  it('computes the area-weighted centroid of a polygon', () => {
    const center = featureCenter(polygon);
    expect(center?.[0]).toBeCloseTo(6.215, 6);
    expect(center?.[1]).toBeCloseTo(-75.585, 6);
  });

  it('uses the largest polygon of a MultiPolygon instead of falling back to [0, 0]', () => {
    const center = featureCenter(multiPolygon);
    expect(center).not.toBeNull();
    expect(center?.[0]).toBeCloseTo(6.22, 6);
    expect(center?.[1]).toBeCloseTo(-75.58, 6);
  });

  it('falls back to the bounding-box centre for a degenerate ring', () => {
    const degenerate: GeoFeature = {
      type: 'Feature',
      properties: { placeId: 'linea' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-75.6, 6.2],
            [-75.59, 6.2],
            [-75.58, 6.2],
            [-75.6, 6.2],
          ],
        ],
      },
    };

    const center = featureCenter(degenerate);
    expect(center?.[0]).toBeCloseTo(6.2, 6);
    expect(center?.[1]).toBeCloseTo(-75.59, 6);
  });

  it('returns null when there is no usable location', () => {
    expect(featureCenter(null)).toBeNull();
    expect(featureCenter(undefined)).toBeNull();
    expect(
      featureCenter({
        type: 'Feature',
        properties: { placeId: 'vacio' },
        geometry: { type: 'Polygon', coordinates: [] },
      }),
    ).toBeNull();
    expect(
      featureCenter({
        type: 'Feature',
        properties: { placeId: 'invalido' },
        geometry: { type: 'Point', coordinates: [Number.NaN, 6.2] },
      }),
    ).toBeNull();
  });
});

describe('findFeature', () => {
  const collection: FeatureCollection = { type: 'FeatureCollection', features: [polygon] };

  it('finds a feature by place id', () => {
    expect(findFeature(collection, 'bloque-a')).toBe(polygon);
  });

  it('returns null when the place has no geometry', () => {
    expect(findFeature(collection, 'missing')).toBeNull();
    expect(findFeature(null, 'bloque-a')).toBeNull();
  });
});
