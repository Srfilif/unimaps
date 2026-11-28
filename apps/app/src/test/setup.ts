import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library auto-cleanup relies on globals, which this project disables.
afterEach(() => {
  cleanup();
});

// jsdom does not implement matchMedia, which the theme store reads on startup.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

/**
 * Node 25 ships an experimental `localStorage` global that shadows jsdom's
 * Storage implementation inside the Vitest environment. Install a small
 * in-memory Storage so store persistence can be tested deterministically.
 */
class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

for (const storageKey of ['localStorage', 'sessionStorage'] as const) {
  Object.defineProperty(window, storageKey, {
    configurable: true,
    value: new MemoryStorage(),
  });
}
