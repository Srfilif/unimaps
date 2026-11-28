import { useEffect, useRef } from 'react';
import { buildIndex, describeIssues, validateCampuses, validateCampusData } from '@unimaps/shared';

import { useStore } from '../store/useStore';

const CAMPUSES_URL = '/data/campuses.json';

/** Fetch a URL and turn every non-JSON response into an actionable error. */
async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`${url} respondió HTTP ${response.status}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `${url} devolvió "${contentType || 'sin content-type'}" en lugar de JSON. ` +
        'Comprueba que el dataset está publicado: el servidor no debe responder con index.html.',
    );
  }

  return response.json();
}

const isAbortError = (error: unknown): boolean => (error instanceof DOMException ? error.name === 'AbortError' : false);

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Error desconocido al cargar datos';

/**
 * Loads campuses.json on mount, then geo.json + places.json for the active
 * campus.
 *
 * Every payload is validated before it reaches the store, failures become a
 * persistent error state with a retry action, and in-flight requests are
 * aborted when the campus changes or the component unmounts.
 */
export function useCampusData() {
  // Type comes from the shared package so the app does not depend on fuse.js.
  const fuseRef = useRef<ReturnType<typeof buildIndex> | null>(null);

  const setCampusList = useStore((state) => state.setCampusList);
  const setActiveCampus = useStore((state) => state.setActiveCampus);
  const setCampusGeo = useStore((state) => state.setCampusGeo);
  const setCampusPlaces = useStore((state) => state.setCampusPlaces);
  const setDataState = useStore((state) => state.setDataState);
  const addToast = useStore((state) => state.addToast);
  const activeCampusId = useStore((state) => state.activeCampus?.id ?? null);
  const dataReloadToken = useStore((state) => state.dataReloadToken);

  // ── 1. Load the campus list ────────────────────────────────────────────────
  useEffect(() => {
    const controller = new AbortController();
    setDataState({ status: 'loading' });

    fetchJson(CAMPUSES_URL, controller.signal)
      .then((payload) => {
        const result = validateCampuses(payload);
        if (!result.ok) {
          setDataState({
            status: 'error',
            error: `${CAMPUSES_URL} no cumple el contrato de datos`,
            issues: describeIssues(result.issues),
          });
          addToast('El listado de sedes no es válido', '⚠️');
          return;
        }

        setCampusList(result.value);
        if (!useStore.getState().activeCampus) {
          // `?sede=<id>` restores a shared campus; otherwise the first one wins.
          const requestedId = new URLSearchParams(window.location.search).get('sede');
          const requestedCampus = requestedId ? result.value.find((campus) => campus.id === requestedId) : undefined;
          const initialCampus = requestedCampus ?? result.value[0];
          if (initialCampus) setActiveCampus(initialCampus);
        }
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setDataState({ status: 'error', error: errorMessage(error) });
        addToast('Error cargando sedes', '⚠️');
      });

    return () => controller.abort();
  }, [addToast, dataReloadToken, setActiveCampus, setCampusList, setDataState]);

  // ── 2. Load geo + places when the active campus changes ────────────────────
  useEffect(() => {
    if (!activeCampusId) return;

    const controller = new AbortController();
    const base = `/data/campuses/${activeCampusId}`;

    fuseRef.current = null;
    setCampusGeo({ type: 'FeatureCollection', features: [] });
    setCampusPlaces([]);
    setDataState({ status: 'loading' });

    Promise.all([fetchJson(`${base}/geo.json`, controller.signal), fetchJson(`${base}/places.json`, controller.signal)])
      .then(([geoPayload, placesPayload]) => {
        const campus = useStore.getState().activeCampus;
        if (!campus || campus.id !== activeCampusId) return;

        const result = validateCampusData({
          campuses: [campus],
          places: placesPayload,
          geo: geoPayload,
        });

        if (!result.ok) {
          setDataState({
            status: 'error',
            error: `Los datos de ${campus.name} no cumplen el contrato`,
            issues: describeIssues(result.issues),
          });
          addToast('Los datos del campus no son válidos', '⚠️');
          return;
        }

        setCampusGeo(result.value.geo);
        setCampusPlaces(result.value.places);
        fuseRef.current = buildIndex(result.value.places);
        setDataState({ status: 'ready' });
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setDataState({ status: 'error', error: errorMessage(error) });
        addToast('Error cargando datos del campus', '⚠️');
      });

    return () => controller.abort();
  }, [activeCampusId, addToast, dataReloadToken, setCampusGeo, setCampusPlaces, setDataState]);

  return { fuseRef };
}
