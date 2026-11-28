import type { Campus, FeatureCollection, Place } from '@unimaps/shared';

/**
 * Minimal, clearly synthetic data for tests. It is not campus content: it
 * exists so data-loading, validation and map logic can be exercised without a
 * real dataset.
 */
export const campusesFixture: Campus[] = [
  {
    id: 'test-campus',
    name: 'Campus de Prueba',
    short: 'Prueba',
    center: [6.2177, -75.5918],
    zoom: 17,
  },
];

export const placesFixture: Place[] = [
  {
    id: 'cafeteria',
    nombre: 'Cafetería de Prueba',
    cat: 'comida',
    emoji: '🍽️',
    desc: 'Solo para tests.',
    tags: ['cafe'],
    piso: 1,
    visitas: 120,
    label: true,
  },
  {
    id: 'bloque',
    nombre: 'Bloque de Prueba',
    cat: 'academico',
    emoji: '🎓',
  },
];

export const geoFixture: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { placeId: 'cafeteria' },
      geometry: { type: 'Point', coordinates: [-75.5918, 6.2177] },
    },
    {
      type: 'Feature',
      properties: { placeId: 'bloque' },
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
    },
  ],
};
