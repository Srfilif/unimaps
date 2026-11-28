import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCampusData } from './useCampusData';
import { useStore } from '../store/useStore';
import { campusesFixture, geoFixture, placesFixture } from '../test/fixtures';

interface FakeResponseOptions {
  status?: number;
  contentType?: string;
}

function fakeResponse(body: unknown, { status = 200, contentType = 'application/json' }: FakeResponseOptions = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) => (name.toLowerCase() === 'content-type' ? contentType : null),
    },
    json: async () => body,
  };
}

function mockFetch(routes: Record<string, () => ReturnType<typeof fakeResponse>>) {
  const mock = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    const handler = routes[url];
    if (!handler) throw new Error(`Unexpected fetch: ${url}`);
    return handler();
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}

const initialState = {
  activeCampus: null,
  campusList: [],
  campusGeo: null,
  campusPlaces: [],
  dataStatus: 'idle' as const,
  dataError: null,
  dataIssues: [],
  dataReloadToken: 0,
  selectedPlace: null,
};

beforeEach(() => {
  useStore.setState(initialState);
});

afterEach(() => {
  vi.unstubAllGlobals();
  useStore.setState(initialState);
});

describe('useCampusData', () => {
  it('loads and validates campuses, places and geometry', async () => {
    mockFetch({
      '/data/campuses.json': () => fakeResponse(campusesFixture),
      '/data/campuses/test-campus/geo.json': () => fakeResponse(geoFixture),
      '/data/campuses/test-campus/places.json': () => fakeResponse(placesFixture),
    });

    const { result } = renderHook(() => useCampusData());

    await waitFor(() => expect(useStore.getState().dataStatus).toBe('ready'));

    expect(useStore.getState().campusPlaces).toHaveLength(2);
    expect(useStore.getState().campusGeo?.features).toHaveLength(2);
    expect(useStore.getState().dataError).toBeNull();
    expect(result.current.fuseRef.current).not.toBeNull();
  });

  it('reports the SPA-fallback HTML response as an actionable error', async () => {
    mockFetch({
      '/data/campuses.json': () => fakeResponse('<!doctype html>', { contentType: 'text/html' }),
    });

    renderHook(() => useCampusData());

    await waitFor(() => expect(useStore.getState().dataStatus).toBe('error'));
    expect(useStore.getState().dataError).toContain('index.html');
  });

  it('reports HTTP failures without throwing', async () => {
    mockFetch({
      '/data/campuses.json': () => fakeResponse(null, { status: 500 }),
    });

    renderHook(() => useCampusData());

    await waitFor(() => expect(useStore.getState().dataStatus).toBe('error'));
    expect(useStore.getState().dataError).toContain('HTTP 500');
  });

  it('rejects invalid places and exposes the validation issues', async () => {
    mockFetch({
      '/data/campuses.json': () => fakeResponse(campusesFixture),
      '/data/campuses/test-campus/geo.json': () => fakeResponse(geoFixture),
      '/data/campuses/test-campus/places.json': () => fakeResponse([{ ...placesFixture[0], cat: 'biblioteca' }]),
    });

    renderHook(() => useCampusData());

    await waitFor(() => expect(useStore.getState().dataStatus).toBe('error'));
    expect(useStore.getState().dataIssues.join('\n')).toContain('cat');
    expect(useStore.getState().campusPlaces).toHaveLength(0);
  });

  it('retries when reloadData is called', async () => {
    let calls = 0;
    mockFetch({
      '/data/campuses.json': () => {
        calls += 1;
        return calls === 1 ? fakeResponse(null, { status: 503 }) : fakeResponse(campusesFixture);
      },
      '/data/campuses/test-campus/geo.json': () => fakeResponse(geoFixture),
      '/data/campuses/test-campus/places.json': () => fakeResponse(placesFixture),
    });

    renderHook(() => useCampusData());
    await waitFor(() => expect(useStore.getState().dataStatus).toBe('error'));

    useStore.getState().reloadData();
    await waitFor(() => expect(useStore.getState().dataStatus).toBe('ready'));
  });
});
