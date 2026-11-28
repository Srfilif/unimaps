import type { CategoryKey, CategoryStyle } from './types';

/**
 * Category configuration — single source of truth for colors, labels and icons.
 * Keys are persisted in localStorage as map layer names, so they must stay stable.
 */
export const CATEGORIES: Record<CategoryKey, CategoryStyle> = {
  academico: {
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.14)',
    border: 'rgba(59,130,246,0.4)',
    label: 'Académico',
    emoji: '🎓',
  },
  comida: {
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.14)',
    border: 'rgba(239,68,68,0.4)',
    label: 'Comida',
    emoji: '🍽️',
  },
  administrativo: {
    color: '#10b981',
    bg: 'rgba(16,185,129,0.14)',
    border: 'rgba(16,185,129,0.4)',
    label: 'Administrativo',
    emoji: '🏛️',
  },
  deporte: {
    color: '#f97316',
    bg: 'rgba(249,115,22,0.14)',
    border: 'rgba(249,115,22,0.4)',
    label: 'Deporte',
    emoji: '🏃',
  },
  salud: {
    color: '#ec4899',
    bg: 'rgba(236,72,153,0.14)',
    border: 'rgba(236,72,153,0.4)',
    label: 'Salud',
    emoji: '🏥',
  },
  servicio: {
    color: '#8b5cf6',
    bg: 'rgba(139,92,246,0.14)',
    border: 'rgba(139,92,246,0.4)',
    label: 'Servicio',
    emoji: '🧰',
  },
  transporte: {
    color: '#64748b',
    bg: 'rgba(100,116,139,0.14)',
    border: 'rgba(100,116,139,0.4)',
    label: 'Transporte',
    emoji: '🚌',
  },
};

export const DEFAULT_CAT: CategoryStyle = {
  color: '#6366f1',
  bg: 'rgba(99,102,241,0.14)',
  border: 'rgba(99,102,241,0.4)',
  label: 'Lugar',
  emoji: '📍',
};

export const CAT_KEYS = Object.keys(CATEGORIES) as CategoryKey[];

/**
 * Resolve a category style by name, falling back to the neutral default.
 */
export function getCat(cat?: string | null): CategoryStyle {
  if (!cat) return DEFAULT_CAT;
  return CATEGORIES[cat.toLowerCase() as CategoryKey] ?? DEFAULT_CAT;
}
