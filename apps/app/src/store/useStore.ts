import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { StateStorage } from 'zustand/middleware';
import type { Campus, FeatureCollection, LayerKey, Place, Position } from '@unimaps/shared';

export interface Favorite {
  id: string;
  nombre: string;
  cat: string;
  emoji: string;
}

export interface SearchHistoryEntry {
  query: string;
  placeId: string;
  ts: number;
}

export interface Toast {
  id: number;
  msg: string;
  icon: string;
}

export interface RouteInfo {
  to: string;
  dist: string;
  time: string;
}

export type PanelView = 'favorites' | 'layers' | 'about';
export type NavKey = 'home' | 'search' | 'favs' | 'layers' | 'heat';
export type DataStatus = 'idle' | 'loading' | 'ready' | 'error';

export const DEFAULT_LAYERS: Record<LayerKey, boolean> = {
  academico: true,
  comida: true,
  administrativo: true,
  deporte: true,
  salud: true,
  servicio: true,
  transporte: true,
  labels: true,
  heatmap: false,
  routes: true,
};

export interface UniMapsState {
  // Preferences
  dark: boolean;
  setDark: (value: boolean) => void;
  toggleDark: () => void;

  // Favorites
  favorites: Favorite[];
  isFav: (id: string) => boolean;
  addFav: (place: Place) => void;
  removeFav: (id: string) => void;
  toggleFav: (place: Place) => boolean;

  // Search history
  searchHistory: SearchHistoryEntry[];
  addHistory: (query: string, placeId: string) => void;
  removeHistory: (index: number) => void;
  clearHistory: () => void;

  // Layer visibility
  layers: Record<LayerKey, boolean>;
  toggleLayer: (key: LayerKey) => void;
  setLayer: (key: LayerKey, value: boolean) => void;

  // Active campus
  activeCampus: Campus | null;
  setActiveCampus: (campus: Campus) => void;

  // Campus data (loaded asynchronously)
  campusList: Campus[];
  setCampusList: (list: Campus[]) => void;

  campusGeo: FeatureCollection | null;
  setCampusGeo: (geo: FeatureCollection) => void;

  campusPlaces: Place[];
  setCampusPlaces: (places: Place[]) => void;

  // Data loading state (never persisted)
  dataStatus: DataStatus;
  dataError: string | null;
  dataIssues: string[];
  dataReloadToken: number;
  setDataState: (state: { status: DataStatus; error?: string | null; issues?: string[] }) => void;
  reloadData: () => void;

  // Selected place
  selectedPlace: Place | null;
  setSelectedPlace: (place: Place) => void;
  clearSelectedPlace: () => void;

  // Detail sheet
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;

  // Side panel
  panelOpen: boolean;
  panelView: PanelView;
  openPanel: (view?: PanelView) => void;
  closePanel: () => void;

  // Route
  routeInfo: RouteInfo | null;
  setRouteInfo: (info: RouteInfo) => void;
  clearRouteInfo: () => void;
  routePickerOpen: boolean;
  setRoutePickerOpen: (open: boolean) => void;

  // User location
  userLoc: Position | null;
  setUserLoc: (location: Position | null) => void;
  trackingGPS: boolean;
  setTrackingGPS: (tracking: boolean) => void;

  // Compass
  compassAngle: number;
  setCompassAngle: (angle: number) => void;

  // UI toggles
  legendVisible: boolean;
  toggleLegend: () => void;
  layerPanelVisible: boolean;
  toggleLayerPanel: () => void;
  announcementVisible: boolean;
  hideAnnouncement: () => void;

  // Loading
  mapReady: boolean;
  setMapReady: (ready: boolean) => void;

  // Toasts
  toasts: Toast[];
  addToast: (msg: string, icon?: string, ms?: number) => void;

  // Active bottom navigation entry
  activeNav: NavKey;
  setActiveNav: (nav: NavKey) => void;
}

type PersistedState = Pick<UniMapsState, 'dark' | 'favorites' | 'searchHistory' | 'layers'>;

const STORAGE_KEY = 'unimaps-storage';
/** Key used by the pre-rebrand application; migrated transparently on first read. */
const LEGACY_STORAGE_KEY = 'campusmap-storage';

const isBrowser = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

const legacyAwareStorage: StateStorage = {
  getItem: (name) => {
    if (!isBrowser) return null;

    const current = window.localStorage.getItem(name);
    if (current) return current;

    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!legacy) return null;

    window.localStorage.setItem(name, legacy);
    return legacy;
  },
  setItem: (name, value) => {
    if (isBrowser) window.localStorage.setItem(name, value);
  },
  removeItem: (name) => {
    if (isBrowser) window.localStorage.removeItem(name);
  },
};

