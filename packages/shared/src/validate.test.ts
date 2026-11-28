import { describe, expect, it } from 'vitest';
import { describeIssues, validateCampuses, validateCampusData, validateGeo, validatePlaces } from './validate';

const validCampus = {
  id: 'campus1',
  name: 'Campus Principal',
  short: 'Principal',
  center: [6.2177, -75.5918],
  zoom: 17,
};

const validPlace = {
  id: 'cafeteria',
  nombre: 'Cafetería Central',
  cat: 'comida',
  emoji: '🍽️',
  tags: ['cafe'],
  piso: 1,
  visitas: 2400,
};

const validGeo = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { placeId: 'cafeteria' },
      geometry: { type: 'Point', coordinates: [-75.5918, 6.2177] },
    },
  ],
};

describe('validateCampuses', () => {
  it('accepts a valid campus list', () => {
    const result = validateCampuses([validCampus]);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value[0]?.id).toBe('campus1');
  });

  it('rejects a non-array and an empty list', () => {
    expect(validateCampuses({}).ok).toBe(false);
    expect(validateCampuses([]).ok).toBe(false);
  });

  it('rejects duplicated ids', () => {
    const result = validateCampuses([validCampus, validCampus]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((issue) => issue.message.includes('id duplicado'))).toBe(true);
  });

  it('rejects out-of-range coordinates and invalid zoom', () => {
    expect(validateCampuses([{ ...validCampus, center: [91, 0] }]).ok).toBe(false);
    expect(validateCampuses([{ ...validCampus, center: [0, 181] }]).ok).toBe(false);
    expect(validateCampuses([{ ...validCampus, zoom: 99 }]).ok).toBe(false);
  });
});

describe('validatePlaces', () => {
  it('accepts a valid place list, including an empty one', () => {
    const result = validatePlaces([validPlace]);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value[0]?.cat).toBe('comida');
    expect(validatePlaces([]).ok).toBe(true);
  });

  it('rejects unknown categories', () => {
    const result = validatePlaces([{ ...validPlace, cat: 'biblioteca' }]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]?.path).toBe('places[0].cat');
  });

  it('rejects duplicated ids and malformed optional fields', () => {
    expect(validatePlaces([validPlace, validPlace]).ok).toBe(false);
    expect(validatePlaces([{ ...validPlace, piso: -1 }]).ok).toBe(false);
    expect(validatePlaces([{ ...validPlace, tags: 'cafe' }]).ok).toBe(false);
    expect(validatePlaces([{ ...validPlace, visitas: -5 }]).ok).toBe(false);
  });

  it('rejects an over-long emoji field', () => {
    expect(validatePlaces([{ ...validPlace, emoji: 'x'.repeat(20) }]).ok).toBe(false);
  });
});

describe('validateGeo', () => {
  it('accepts a valid FeatureCollection', () => {
    expect(validateGeo(validGeo).ok).toBe(true);
  });

  it('rejects missing placeId and unsupported geometry', () => {
    const missingId = {
      ...validGeo,
      features: [{ type: 'Feature', properties: {}, geometry: validGeo.features[0]?.geometry }],
    };
    expect(validateGeo(missingId).ok).toBe(false);

    const unsupported = {
      ...validGeo,
      features: [
        {
          type: 'Feature',
          properties: { placeId: 'x' },
          geometry: { type: 'LineString', coordinates: [] },
        },
      ],
    };
    expect(validateGeo(unsupported).ok).toBe(false);
  });

  it('rejects malformed polygons', () => {
    const badPolygon = {
      ...validGeo,
      features: [
        {
          type: 'Feature',
          properties: { placeId: 'cafeteria' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-75.59, 6.21],
                [-75.58, 6.21],
                [-75.59, 6.21],
              ],
            ],
          },
        },
      ],
    };
    expect(validateGeo(badPolygon).ok).toBe(false);
  });
});

describe('validateCampusData', () => {
  it('accepts a consistent payload and reports referential errors', () => {
    const ok = validateCampusData({ campuses: [validCampus], places: [validPlace], geo: validGeo });
    expect(ok.ok).toBe(true);

    const orphanGeo = {
      ...validGeo,
      features: [
        {
          type: 'Feature',
          properties: { placeId: 'no-existe' },
          geometry: { type: 'Point', coordinates: [-75.59, 6.21] },
        },
      ],
    };
    const failed = validateCampusData({ campuses: [validCampus], places: [validPlace], geo: orphanGeo });
    expect(failed.ok).toBe(false);
    if (!failed.ok) {
      expect(describeIssues(failed.issues).join('\n')).toContain('no existe en places.json');
    }
  });

  it('reports duplicated geometry for the same place', () => {
    const duplicated = {
      ...validGeo,
      features: [validGeo.features[0], validGeo.features[0]],
    };
    const result = validateCampusData({ campuses: [validCampus], places: [validPlace], geo: duplicated });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(describeIssues(result.issues).join('\n')).toContain('geometría duplicada');
  });
});
