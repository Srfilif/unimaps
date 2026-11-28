import { CAT_KEYS } from './categories';
import type { Campus, CategoryKey, FeatureCollection, GeoFeature, Place } from './types';

/**
 * Runtime validation for the campus data contract.
 *
 * Types are erased at build time, so a dataset edited by hand can violate the
 * contract without any compiler error. These validators are the runtime
 * counterpart: they are used by the client before accepting data and can be run
 * over a dataset in CI.
 *
 * Everything returned is a plain error issue (no warnings): an issue means the
 * payload must not be trusted.
 */

export interface ValidationIssue {
  /** JSON-ish path to the offending value, e.g. `places[3].cat`. */
  path: string;
  message: string;
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; issues: ValidationIssue[] };

export interface ValidatedCampusData {
  campuses: Campus[];
  places: Place[];
  geo: FeatureCollection;
}

/** Bounds the number of reported issues so a broken file cannot flood the UI. */
const MAX_ISSUES = 100;
/** Emoji can be a multi-codepoint sequence; 8 code points is generous. */
const MAX_EMOJI_LENGTH = 8;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const isInteger = (value: unknown): value is number => isFiniteNumber(value) && Number.isInteger(value);

const isLatitude = (value: number): boolean => value >= -90 && value <= 90;
const isLongitude = (value: number): boolean => value >= -180 && value <= 180;

const isValidCategory = (value: unknown): value is CategoryKey =>
  typeof value === 'string' && (CAT_KEYS as string[]).includes(value);

function addIssue(issues: ValidationIssue[], path: string, message: string): void {
  if (issues.length < MAX_ISSUES) issues.push({ path, message });
}

function succeed<T>(value: T): ValidationResult<T> {
  return { ok: true, value };
}

function fail<T>(path: string, message: string): ValidationResult<T> {
  return { ok: false, issues: [{ path, message }] };
}

function finish<T>(issues: ValidationIssue[], value: T): ValidationResult<T> {
  return issues.length > 0 ? { ok: false, issues } : succeed(value);
}

/** Human-readable, one line per issue: `path: message`. */
export function describeIssues(issues: ValidationIssue[]): string[] {
  return issues.map((issue) => `${issue.path}: ${issue.message}`);
}

function readEmoji(value: unknown, path: string, issues: ValidationIssue[]): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    addIssue(issues, path, 'debe ser una cadena de texto');
    return undefined;
  }
  if ([...value].length > MAX_EMOJI_LENGTH) {
    addIssue(issues, path, `no debe superar ${MAX_EMOJI_LENGTH} caracteres`);
    return undefined;
  }
  return value;
}

/** GeoJSON position: `[longitude, latitude]`. */
function validateGeoPosition(value: unknown, path: string, issues: ValidationIssue[]): boolean {
  if (!Array.isArray(value) || value.length !== 2) {
    addIssue(issues, path, 'debe ser [longitud, latitud]');
    return false;
  }
  const [lng, lat] = value;
  if (!isFiniteNumber(lng) || !isFiniteNumber(lat)) {
    addIssue(issues, path, 'sus coordenadas deben ser números finitos');
    return false;
  }
  if (!isLongitude(lng)) {
    addIssue(issues, path, `longitud ${lng} fuera de rango (-180..180)`);
    return false;
  }
  if (!isLatitude(lat)) {
    addIssue(issues, path, `latitud ${lat} fuera de rango (-90..90)`);
    return false;
  }
  return true;
}

function validateRing(value: unknown, path: string, issues: ValidationIssue[]): boolean {
  if (!Array.isArray(value) || value.length < 4) {
    addIssue(issues, path, 'un anillo necesita al menos 4 posiciones');
    return false;
  }
  let valid = true;
  value.forEach((position, index) => {
    if (!validateGeoPosition(position, `${path}[${index}]`, issues)) valid = false;
  });
  return valid;
}

function validateGeometry(value: unknown, path: string, issues: ValidationIssue[]): boolean {
  if (!isRecord(value)) {
    addIssue(issues, path, 'la geometría debe ser un objeto');
    return false;
  }
  const { type } = value;

  if (type === 'Point') {
    return validateGeoPosition(value.coordinates, `${path}.coordinates`, issues);
  }

  if (type === 'Polygon') {
    const { coordinates } = value;
    if (!Array.isArray(coordinates) || coordinates.length === 0) {
      addIssue(issues, `${path}.coordinates`, 'un polígono necesita al menos un anillo');
      return false;
    }
    let valid = true;
    coordinates.forEach((ring, index) => {
      if (!validateRing(ring, `${path}.coordinates[${index}]`, issues)) valid = false;
    });
    return valid;
  }

  if (type === 'MultiPolygon') {
    const { coordinates } = value;
    if (!Array.isArray(coordinates) || coordinates.length === 0) {
      addIssue(issues, `${path}.coordinates`, 'un multipolígono necesita al menos un polígono');
      return false;
    }
    let valid = true;
    coordinates.forEach((polygon, polygonIndex) => {
      if (!Array.isArray(polygon) || polygon.length === 0) {
        addIssue(issues, `${path}.coordinates[${polygonIndex}]`, 'cada polígono necesita al menos un anillo');
        valid = false;
        return;
      }
      polygon.forEach((ring, ringIndex) => {
        if (!validateRing(ring, `${path}.coordinates[${polygonIndex}][${ringIndex}]`, issues)) valid = false;
      });
    });
    return valid;
  }

  addIssue(issues, `${path}.type`, `geometría no soportada: ${String(type)}`);
  return false;
}

