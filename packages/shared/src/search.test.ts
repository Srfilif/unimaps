import { describe, expect, it } from 'vitest';
import { aiSearch, buildIndex, detectIntent, normalize } from './search';
import type { FeatureCollection, Place } from './types';

const places: Place[] = [
  {
    id: 'cafeteria',
    nombre: 'Cafetería Central',
    cat: 'comida',
    emoji: '🍽️',
    tags: ['cafe', 'comida', 'cerca'],
    desc: 'Almuerzos y café',
  },
  {
    id: 'biblioteca',
    nombre: 'Biblioteca Central',
    cat: 'academico',
    emoji: '📚',
    tags: ['estudio', 'cerca'],
  },
  {
    id: 'bano-a',
    nombre: 'Baño Bloque A',
    cat: 'servicio',
    emoji: '🚻',
    tags: ['sanitario', 'cerca'],
  },
];

const geo: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { placeId: 'cafeteria' },
      geometry: { type: 'Point', coordinates: [-75.5918, 6.2177] },
    },
    {
      type: 'Feature',
      properties: { placeId: 'biblioteca' },
      geometry: { type: 'Point', coordinates: [-75.5818, 6.2177] },
    },
    {
      type: 'Feature',
      properties: { placeId: 'bano-a' },
      geometry: { type: 'Point', coordinates: [-75.5919, 6.2178] },
    },
  ],
};

describe('normalize', () => {
  it('removes accents and casing', () => {
    expect(normalize('Cafetería')).toBe('cafeteria');
    expect(normalize(undefined)).toBe('');
  });
});

describe('detectIntent', () => {
  it('detects food, health and route intents', () => {
    expect(detectIntent('quiero comer algo')).toBe('comida');
    expect(detectIntent('necesito un médico')).toBe('salud');
    expect(detectIntent('cómo llegar a la biblioteca')).toBe('ruta');
  });

  it('detects proximity intent with accents', () => {
    expect(detectIntent('baño más cercano')).toBe('cerca');
  });

  it('returns null for neutral queries', () => {
    expect(detectIntent('bloque 14')).toBeNull();
  });
});

describe('aiSearch', () => {
  const index = buildIndex(places);

  it('ignores queries shorter than two characters', () => {
    expect(aiSearch('c', index, geo, null)).toEqual([]);
  });

  it('finds places without requiring accents', () => {
    const [first] = aiSearch('CAFETERIA', index, geo, null);
    expect(first?.id).toBe('cafeteria');
  });

  it('boosts the category implied by the intent', () => {
    const results = aiSearch('comida', index, geo, null);
    expect(results[0]?.cat).toBe('comida');
  });

  it('re-ranks "cerca" queries by distance from the user', () => {
    const results = aiSearch('cerca', index, geo, [6.2178, -75.5919]);
    expect(results[0]?.id).toBe('bano-a');
  });

  it('respects the result limit', () => {
    expect(aiSearch('cerca', index, geo, null, 2)).toHaveLength(2);
  });
});
