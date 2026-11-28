import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_LAYERS, useStore } from './useStore';

const place = { id: 'cafeteria', nombre: 'Cafetería', cat: 'comida', emoji: '🍽️' };

describe('useStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useStore.setState({
      favorites: [],
      searchHistory: [],
      layers: { ...DEFAULT_LAYERS },
      dark: false,
    });
  });

  it('adds, reports and removes favorites', () => {
    expect(useStore.getState().toggleFav(place)).toBe(true);
    expect(useStore.getState().isFav(place.id)).toBe(true);
    expect(useStore.getState().favorites).toHaveLength(1);

    expect(useStore.getState().toggleFav(place)).toBe(false);
    expect(useStore.getState().isFav(place.id)).toBe(false);
    expect(useStore.getState().favorites).toHaveLength(0);
  });

  it('keeps at most ten search history entries and deduplicates queries', () => {
    for (let index = 0; index < 12; index += 1) {
      useStore.getState().addHistory(`consulta-${index}`, `place-${index}`);
    }

    const history = useStore.getState().searchHistory;
    expect(history).toHaveLength(10);
    expect(history[0]?.query).toBe('consulta-11');

    useStore.getState().addHistory('consulta-11', 'place-11');
    expect(useStore.getState().searchHistory.filter((entry) => entry.query === 'consulta-11')).toHaveLength(1);
  });

  it('toggles and sets individual layers without mutating the others', () => {
    useStore.getState().toggleLayer('heatmap');
    expect(useStore.getState().layers.heatmap).toBe(true);
    expect(useStore.getState().layers.academico).toBe(true);

    useStore.getState().setLayer('academico', false);
    expect(useStore.getState().layers.academico).toBe(false);
  });

  it('migrates the legacy campusmap-storage key on rehydration', async () => {
    // Persist writes on every setState, so clear the new key before simulating
    // a first load of the rebranded app.
    window.localStorage.clear();
    window.localStorage.setItem(
      'campusmap-storage',
      JSON.stringify({
        state: { dark: true, favorites: [place], searchHistory: [], layers: DEFAULT_LAYERS },
        version: 0,
      }),
    );

    await useStore.persist.rehydrate();

    expect(window.localStorage.getItem('unimaps-storage')).not.toBeNull();
    expect(useStore.getState().dark).toBe(true);
    expect(useStore.getState().favorites).toHaveLength(1);
  });
});