/**
 * Validate `campuses.json`: a non-empty array with unique ids.
 */
export function validateCampuses(input: unknown): ValidationResult<Campus[]> {
  if (!Array.isArray(input)) return fail('campuses', 'debe ser un arreglo de sedes');
  if (input.length === 0) return fail('campuses', 'debe contener al menos una sede');

  const issues: ValidationIssue[] = [];
  const campuses: Campus[] = [];
  const seenIds = new Set<string>();

  input.forEach((raw, index) => {
    const path = `campuses[${index}]`;
    if (!isRecord(raw)) {
      addIssue(issues, path, 'debe ser un objeto');
      return;
    }

    const before = issues.length;
    const { id, name, short, zoom, center } = raw;

    if (!isNonEmptyString(id)) {
      addIssue(issues, `${path}.id`, 'debe ser una cadena no vacía');
    } else if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      addIssue(issues, `${path}.id`, 'solo admite letras, números, guion y guion bajo');
    } else if (seenIds.has(id)) {
      addIssue(issues, `${path}.id`, `id duplicado: ${id}`);
    }

    if (!isNonEmptyString(name)) addIssue(issues, `${path}.name`, 'debe ser una cadena no vacía');
    if (!isNonEmptyString(short)) addIssue(issues, `${path}.short`, 'debe ser una cadena no vacía');

    if (!isInteger(zoom) || zoom < 1 || zoom > 24) {
      addIssue(issues, `${path}.zoom`, 'debe ser un entero entre 1 y 24');
    }

    let normalizedCenter: [number, number] | null = null;
    if (!Array.isArray(center) || center.length !== 2) {
      addIssue(issues, `${path}.center`, 'debe ser [latitud, longitud]');
    } else {
      const [lat, lng] = center;
      if (!isFiniteNumber(lat) || !isLatitude(lat)) {
        addIssue(issues, `${path}.center[0]`, 'la latitud debe ser un número entre -90 y 90');
      } else if (!isFiniteNumber(lng) || !isLongitude(lng)) {
        addIssue(issues, `${path}.center[1]`, 'la longitud debe ser un número entre -180 y 180');
      } else {
        normalizedCenter = [lat, lng];
      }
    }

    const emoji = readEmoji(raw.emoji, `${path}.emoji`, issues);

    if (issues.length !== before) return;

    seenIds.add(id as string);
    campuses.push({
      id: id as string,
      name: name as string,
      short: short as string,
      ...(emoji !== undefined ? { emoji } : {}),
      center: normalizedCenter as [number, number],
      zoom: zoom as number,
    });
  });

  return finish(issues, campuses);
}

/**
 * Validate `places.json`: a (possibly empty) array of points of interest with
 * unique ids and a known category.
 */
