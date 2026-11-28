// src/hooks/useLeafletMap.js
import { useCallback, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/leaflet.markercluster.js';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { CAT_KEYS, escapeHtml, featureCenter, fmtDist, fmtWalk, getCat, haversine } from '@unimaps/shared';
import { useStore } from '../store/useStore';

// Fix Leaflet default icon paths: the icons are vendored in public/icons, so the
// app has no runtime CDN dependency (and the CSP does not need unpkg).
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: '/icons/marker-icon-2x.png',
  iconUrl: '/icons/marker-icon.png',
  shadowUrl: '/icons/marker-shadow.png',
});

/** Category key used for places whose `cat` is not one of the known categories. */
const FALLBACK_CATEGORY = 'otros';

function createClusterGroup() {
  return L.markerClusterGroup({
    maxClusterRadius: 50,
    showCoverageOnHover: false,
    iconCreateFunction: (cluster) =>
      L.divIcon({
        html: `<div style="
          background:var(--color-accent,#6366f1);
          width:32px;height:32px;border-radius:50%;
          border:3px solid #fff;display:flex;align-items:center;
          justify-content:center;color:#fff;font-weight:800;font-size:12px;
          box-shadow:0 4px 12px rgba(99,102,241,.35)
        ">${Number(cluster.getChildCount())}</div>`,
        className: '',
        iconSize: [32, 32],
      }),
  });
}

