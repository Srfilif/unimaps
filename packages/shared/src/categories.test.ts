import { describe, expect, it } from 'vitest';
import { CATEGORIES, CAT_KEYS, DEFAULT_CAT, getCat } from './categories';

describe('categories', () => {
  it('exposes one stable key per supported category', () => {
    expect(CAT_KEYS).toEqual(['academico', 'comida', 'administrativo', 'deporte', 'salud', 'servicio', 'transporte']);
  });

  it('resolves categories case-insensitively', () => {
    expect(getCat('COMIDA')).toBe(CATEGORIES.comida);
  });

  it('falls back to the neutral default for unknown or empty categories', () => {
    expect(getCat('desconocida')).toBe(DEFAULT_CAT);
    expect(getCat(undefined)).toBe(DEFAULT_CAT);
    expect(getCat(null)).toBe(DEFAULT_CAT);
  });

  it('provides color, label and emoji metadata for every category', () => {
    for (const style of Object.values(CATEGORIES)) {
      expect(style.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(style.label.length).toBeGreaterThan(0);
      expect(style.emoji.length).toBeGreaterThan(0);
    }
  });
});