export const useStore = create<UniMapsState>()(
  persist(
    (set, get) => ({
      // ---------------------------------------------------------------- preferences
      dark: isBrowser ? window.matchMedia('(prefers-color-scheme: dark)').matches : false,
      setDark: (value) => set({ dark: value }),
      toggleDark: () => set((state) => ({ dark: !state.dark })),

      // ---------------------------------------------------------------- favorites
      favorites: [],
      isFav: (id) => get().favorites.some((favorite) => favorite.id === id),
      addFav: (place) =>
        set((state) => ({
          favorites: state.favorites.some((favorite) => favorite.id === place.id)
            ? state.favorites
            : [{ id: place.id, nombre: place.nombre, cat: place.cat, emoji: place.emoji }, ...state.favorites].slice(
                0,
                30,
              ),
        })),
      removeFav: (id) => set((state) => ({ favorites: state.favorites.filter((favorite) => favorite.id !== id) })),
      toggleFav: (place) => {
        const isFavorite = get().favorites.some((favorite) => favorite.id === place.id);
        if (isFavorite) get().removeFav(place.id);
        else get().addFav(place);
        return !isFavorite;
      },

      // ---------------------------------------------------------------- search history
      searchHistory: [],
      addHistory: (query, placeId) =>
        set((state) => ({
          searchHistory: [
            { query: query.slice(0, 60), placeId, ts: Date.now() },
            ...state.searchHistory.filter((entry) => entry.query !== query),
          ].slice(0, 10),
        })),
      removeHistory: (index) =>
        set((state) => ({ searchHistory: state.searchHistory.filter((_, entryIndex) => entryIndex !== index) })),
      clearHistory: () => set({ searchHistory: [] }),

      // ---------------------------------------------------------------- layers
      layers: { ...DEFAULT_LAYERS },
      toggleLayer: (key) => set((state) => ({ layers: { ...state.layers, [key]: !state.layers[key] } })),
      setLayer: (key, value) => set((state) => ({ layers: { ...state.layers, [key]: value } })),

      // ---------------------------------------------------------------- campus data
      activeCampus: null,
      setActiveCampus: (campus) => set({ activeCampus: campus }),

      campusList: [],
      setCampusList: (list) => set({ campusList: list }),

      campusGeo: null,
      setCampusGeo: (geo) => set({ campusGeo: geo }),

      campusPlaces: [],
      setCampusPlaces: (places) => set({ campusPlaces: places }),

      dataStatus: 'idle',
      dataError: null,
      dataIssues: [],
      dataReloadToken: 0,
      setDataState: ({ status, error = null, issues = [] }) =>
        set({ dataStatus: status, dataError: error, dataIssues: issues }),
      reloadData: () => set((state) => ({ dataReloadToken: state.dataReloadToken + 1 })),

      // ---------------------------------------------------------------- selection & panels
      selectedPlace: null,
      setSelectedPlace: (place) => set({ selectedPlace: place }),
      clearSelectedPlace: () => set({ selectedPlace: null }),

      sheetOpen: false,
      setSheetOpen: (open) => set({ sheetOpen: open }),

      panelOpen: false,
      panelView: 'favorites',
      openPanel: (view = 'favorites') => set({ panelOpen: true, panelView: view }),
      closePanel: () => set({ panelOpen: false }),

      // ---------------------------------------------------------------- routing
      routeInfo: null,
      setRouteInfo: (info) => set({ routeInfo: info }),
      clearRouteInfo: () => set({ routeInfo: null }),
      routePickerOpen: false,
      setRoutePickerOpen: (open) => set({ routePickerOpen: open }),

      // ---------------------------------------------------------------- geolocation & compass
      userLoc: null,
      setUserLoc: (location) => set({ userLoc: location }),
      trackingGPS: false,
      setTrackingGPS: (tracking) => set({ trackingGPS: tracking }),

      compassAngle: 0,
      setCompassAngle: (angle) => set({ compassAngle: angle }),

      // ---------------------------------------------------------------- UI toggles
      legendVisible: true,
      toggleLegend: () => set((state) => ({ legendVisible: !state.legendVisible })),

      layerPanelVisible: false,
      toggleLayerPanel: () => set((state) => ({ layerPanelVisible: !state.layerPanelVisible })),

      announcementVisible: true,
      hideAnnouncement: () => set({ announcementVisible: false }),

      mapReady: false,
      setMapReady: (ready) => set({ mapReady: ready }),

      // ---------------------------------------------------------------- toasts
      toasts: [],
      addToast: (msg, icon = 'ℹ️', ms = 3200) => {
        const id = Date.now() + Math.random();
        set((state) => ({ toasts: [...state.toasts, { id, msg, icon }] }));
        setTimeout(() => {
          set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
        }, ms);
      },

      // ---------------------------------------------------------------- navigation
      activeNav: 'home',
      setActiveNav: (nav) => set({ activeNav: nav }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage<PersistedState>(() => legacyAwareStorage),
      // Version 0 payloads come from the pre-rebrand app and share the same
      // persisted shape, so they are accepted as-is.
      migrate: (persistedState) => persistedState as PersistedState,
      partialize: (state): PersistedState => ({
        dark: state.dark,
        favorites: state.favorites,
        searchHistory: state.searchHistory,
        layers: state.layers,
      }),
    },
  ),
);