export function validatePlaces(input: unknown): ValidationResult<Place[]> {
  if (!Array.isArray(input)) return fail('places', 'debe ser un arreglo de lugares');

  const issues: ValidationIssue[] = [];
  const places: Place[] = [];
  const seenIds = new Set<string>();

  input.forEach((raw, index) => {
    const path = `places[${index}]`;
    if (!isRecord(raw)) {
      addIssue(issues, path, 'debe ser un objeto');
      return;
    }

    const before = issues.length;
    const { id, nombre, cat, desc, hrs, label } = raw;

    if (!isNonEmptyString(id)) {
      addIssue(issues, `${path}.id`, 'debe ser una cadena no vacía');
    } else if (seenIds.has(id)) {
      addIssue(issues, `${path}.id`, `id duplicado: ${id}`);
    }

    if (!isNonEmptyString(nombre)) addIssue(issues, `${path}.nombre`, 'debe ser una cadena no vacía');
    if (!isValidCategory(cat)) {
      addIssue(issues, `${path}.cat`, `categoría desconocida: ${String(cat)} (válidas: ${CAT_KEYS.join(', ')})`);
    }

    const emoji = readEmoji(raw.emoji, `${path}.emoji`, issues);
    if (emoji === undefined) {
      addIssue(issues, `${path}.emoji`, 'es obligatorio');
    }

    if (desc !== undefined && typeof desc !== 'string') {
      addIssue(issues, `${path}.desc`, 'debe ser una cadena de texto');
    }
    if (hrs !== undefined && typeof hrs !== 'string') {
      addIssue(issues, `${path}.hrs`, 'debe ser una cadena de texto');
    }
    if (label !== undefined && typeof label !== 'boolean') {
      addIssue(issues, `${path}.label`, 'debe ser un booleano');
    }

    const tags = raw.tags;
    if (tags !== undefined) {
      if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
        addIssue(issues, `${path}.tags`, 'debe ser un arreglo de cadenas');
      }
    }

    const piso = raw.piso;
    if (piso !== undefined && (!isInteger(piso) || piso < 0)) {
      addIssue(issues, `${path}.piso`, 'debe ser un entero no negativo');
    }

    const visitas = raw.visitas;
    if (visitas !== undefined && (!isFiniteNumber(visitas) || visitas < 0)) {
      addIssue(issues, `${path}.visitas`, 'debe ser un número no negativo');
    }

    if (issues.length !== before) return;

    seenIds.add(id as string);
    places.push({
      id: id as string,
      nombre: nombre as string,
      cat: cat as CategoryKey,
      emoji: emoji as string,
      ...(typeof desc === 'string' ? { desc } : {}),
      ...(Array.isArray(tags) ? { tags: tags as string[] } : {}),
      ...(typeof piso === 'number' ? { piso } : {}),
      ...(typeof hrs === 'string' ? { hrs } : {}),
      ...(typeof visitas === 'number' ? { visitas } : {}),
      ...(typeof label === 'boolean' ? { label } : {}),
    });
  });

  return finish(issues, places);
}

/**
 * Validate `geo.json`: a GeoJSON FeatureCollection whose features carry a
 * non-empty `placeId` and a supported geometry.
 */
export function validateGeo(input: unknown): ValidationResult<FeatureCollection> {
  if (!isRecord(input)) return fail('geo', 'debe ser un objeto GeoJSON');
  if (input.type !== 'FeatureCollection') {
    return fail('geo.type', 'debe ser "FeatureCollection"');
  }
  if (!Array.isArray(input.features)) {
    return fail('geo.features', 'debe ser un arreglo de features');
  }

  const issues: ValidationIssue[] = [];
  const features: GeoFeature[] = [];

  input.features.forEach((raw, index) => {
    const path = `geo.features[${index}]`;
    if (!isRecord(raw)) {
      addIssue(issues, path, 'debe ser un objeto');
      return;
    }
    if (raw.type !== 'Feature') {
      addIssue(issues, `${path}.type`, 'debe ser "Feature"');
      return;
    }
    if (!isRecord(raw.properties) || !isNonEmptyString(raw.properties.placeId)) {
      addIssue(issues, `${path}.properties.placeId`, 'debe ser una cadena no vacía');
      return;
    }
    if (!validateGeometry(raw.geometry, `${path}.geometry`, issues)) return;

    features.push(raw as unknown as GeoFeature);
  });

  return finish(issues, { type: 'FeatureCollection', features });
}

/**
 * Validate a full campus payload and the referential integrity between
 * `places.json` and `geo.json`.
 */
export function validateCampusData(input: {
  campuses: unknown;
  places: unknown;
  geo: unknown;
}): ValidationResult<ValidatedCampusData> {
  const campuses = validateCampuses(input.campuses);
  const places = validatePlaces(input.places);
  const geo = validateGeo(input.geo);

  const issues: ValidationIssue[] = [
    ...(campuses.ok ? [] : campuses.issues),
    ...(places.ok ? [] : places.issues),
    ...(geo.ok ? [] : geo.issues),
  ];

  if (campuses.ok && places.ok && geo.ok) {
    const placeIds = new Set(places.value.map((place) => place.id));
    const geometryIds = new Set<string>();

    geo.value.features.forEach((feature, index) => {
      const placeId = feature.properties.placeId;
      if (!placeIds.has(placeId)) {
        addIssue(issues, `geo.features[${index}].properties.placeId`, `no existe en places.json: ${placeId}`);
      }
      if (geometryIds.has(placeId)) {
        addIssue(issues, `geo.features[${index}].properties.placeId`, `geometría duplicada: ${placeId}`);
      }
      geometryIds.add(placeId);
    });
  }

  if (issues.length > 0) return { ok: false, issues };

  return succeed({
    campuses: (campuses as { ok: true; value: Campus[] }).value,
    places: (places as { ok: true; value: Place[] }).value,
    geo: (geo as { ok: true; value: FeatureCollection }).value,
  });
}
