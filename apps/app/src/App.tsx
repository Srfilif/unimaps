import { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Place } from '@unimaps/shared';
import { featureCenter } from '@unimaps/shared';

import { useCampusData } from './hooks/useCampusData';
import { useLeafletMap } from './hooks/useLeafletMap';
import { useStore } from './store/useStore';

import CampusBar from './components/CampusBar';
import DataErrorPanel from './components/DataErrorPanel';
import DetailSheet from './components/DetailSheet';
import Header from './components/Header';
import Legend, { LayerPanel } from './components/Legend';
import MapControls from './components/MapControls';
import SidePanel from './components/SidePanel';
import { AnnouncementBar, BottomNav, HeatmapBadge, Loader, ToastStack, WelcomePopup } from './components/UI';

import './styles/global.css';
import './styles/a11y.css';

export default function App() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  const { dark, announcementVisible, campusGeo, activeCampus } = useStore(
    useShallow((state) => ({
      dark: state.dark,
      announcementVisible: state.announcementVisible,
      campusGeo: state.campusGeo,
      activeCampus: state.activeCampus,
    })),
  );

  // Loads campuses.json, then the active campus geo.json + places.json.
  const { fuseRef } = useCampusData();

  // Leaflet map lifecycle and map-level actions.
  const {
    openPlaceById,
    startGPS,
    stopGPS,
    enableCompass,
    drawRoute,
    clearRoute,
    pickPointOnMap,
    zoomIn,
    zoomOut,
    flyHome,
  } = useLeafletMap(mapContainerRef);

  // Fixed overlay offsets so the stacked bars never overlap.
  const announceH = announcementVisible ? 32 : 0;
  const headerTop = announceH;
  const campusTop = announceH + 60;
  const ctrlsTop = announceH + 60 + 46 + 14;

  const handleRouteFromPlace = (fromPlace: Place, toPlace: Place) => {
    const fromFeature = campusGeo?.features.find((feature) => feature.properties.placeId === fromPlace.id);
    if (!fromFeature) return;

    const center = featureCenter(fromFeature);
    if (!center) {
      useStore.getState().addToast('Ese lugar no tiene una ubicación en el mapa', '⚠️');
      return;
    }

    drawRoute(center, toPlace);
  };

  // Keep the active campus shareable without overloading the history stack.
  useEffect(() => {
    if (!activeCampus) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('sede') === activeCampus.id) return;
    url.searchParams.set('sede', activeCampus.id);
    window.history.replaceState(null, '', url.toString());
  }, [activeCampus]);

  // Deep-link support: ?lugar=placeId
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const placeId = params.get('lugar');
    if (!placeId) return;

    // `openPlaceById` writes to the store, which would re-enter this listener.
    // The flag makes the deep link strictly one-shot.
    let handled = false;
    const openIfLoaded = () => {
      if (handled) return true;
      const place = useStore.getState().campusPlaces.find((candidate) => candidate.id === placeId);
      if (!place) return false;
      handled = true;
      openPlaceById(place);
      return true;
    };

    if (openIfLoaded()) return;

    const unsubscribe = useStore.subscribe(() => {
      if (openIfLoaded()) unsubscribe();
    });

    return unsubscribe;
    // openPlaceById is stable enough for this one-shot deep link resolution.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={dark ? 'dark' : ''} style={{ position: 'fixed', inset: 0 }}>
      {/* Map canvas */}
      <div id="leaflet-map" ref={mapContainerRef} />

      {/* Overlaid UI */}
      <AnnouncementBar />

      <Header fuseRef={fuseRef} onSelectPlace={openPlaceById} style={{ top: headerTop }} />

      <CampusBar topOffset={campusTop} />

      <MapControls
        topOffset={ctrlsTop}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onStartGPS={startGPS}
        onStopGPS={stopGPS}
        onEnableCompass={enableCompass}
      />

      <HeatmapBadge topOffset={ctrlsTop - 6} />

      <Legend />

      <LayerPanel bottomOffset="calc(var(--nav-h) + 210px)" />

      <DetailSheet
        onRoute={drawRoute}
        onClearRoute={clearRoute}
        onPickPoint={pickPointOnMap}
        onRouteFromPlace={handleRouteFromPlace}
      />

      <SidePanel onOpenPlace={openPlaceById} />

      <BottomNav onHome={flyHome} onSearch={() => document.querySelector('input')?.focus()} />

      {/* Feedback & overlays */}
      <DataErrorPanel />
      <ToastStack topOffset={ctrlsTop} />
      <Loader />
      <WelcomePopup />
    </div>
  );
}
