/**
 * geojson-handler.js — Load, parse and render GeoJSON features
 * Handles polygons, points, labels, popups, clusters
 */

const GeoJSONModule = (() => {
  let geojsonLayers = [];
  let markerCluster = null;
  let allFeatures = [];
  let currentFile = null;

  /* ── Icon map ── */
  const ICON_MAP = {
    'book': 'fa-book',
    'book-open': 'fa-book-open',
    'utensils': 'fa-utensils',
    'building': 'fa-building',
    'running': 'fa-person-running',
    'medkit': 'fa-kit-medical',
    'restroom': 'fa-restroom',
    'parking': 'fa-square-parking',
    'door-open': 'fa-door-open',
    'theater-masks': 'fa-masks-theater',
    'map-pin': 'fa-location-dot'
  };

  function getFaIcon(iconName) {
    return ICON_MAP[iconName] || 'fa-location-dot';
  }

  /* ── Load campus GeoJSON ── */
  async function loadCampus(file) {
    if (file === currentFile) return;
    clearAll();
    currentFile = file;

    try {
      const resp = await fetch(file);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      renderFeatures(data.features || []);
      allFeatures = data.features || [];
      SearchModule.indexFeatures(allFeatures);
    } catch (e) {
      console.error('GeoJSON load error:', e);
      UIModule.showToast('Error al cargar mapa del campus', 'error', 'fa-triangle-exclamation');
    }
  }

  /* ── Clear all layers ── */
  function clearAll() {
    const map = MapModule.getMap();
    geojsonLayers.forEach(l => map.removeLayer(l));
    geojsonLayers = [];
    if (markerCluster) { map.removeLayer(markerCluster); markerCluster = null; }
    allFeatures = [];
  }

  /* ── Render features ── */
  function renderFeatures(features) {
    const map = MapModule.getMap();
    const points = [];
    const zones = [];

    features.forEach(f => {
      const tipo = f.properties?.tipo;
      if (tipo === 'punto') points.push(f);
      else zones.push(f);
    });

    // Render polygons first
    zones.forEach(f => renderZone(f, map));

    // Cluster markers
    markerCluster = L.markerClusterGroup({
      maxClusterRadius: 50,
      iconCreateFunction: cluster => {
        const count = cluster.getChildCount();
        return L.divIcon({
          html: `<div class="marker-cluster-custom" style="width:34px;height:34px;">${count}</div>`,
          className: '',
          iconSize: [34, 34]
        });
      },
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false
    });

    points.forEach(f => {
      const marker = renderPoint(f);
      if (marker) markerCluster.addLayer(marker);
    });

    map.addLayer(markerCluster);
    geojsonLayers.push(markerCluster);
  }

  /* ── Render polygon zone ── */
  function renderZone(feature, map) {
    const props = feature.properties;
    const catCfg = MapModule.getCategoryConfig(props.categoria);

    const layer = L.geoJSON(feature, {
      style: () => ({
        fillColor: catCfg.color,
        fillOpacity: 0.15,
        color: catCfg.color,
        weight: 2,
        opacity: 0.8,
        lineJoin: 'round',
        lineCap: 'round',
        dashArray: null
      }),
      onEachFeature: (f, l) => {
        // Hover effects
        l.on('mouseover', () => {
          l.setStyle({ fillOpacity: 0.35, weight: 3, opacity: 1 });
          l.bringToFront();
        });
        l.on('mouseout', () => {
          l.setStyle({ fillOpacity: 0.15, weight: 2, opacity: 0.8 });
        });

        // Tooltip (always-on label)
        if (f.properties.label) {
          l.bindTooltip(f.properties.nombre, {
            permanent: true,
            direction: 'center',
            className: 'map-label',
            interactive: false,
            opacity: 1
          });
        }

        // Popup on click
        l.on('click', () => openFeatureDetail(f));
      }
    }).addTo(map);

    geojsonLayers.push(layer);
  }

  /* ── Render point marker ── */
  function renderPoint(feature) {
    const props = feature.properties;
    const catCfg = MapModule.getCategoryConfig(props.categoria);
    const faIcon = getFaIcon(props.icono);

    const coords = feature.geometry.coordinates;

    const iconHtml = `
      <div style="
        background: ${catCfg.color};
        width: 36px; height: 36px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        border: 3px solid white;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        display: flex; align-items: center; justify-content: center;
      ">
        <i class="fas ${faIcon}" style="
          color: white; font-size: 14px;
          transform: rotate(45deg);
        "></i>
      </div>`;

    const divIcon = L.divIcon({
      html: iconHtml,
      className: '',
      iconSize: [36, 42],
      iconAnchor: [18, 42],
      popupAnchor: [0, -44]
    });

    const marker = L.marker([coords[1], coords[0]], { icon: divIcon });

    marker.on('click', () => openFeatureDetail(feature));

    if (props.label) {
      marker.bindTooltip(props.nombre, {
        permanent: true,
        direction: 'top',
        offset: [0, -46],
        className: 'map-label',
        opacity: 1
      });
    }

    return marker;
  }

  /* ── Open detail sheet ── */
  function openFeatureDetail(feature) {
    UIModule.openDetailSheet(feature);
    MapModule.fitToFeature(feature);
  }

  /* ── Highlight feature ── */
  function highlightFeatureById(id) {
    const feature = allFeatures.find(f => f.properties.id === id);
    if (feature) openFeatureDetail(feature);
  }

  /* ── Get all features ── */
  function getFeatures() { return allFeatures; }

  return {
    loadCampus,
    getFeatures,
    highlightFeatureById,
    openFeatureDetail
  };
})();