export function useLeafletMap(containerRef) {
  const mapRef = useRef(null);
  const groupsRef = useRef(new Map()); // category key → L.LayerGroup
  const entriesRef = useRef([]); // { place, layer, tooltipOptions }
  const routeRef = useRef(null);
  const routeOriginRef = useRef(null);
  const userMkrRef = useRef(null);
  const heatRef = useRef(null);
  const watchRef = useRef(null);
  const pendingPickRef = useRef(null);
  const compassHandlerRef = useRef(null);

  // ── Teardown helpers ───────────────────────────────────────────────────────
  const removeHeatLayer = useCallback((map) => {
    if (!heatRef.current) return;
    try {
      map.removeLayer(heatRef.current);
    } catch {
      /* ignore */
    }
    heatRef.current = null;
  }, []);

  const teardownLayers = useCallback(
    (map) => {
      groupsRef.current.forEach((group) => {
        try {
          map.removeLayer(group);
        } catch {
          /* ignore */
        }
      });
      groupsRef.current.clear();
      entriesRef.current = [];
      removeHeatLayer(map);
    },
    [removeHeatLayer],
  );

  // ── Initialise the map once ────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [6.2177, -75.5918],
      zoom: 17,
      zoomControl: false,
      attributionControl: true,
      maxZoom: 22,
      minZoom: 11,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OSM</a> © <a href="https://carto.com">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 22,
      detectRetina: true,
    }).addTo(map);

    mapRef.current = map;
    useStore.getState().setMapReady(true);

    // Non-iOS browsers expose the event without a permission prompt. iOS 13+
    // requires an explicit gesture; `enableCompass` handles that case.
    if (
      typeof DeviceOrientationEvent === 'undefined' ||
      typeof DeviceOrientationEvent.requestPermission !== 'function'
    ) {
      const handler = (event) => {
        const heading =
          typeof event.webkitCompassHeading === 'number'
            ? event.webkitCompassHeading
            : typeof event.alpha === 'number'
              ? 360 - event.alpha
              : null;
        if (heading !== null && Number.isFinite(heading)) {
          useStore.getState().setCompassAngle(heading);
        }
      };
      compassHandlerRef.current = handler;
      window.addEventListener('deviceorientation', handler, true);
    }

    return () => {
      if (compassHandlerRef.current) {
        window.removeEventListener('deviceorientation', compassHandlerRef.current, true);
        compassHandlerRef.current = null;
      }
      teardownLayers(map);
      map.remove();
      mapRef.current = null;
    };
  }, [containerRef, teardownLayers]);

  // ── Camera follows the active campus ───────────────────────────────────────
  const activeCampus = useStore((state) => state.activeCampus);
  const layers = useStore((state) => state.layers);
  const campusGeo = useStore((state) => state.campusGeo);
  const campusPlaces = useStore((state) => state.campusPlaces);

  useEffect(() => {
    if (!mapRef.current || !activeCampus) return;
    mapRef.current.flyTo(activeCampus.center, activeCampus.zoom, { duration: 1.1 });
  }, [activeCampus]);

  // ── Fit the map to a feature (point or shape) ───────────────────────────────
  const fitToFeature = useCallback((feature) => {
    const map = mapRef.current;
    if (!map || !feature) return;
    try {
      if (feature.geometry.type === 'Point') {
        const [lng, lat] = feature.geometry.coordinates;
        map.flyTo([lat, lng], 19, { duration: 0.7 });
      } else {
        const bounds = L.geoJSON(feature).getBounds();
        if (bounds.isValid()) map.flyToBounds(bounds, { padding: [80, 80], maxZoom: 20, duration: 0.7 });
      }
    } catch {
      /* ignore */
    }
  }, []);

  // ── Open a place programmatically ──────────────────────────────────────────
  // Reads live store state so it stays valid when captured before data loads.
  const openPlaceById = useCallback(
    (place) => {
      const state = useStore.getState();
      if (!state.campusGeo) return;
      const feature = state.campusGeo.features.find((candidate) => candidate.properties.placeId === place.id);
      state.setSelectedPlace(place);
      state.setSheetOpen(true);
      if (feature) fitToFeature(feature);
    },
    [fitToFeature],
  );

  // ── Build layers (only when campus data changes) ───────────────────────────
  const buildLayers = useCallback(
    (map, geo, places) => {
      const groups = new Map();
      const clusters = new Map();
      const entries = [];
      const placesById = new Map(places.map((place) => [place.id, place]));

      const ensureGroup = (key) => {
        let group = groups.get(key);
        if (!group) {
          group = L.layerGroup();
          groups.set(key, group);
        }
        return group;
      };

      const ensureCluster = (key) => {
        let cluster = clusters.get(key);
        if (!cluster) {
          cluster = createClusterGroup();
          cluster.addTo(ensureGroup(key));
          clusters.set(key, cluster);
        }
        return cluster;
      };

      const openPlace = (place, feature) => {
        const state = useStore.getState();
        state.setSelectedPlace(place);
        state.setSheetOpen(true);
        fitToFeature(feature);
      };

      geo.features.forEach((feature) => {
        const place = placesById.get(feature.properties.placeId);
        if (!place) return;

        const category = CAT_KEYS.includes(place.cat) ? place.cat : FALLBACK_CATEGORY;
        const catStyle = getCat(place.cat);
        const group = ensureGroup(category);
        const labelTooltip = {
          permanent: true,
          direction: 'center',
          className: 'campus-map-label',
          interactive: false,
        };

        if (feature.geometry.type === 'Polygon' || feature.geometry.type === 'MultiPolygon') {
          const layer = L.geoJSON(feature, {
            style: () => ({
              fillColor: catStyle.color,
              fillOpacity: 0.14,
              color: catStyle.color,
              weight: 2,
              opacity: 0.85,
              lineJoin: 'round',
            }),
            onEachFeature: (_, polygonLayer) => {
              polygonLayer.on('mouseover', () => polygonLayer.setStyle({ fillOpacity: 0.32, weight: 3 }));
              polygonLayer.on('mouseout', () => polygonLayer.setStyle({ fillOpacity: 0.14, weight: 2 }));
              polygonLayer.on('click', () => openPlace(place, feature));
            },
          });
          group.addLayer(layer);
          entries.push({ place, layer, tooltipOptions: labelTooltip });
        } else if (feature.geometry.type === 'Point') {
          const [lng, lat] = feature.geometry.coordinates;
          const icon = L.divIcon({
            html: `
              <div style="
                background:${catStyle.color};width:36px;height:36px;
                border-radius:50% 50% 50% 0;transform:rotate(-45deg);
                border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.22);
                display:flex;align-items:center;justify-content:center
              ">
                <span style="transform:rotate(45deg);font-size:15px">${escapeHtml(place.emoji)}</span>
              </div>`,
            className: '',
            iconSize: [36, 42],
            iconAnchor: [18, 42],
          });
          const marker = L.marker([lat, lng], {
            icon,
            title: place.nombre,
            alt: place.nombre,
            keyboard: true,
          });
          marker.on('click', () => openPlace(place, feature));
          ensureCluster(category).addLayer(marker);
          entries.push({
            place,
            layer: marker,
            tooltipOptions: { ...labelTooltip, direction: 'top', offset: [0, -46] },
          });
        }
      });

      return { groups, entries };
    },
    [fitToFeature],
  );

  // ── Apply layer visibility and labels without rebuilding geometry ──────────
  const applyVisibility = useCallback((map, layerState, groups, entries) => {
    groups.forEach((group, key) => {
      const visible = key === FALLBACK_CATEGORY ? true : layerState[key] !== false;
      if (visible && !map.hasLayer(group)) map.addLayer(group);
      if (!visible && map.hasLayer(group)) map.removeLayer(group);
    });

    const labelsVisible = layerState.labels !== false;
    entries.forEach(({ place, layer, tooltipOptions }) => {
      const wantsLabel = labelsVisible && Boolean(place.label);
      const hasLabel = Boolean(layer.getTooltip && layer.getTooltip());
      if (wantsLabel && !hasLabel) {
        layer.bindTooltip(escapeHtml(place.nombre), tooltipOptions);
      } else if (!wantsLabel && hasLabel) {
        layer.closeTooltip();
        layer.unbindTooltip();
      }
    });
  }, []);

  // ── Data effect: rebuild layers only when data changes ─────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    teardownLayers(map);
    if (!campusGeo || campusPlaces.length === 0) return;

    const { groups, entries } = buildLayers(map, campusGeo, campusPlaces);
    groupsRef.current = groups;
    entriesRef.current = entries;
    applyVisibility(map, useStore.getState().layers, groups, entries);
  }, [applyVisibility, buildLayers, campusGeo, campusPlaces, teardownLayers]);

  // ── Visibility effect: toggles never rebuild geometry ──────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    applyVisibility(map, layers, groupsRef.current, entriesRef.current);
  }, [applyVisibility, layers]);

  // ── Heatmap (optional, race-safe) ──────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;

    let cancelled = false;
    removeHeatLayer(map);

    if (!layers.heatmap || !campusGeo || campusPlaces.length === 0) return undefined;

    const points = campusPlaces
      .map((place) => {
        const feature = campusGeo.features.find((candidate) => candidate.properties.placeId === place.id);
        if (!feature) return null;
        const center = featureCenter(feature);
        if (!center) return null;
        return [center[0], center[1], (place.visitas ?? 100) / 3200];
      })
      .filter(Boolean);

    import('leaflet.heat')
      .then(() => {
        if (cancelled) return;
        removeHeatLayer(map);
        heatRef.current = L.heatLayer(points, {
          radius: 35,
          blur: 25,
          maxZoom: 20,
          gradient: { 0.2: '#3b82f6', 0.5: '#f97316', 1: '#ef4444' },
        }).addTo(map);
      })
      .catch(() => {
        // leaflet.heat is optional; a failed chunk load leaves the layer off.
      });

    return () => {
      cancelled = true;
      removeHeatLayer(map);
    };
  }, [campusGeo, campusPlaces, layers.heatmap, removeHeatLayer]);

  // ── GPS tracking ──────────────────────────────────────────────────────────
  const startGPS = useCallback(() => {
    if (!navigator.geolocation) {
      useStore.getState().addToast('GPS no disponible', '⚠️');
      return;
    }

    useStore.getState().setTrackingGPS(true);
    watchRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const latlng = [position.coords.latitude, position.coords.longitude];
        useStore.getState().setUserLoc(latlng);
        const map = mapRef.current;
        if (!map) return;

        const icon = L.divIcon({
          html: '<div class="user-location-pulse"></div>',
          className: '',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });

        if (!userMkrRef.current) {
          userMkrRef.current = L.marker(latlng, {
            icon,
            zIndexOffset: 1000,
            title: 'Mi ubicación',
            keyboard: false,
          }).addTo(map);
          map.flyTo(latlng, 18, { duration: 1 });
        } else {
          userMkrRef.current.setLatLng(latlng);
        }
      },
      (error) => {
        const messages = { 1: 'Permiso denegado', 2: 'Posición no disponible', 3: 'Tiempo agotado' };
        useStore.getState().addToast(`GPS: ${messages[error.code] ?? 'Error'}`, '📍');
        useStore.getState().setTrackingGPS(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, []);

  const stopGPS = useCallback(() => {
    const state = useStore.getState();
    state.setTrackingGPS(false);
    if (watchRef.current !== null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    if (userMkrRef.current) {
      try {
        mapRef.current?.removeLayer(userMkrRef.current);
      } catch {
        /* ignore */
      }
      userMkrRef.current = null;
    }
    state.setUserLoc(null);
  }, []);

  // ── Compass permission (iOS 13+) ───────────────────────────────────────────
  const enableCompass = useCallback(async () => {
    if (compassHandlerRef.current) return;

    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      try {
        const permission = await DeviceOrientationEvent.requestPermission();
        if (permission !== 'granted') {
          useStore.getState().addToast('Permiso de brújula denegado', '🧭');
          return;
        }
      } catch {
        useStore.getState().addToast('No se pudo activar la brújula', '🧭');
        return;
      }
    }

    const handler = (event) => {
      const heading =
        typeof event.webkitCompassHeading === 'number'
          ? event.webkitCompassHeading
          : typeof event.alpha === 'number'
            ? 360 - event.alpha
            : null;
      if (heading !== null && Number.isFinite(heading)) {
        useStore.getState().setCompassAngle(heading);
      }
    };
    compassHandlerRef.current = handler;
    window.addEventListener('deviceorientation', handler, true);
  }, []);

  // ── Route (straight-line distance, clearly labelled in the UI) ─────────────
  const drawRoute = useCallback((fromLatLng, toPlace) => {
    const map = mapRef.current;
    const state = useStore.getState();
    if (!map || !state.campusGeo) return;

    if (routeRef.current) {
      try {
        map.removeLayer(routeRef.current);
      } catch {
        /* ignore */
      }
      routeRef.current = null;
    }
    if (routeOriginRef.current) {
      try {
        map.removeLayer(routeOriginRef.current);
      } catch {
        /* ignore */
      }
      routeOriginRef.current = null;
    }

    const feature = state.campusGeo.features.find((candidate) => candidate.properties.placeId === toPlace.id);
    if (!feature) return;
    const toLatLng = featureCenter(feature);
    if (!toLatLng) {
      state.addToast('Ese lugar no tiene una ubicación en el mapa', '⚠️');
      return;
    }

    routeRef.current = L.polyline([fromLatLng, toLatLng], {
      color: '#6366f1',
      weight: 5,
      opacity: 0.9,
      dashArray: '10 5',
      className: 'campus-route-line',
      lineJoin: 'round',
    }).addTo(map);

    routeOriginRef.current = L.circleMarker(fromLatLng, {
      radius: 7,
      color: '#22c55e',
      fillColor: '#22c55e',
      fillOpacity: 1,
      weight: 3,
    }).addTo(map);

    map.flyToBounds(routeRef.current.getBounds(), { padding: [60, 60], duration: 0.8 });

    const distance = haversine(fromLatLng, toLatLng);
    state.setRouteInfo({ to: toPlace.nombre, dist: fmtDist(distance), time: fmtWalk(distance) });
    state.addToast(`Línea recta: ${fmtDist(distance)} · ${fmtWalk(distance)} aprox.`, '🗺️');
    state.setRoutePickerOpen(false);
  }, []);

  const clearRoute = useCallback(() => {
    const map = mapRef.current;
    if (map && routeRef.current) {
      try {
        map.removeLayer(routeRef.current);
      } catch {
        /* ignore */
      }
      routeRef.current = null;
    }
    if (map && routeOriginRef.current) {
      try {
        map.removeLayer(routeOriginRef.current);
      } catch {
        /* ignore */
      }
      routeOriginRef.current = null;
    }
    if (map && pendingPickRef.current) {
      map.off('click', pendingPickRef.current);
      pendingPickRef.current = null;
    }

    useStore.getState().setRouteInfo(null);
    useStore.getState().setRoutePickerOpen(false);
  }, []);

  // ── Pick a start point on the map ──────────────────────────────────────────
  const pickPointOnMap = useCallback(
    (toPlace) => {
      const map = mapRef.current;
      if (!map) return;

      if (pendingPickRef.current) {
        map.off('click', pendingPickRef.current);
        pendingPickRef.current = null;
      }

      useStore.getState().addToast('Toca el mapa para elegir punto de partida', '👆', 4500);
      const handler = (event) => {
        pendingPickRef.current = null;
        drawRoute([event.latlng.lat, event.latlng.lng], toPlace);
      };
      pendingPickRef.current = handler;
      map.once('click', handler);
    },
    [drawRoute],
  );

  // ── Map controls ───────────────────────────────────────────────────────────
  const zoomIn = useCallback(() => mapRef.current?.zoomIn(), []);
  const zoomOut = useCallback(() => mapRef.current?.zoomOut(), []);
  const flyHome = useCallback(() => {
    const state = useStore.getState();
    if (state.activeCampus) {
      mapRef.current?.flyTo(state.activeCampus.center, state.activeCampus.zoom, { duration: 1 });
    }
  }, []);

  return {
    mapRef,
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
  };
}
