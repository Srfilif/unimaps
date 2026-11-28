import Fuse from 'fuse.js';
import { featureCenter, findFeature, haversine } from './geo';
import type { CategoryKey, FeatureCollection, Place, Position } from './types';

/** Keyword groups used to infer what the student is actually looking for. */
const INTENTS = {
  cerca: ['cerca', 'cercano', 'proximo', 'mas cerca', 'near', 'siguiente'],
  comida: ['comer', 'comida', 'almuerzo', 'cafeteria', 'hambre', 'cafe', 'restaurante'],
  bano: ['baño', 'bano', 'wc', 'sanitario', 'restroom', 'servicio'],
  deporte: ['ejercicio', 'gym', 'deporte', 'piscina', 'correr', 'nadar', 'gimnasio'],
  salud: ['medico', 'enfermera', 'urgencia', 'salud', 'duele', 'doctor'],
  ruta: ['llegar', 'ruta', 'como ir', 'camino', 'direccion', 'navegar'],
} satisfies Record<string, string[]>;

export type Intent = keyof typeof INTENTS;

/** Normalize accents and casing so "cafetería" matches "cafeteria". */
export const normalize = (value: string | null | undefined): string =>
  (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/**
 * Detect the user intent behind a free-text query.
 */
export function detectIntent(query: string): Intent | null {
  const normalized = normalize(query);

  for (const [intent, keywords] of Object.entries(INTENTS)) {
    if (keywords.some((keyword) => normalized.includes(normalize(keyword)))) {
      return intent as Intent;
    }
  }

  return null;
}

/** Category boosting applied when an intent is detected. */
const INTENT_CAT: Partial<Record<Intent, CategoryKey>> = {
  comida: 'comida',
  bano: 'servicio',
  deporte: 'deporte',
  salud: 'salud',
};

/**
 * Build the Fuse.js index for a campus place list.
 */
export function buildIndex(places: Place[]): Fuse<Place> {
  return new Fuse(places, {
    keys: [
      { name: 'nombre', weight: 0.5 },
      { name: 'tags', weight: 0.3 },
      { name: 'desc', weight: 0.1 },
      { name: 'cat', weight: 0.1 },
    ],
    threshold: 0.4,
    distance: 120,
    minMatchCharLength: 2,
    includeScore: true,
    shouldSort: true,
    ignoreLocation: true,
    useExtendedSearch: false,
  });
}

/**
 * Search places combining fuzzy matching, intent detection and optional
 * proximity ranking.
 */
export function aiSearch(
  query: string,
  fuseIndex: Fuse<Place>,
  geo: FeatureCollection | null,
  userLoc: Position | null,
  limit = 8,
): Place[] {
  if (!query || query.trim().length < 2) return [];

  const intent = detectIntent(query);
  const boostedCat = intent ? INTENT_CAT[intent] : undefined;

  let results = fuseIndex.search(query, { limit: 20 });

  // Category boost: results matching the detected intent move to the front.
  if (boostedCat) {
    const boosted = results.filter((result) => result.item.cat === boostedCat);
    const rest = results.filter((result) => result.item.cat !== boostedCat);
    results = [...boosted, ...rest];
  }

  // Spatial re-ranking for "near me" style queries.
  let sorted = results.map((result) => result.item);
  if (intent === 'cerca' && userLoc) {
    const origin = userLoc;
    const distanceTo = (place: Place): number => {
      const feature = findFeature(geo, place.id);
      const center = feature ? featureCenter(feature) : null;
      return center ? haversine(origin, center) : Infinity;
    };

    sorted = sorted.sort((a, b) => distanceTo(a) - distanceTo(b));
  }

  return sorted.slice(0, limit);
}
