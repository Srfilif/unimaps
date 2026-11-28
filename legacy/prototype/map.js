/**
 * map.js — Core map initialization, tiles, user location, compass
 */

const MapModule = (() => {
  let map = null;
  let userMarker = null;
  let userCircle = null;
  let compassHeading = 0;
  let watchId = null;
  let isTracking = false;

  /* ── Category Config ── */
  const CATEGORIES = {
    academico:     { color: '#3b82f6', bg: 'rgba(59,130,246,0.15)',  icon: 'fa-graduation-cap', label: 'Académico' },
    comida:        { color: '#ef4444', bg: 'rgba(239,68,68,0.15)',   icon: 'fa-utensils',       label: 'Comida' },
    administrativo:{ color: '#10b981', bg: 'rgba(16,185,129,0.15)', icon: 'fa-building',       label: 'Administrativo' },
    deporte:       { color: '#f97316', bg: 'rgba(249,115,22,0.15)', icon: 'fa-running',        label: 'Deporte' },
    salud:         { color: '#ec4899', bg: 'rgba(236,72,153,0.15)', icon: 'fa-heart-pulse',    label: 'Salud' },
    servicio:      { color: '#8b5cf6', bg: 'rgba(139,92,246,0.15)', icon: 'fa-wrench',         label: 'Servicios' },
    transporte:    { color: '#64748b', bg: 'rgba(100,116,139,0.15)',icon: 'fa-car',            label: 'Transporte' },
    default:       { color: '#6366f1', bg: 'rgba(99,102,241,0.15)', icon: 'fa-map-pin',        label: 'Lugar' }
  };

  /* Campus config */
  const CAMPUSES = [
    {
      id: 'campus1',
      name: 'Campus Principal',
      short: 'Principal',
      icon: 'fa-university',
      file: 'data/campus1.geojson',
      center: [6.2177, -75.5918],
      zoom: 17
    }
  ];

  let activeCampus = CAMPUSES[0];

  function getCategoryConfig(cat) {
    return CATEGORIES[cat?.toLowerCase()] || CATEGORIES.default;
  }

  /* ── Init Map ── */
  function init() {
    map = L.map('map', {
      center: activeCampus.center,
      zoom: activeCampus.zoom,
      zoomControl: false,
      attributionControl: true,
      maxZoom: 22,
      minZoom: 13
    });

    // CartoDB Voyager tiles (no API key needed)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 22,
      detectRetina: true
    }).addTo(map);

    buildCampusBar();
    buildLegend();
    setupMapControls();
    setupCompass();

    return map;
  }

  /* ── Campus Selector Bar ── */
  function buildCampusBar() {
    const bar = document.getElementById('campus-bar');
    bar.innerHTML = '';

    CAMPUSES.forEach(campus => {
      const chip = document.createElement('button');
      chip.className = 'campus-chip' + (campus.id === activeCampus.id ? ' active' : '');
      chip.innerHTML = `<i class="fas ${campus.icon}"></i>${campus.short}`;
      chip.addEventListener('click', () => switchCampus(campus));
      bar.appendChild(chip);
    });
  }

  function switchCampus(campus) {
    activeCampus = campus;
    document.querySelectorAll('.campus-chip').forEach((c, i) => {
      c.classList.toggle('active', CAMPUSES[i].id === campus.id);
    });
    map.flyTo(campus.center, campus.zoom, { duration: 1.2 });
    GeoJSONModule.loadCampus(campus.file);
    UIModule.showToast(`Campus: ${campus.name}`, 'info', 'fa-map');
  }

  /* ── User Location ── */
  function startTracking() {
    if (!navigator.geolocation) {
      UIModule.showToast('Geolocalización no disponible', 'warning', 'fa-location-dot');
      return;
    }

    isTracking = true;
    document.getElementById('btn-locate').classList.add('active');

    watchId = navigator.geolocation.watchPosition(
      pos => onLocationUpdate(pos),
      err => onLocationError(err),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  function stopTracking() {
    isTracking = false;
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    document.getElementById('btn-locate').classList.remove('active');
    if (userMarker) { map.removeLayer(userMarker); userMarker = null; }
    if (userCircle) { map.removeLayer(userCircle); userCircle = null; }
  }

  function onLocationUpdate(pos) {
    const { latitude: lat, longitude: lng, accuracy } = pos.coords;

    const pulseIcon = L.divIcon({
      className: '',
      html: '<div class="user-location-pulse"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });

    if (userMarker) {
      userMarker.setLatLng([lat, lng]);
      userCircle.setLatLng([lat, lng]).setRadius(accuracy);
    } else {
      userMarker = L.marker([lat, lng], { icon: pulseIcon, zIndexOffset: 1000 }).addTo(map);
      userCircle = L.circle([lat, lng], {
        radius: accuracy,
        color: '#6366f1',
        fillColor: '#6366f1',
        fillOpacity: 0.08,
        weight: 1,
        dashArray: '4 4'
      }).addTo(map);
      map.flyTo([lat, lng], 18, { duration: 1 });
    }

    RoutingModule.setUserLocation([lat, lng]);
  }

  function onLocationError(err) {
    const msgs = {
      1: 'Permiso de ubicación denegado',
      2: 'Posición no disponible',
      3: 'Tiempo de espera agotado'
    };
    UIModule.showToast(msgs[err.code] || 'Error de ubicación', 'error', 'fa-location-dot');
    showManualLocationPicker();
  }

  function showManualLocationPicker() {
    UIModule.showToast('Haz clic en el mapa para definir tu ubicación', 'info', 'fa-hand-pointer', 5000);
    map.once('click', e => {
      const { lat, lng } = e.latlng;
      onLocationUpdate({ coords: { latitude: lat, longitude: lng, accuracy: 50 } });
      UIModule.showToast('Ubicación establecida manualmente', 'success', 'fa-check');
    });
  }

  /* ── Map Controls ── */
  function setupMapControls() {
    // Locate
    document.getElementById('btn-locate').addEventListener('click', () => {
      if (isTracking) stopTracking();
      else startTracking();
    });

    // Zoom In
    document.getElementById('btn-zoom-in').addEventListener('click', () => map.zoomIn());

    // Zoom Out
    document.getElementById('btn-zoom-out').addEventListener('click', () => map.zoomOut());

    // Legend toggle
    document.getElementById('btn-legend').addEventListener('click', () => {
      const legend = document.getElementById('legend');
      legend.classList.toggle('hidden');
      document.getElementById('btn-legend').classList.toggle('active');
    });

    // Layer toggle (dark/light)
    document.getElementById('btn-dark').addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
      const isDark = document.documentElement.classList.contains('dark');
      document.getElementById('btn-dark').classList.toggle('active', isDark);
      localStorage.setItem('darkMode', isDark);
    });
  }

  /* ── Compass ── */
  function setupCompass() {
    const compass = document.getElementById('compass');

    if (window.DeviceOrientationEvent) {
      window.addEventListener('deviceorientation', e => {
        if (e.webkitCompassHeading !== undefined) {
          compassHeading = e.webkitCompassHeading;
        } else if (e.alpha !== null) {
          compassHeading = 360 - e.alpha;
        }
        compass.querySelector('i').style.transform = `rotate(${compassHeading}deg)`;
      }, true);
    }

    compass.addEventListener('click', () => {
      map.setBearing ? map.setBearing(0) : null;
      UIModule.showToast('Mapa orientado al norte', 'info', 'fa-compass');
    });
  }

  /* ── Zoom smart fit ── */
  function fitToFeature(feature) {
    try {
      const layer = L.geoJSON(feature);
      const bounds = layer.getBounds();
      if (bounds.isValid()) {
        map.flyToBounds(bounds, { padding: [80, 80], maxZoom: 20, duration: 0.8 });
      }
    } catch (e) {
      // Point feature
      const coords = feature.geometry.coordinates;
      map.flyTo([coords[1], coords[0]], 19, { duration: 0.8 });
    }
  }

  /* ── Legend ── */
  function buildLegend() {
    const container = document.getElementById('legend-items');
    container.innerHTML = '';

    Object.entries(CATEGORIES).forEach(([key, cfg]) => {
      if (key === 'default') return;
      const item = document.createElement('div');
      item.className = 'legend-item';
      item.innerHTML = `<div class="legend-dot" style="background:${cfg.color}"></div><span class="legend-label">${cfg.label}</span>`;
      container.appendChild(item);
    });
  }

  return {
    init,
    getMap: () => map,
    getCategoryConfig,
    getCampuses: () => CAMPUSES,
    fitToFeature,
    getUserMarker: () => userMarker,
    stopTracking
  };
})();