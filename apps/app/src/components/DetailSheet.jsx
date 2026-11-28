// src/components/DetailSheet.jsx
import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import { featureCenter, fmtDist, getCat, haversine } from '@unimaps/shared';

export default function DetailSheet({ onRoute, onClearRoute, onPickPoint, onRouteFromPlace }) {
  const {
    selectedPlace,
    sheetOpen,
    setSheetOpen,
    clearSelectedPlace,
    routeInfo,
    clearRouteInfo,
    routePickerOpen,
    setRoutePickerOpen,
    isFav,
    toggleFav,
    campusPlaces,
    campusGeo,
    userLoc,
    addToast,
  } = useStore(
    useShallow((state) => ({
      selectedPlace: state.selectedPlace,
      sheetOpen: state.sheetOpen,
      setSheetOpen: state.setSheetOpen,
      clearSelectedPlace: state.clearSelectedPlace,
      routeInfo: state.routeInfo,
      clearRouteInfo: state.clearRouteInfo,
      routePickerOpen: state.routePickerOpen,
      setRoutePickerOpen: state.setRoutePickerOpen,
      isFav: state.isFav,
      toggleFav: state.toggleFav,
      campusPlaces: state.campusPlaces,
      campusGeo: state.campusGeo,
      userLoc: state.userLoc,
      addToast: state.addToast,
    })),
  );

  const closeSheet = () => {
    setSheetOpen(false);
    onClearRoute();
    setRoutePickerOpen(false);
    setTimeout(clearSelectedPlace, 350);
  };

  const handleRouteTo = () => {
    if (!selectedPlace) return;
    if (!userLoc && !routePickerOpen) {
      setRoutePickerOpen(true);
      return;
    }
    if (userLoc) {
      onRoute(userLoc, selectedPlace);
      return;
    }
    setRoutePickerOpen(true);
  };

  const share = (place) => {
    const url = new URL(window.location.href);
    url.searchParams.set('lugar', place.id);
    const str = url.toString();
    if (navigator.share) {
      navigator.share({ title: place.nombre, text: place.desc, url: str }).catch(() => copyText(str));
    } else {
      copyText(str);
    }
  };

  const copyText = (t) => {
    if (!navigator.clipboard) {
      addToast('No se pudo copiar el enlace', '⚠️');
      return;
    }
    navigator.clipboard
      .writeText(t)
      .then(() => addToast('Enlace copiado', '🔗'))
      .catch(() => addToast('No se pudo copiar el enlace', '⚠️'));
  };

  // Nearby places sorted by distance
  const nearbyPlaces = selectedPlace
    ? campusPlaces
        .filter((p) => p.id !== selectedPlace.id)
        .map((p) => {
          const fa = campusGeo?.features.find((f) => f.properties.placeId === selectedPlace.id);
          const fb = campusGeo?.features.find((f) => f.properties.placeId === p.id);
          const ca = fa ? featureCenter(fa) : null;
          const cb = fb ? featureCenter(fb) : null;
          const d = ca && cb ? haversine(ca, cb) : Infinity;
          return { place: p, dist: d };
        })
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 3)
    : [];

  const maxVisitas = Math.max(...campusPlaces.map((p) => p.visitas ?? 0), 1);
  const cat = selectedPlace ? getCat(selectedPlace.cat) : null;

  useEffect(() => {
    if (!sheetOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeSheet();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // closeSheet is recreated per render; the listener always uses the latest one.
  }, [sheetOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 200, pointerEvents: 'none' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="place-sheet-title"
        aria-hidden={!sheetOpen}
        style={{
          background: 'var(--color-surface)',
          backdropFilter: 'var(--blur)',
          WebkitBackdropFilter: 'var(--blur)',
          borderTop: '1px solid var(--color-border)',
          borderRadius: '20px 20px 0 0',
          boxShadow: '0 -8px 40px rgba(0,0,0,.14)',
          maxHeight: '86dvh',
          display: 'flex',
          flexDirection: 'column',
          transform: sheetOpen ? 'translateY(0)' : 'translateY(100%)',
          transition: 'transform 370ms cubic-bezier(.4,0,.2,1)',
          pointerEvents: 'auto',
        }}
      >
        {/* Handle */}
        <div
          style={{
            width: 38,
            height: 4,
            background: 'var(--color-border)',
            borderRadius: 2,
            margin: '12px auto 0',
            flexShrink: 0,
          }}
        />

        {selectedPlace && cat && (
          <>
            {/* Sheet header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 18px', flexShrink: 0 }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 14,
                  background: cat.bg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  flexShrink: 0,
                }}
              >
                {selectedPlace.emoji}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <h2
                  id="place-sheet-title"
                  style={{
                    fontSize: 20,
                    fontWeight: 800,
                    letterSpacing: '-0.3px',
                    lineHeight: 1.2,
                    color: 'var(--color-text)',
                  }}
                >
                  {selectedPlace.nombre}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '.5px',
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-full)',
                      background: cat.bg,
                      color: cat.color,
                    }}
                  >
                    {cat.label}
                  </span>
                  {selectedPlace.hrs && (
                    <span style={{ fontSize: 11, color: 'var(--color-text3)' }}>🕐 {selectedPlace.hrs}</span>
                  )}
                  <span style={{ fontSize: 11, color: 'var(--color-text3)' }}>🏢 Piso {selectedPlace.piso ?? 1}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={closeSheet}
                aria-label="Cerrar ficha del lugar"
                style={{
                  color: 'var(--color-text3)',
                  fontSize: 18,
                  padding: 4,
                  borderRadius: 8,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>

            {/* Scrollable body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 18px 18px' }}>
              {/* Description */}
              <p style={{ fontSize: 13, color: 'var(--color-text2)', lineHeight: 1.65, marginBottom: 16 }}>
                {selectedPlace.desc}
              </p>

              {/* Popularity bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: 'var(--color-text3)',
                  marginBottom: 14,
                }}
              >
                <span>📊</span>
                <div
                  style={{ flex: 1, height: 4, background: 'var(--color-border)', borderRadius: 2, overflow: 'hidden' }}
                >
                  <div
                    style={{
                      height: '100%',
                      borderRadius: 2,
                      background: 'linear-gradient(90deg,var(--color-accent),var(--color-accent3))',
                      width: `${Math.round(((selectedPlace.visitas ?? 0) / maxVisitas) * 100)}%`,
                    }}
                  />
                </div>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 10 }}>{selectedPlace.visitas} visitas</span>
              </div>

              {/* Tags */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 16 }}>
                {(selectedPlace.tags ?? []).map((t) => (
                  <span
                    key={t}
                    style={{
                      padding: '3px 9px',
                      borderRadius: 'var(--radius-full)',
                      background: 'var(--color-bg)',
                      border: '1px solid var(--color-border)',
                      fontSize: 10,
                      fontFamily: 'var(--mono)',
                      color: 'var(--color-text3)',
                    }}
                  >
                    #{t}
                  </span>
                ))}
              </div>

              {/* Route info */}
              {routeInfo && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    background: 'var(--color-bg)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    marginBottom: 14,
                  }}
                >
                  <span style={{ fontSize: 18 }}>🗺️</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>
                      Distancia a {routeInfo.to}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--color-text3)' }}>
                      {routeInfo.dist} · {routeInfo.time} aprox. en línea recta
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClearRoute();
                      clearRouteInfo();
                    }}
                    style={{
                      fontSize: 11,
                      color: '#ef4444',
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: 5,
                      cursor: 'pointer',
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              )}

              {/* Route picker */}
              {routePickerOpen && (
                <RoutePicker
                  toPlace={selectedPlace}
                  userLoc={userLoc}
                  campusPlaces={campusPlaces}
                  campusGeo={campusGeo}
                  onUseGPS={() => {
                    if (userLoc) onRoute(userLoc, selectedPlace);
                  }}
                  onPickMap={() => onPickPoint(selectedPlace)}
                  onFromPlace={(p) => onRouteFromPlace(p, selectedPlace)}
                />
              )}

              {/* Actions */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <ActionBtn primary onClick={handleRouteTo}>
                  🧭 Distancia
                </ActionBtn>
                <ActionBtn onClick={() => share(selectedPlace)}>🔗 Compartir</ActionBtn>
                <button
                  type="button"
                  onClick={() => toggleFav(selectedPlace)}
                  aria-label="Guardar en favoritos"
                  aria-pressed={isFav(selectedPlace.id)}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 'var(--radius-md)',
                    background: isFav(selectedPlace.id) ? 'rgba(245,158,11,.1)' : 'var(--color-bg)',
                    border: `1.5px solid ${isFav(selectedPlace.id) ? '#f59e0b' : 'var(--color-border)'}`,
                    color: isFav(selectedPlace.id) ? '#f59e0b' : 'var(--color-text3)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 16,
                    cursor: 'pointer',
                    flexShrink: 0,
                    transition: 'all var(--trans)',
                  }}
                >
                  ⭐
                </button>
              </div>

              <p style={{ fontSize: 10, color: 'var(--color-text3)', lineHeight: 1.5, marginBottom: 14 }}>
                La distancia se calcula en línea recta: no sigue caminos, puertas ni pisos del campus.
              </p>

              {/* Nearby */}
              {nearbyPlaces.length > 0 && (
                <>
                  <SectionTitle>Cerca de aquí</SectionTitle>
                  {nearbyPlaces.map(({ place: np, dist: d }) => {
                    const nc = getCat(np.cat);
                    return (
                      <NearbyItem
                        key={np.id}
                        place={np}
                        dist={fmtDist(d)}
                        cat={nc}
                        onClick={() => {
                          useStore.getState().setSelectedPlace(np);
                        }}
                      />
                    );
                  })}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────

function RoutePicker({ toPlace, userLoc, campusPlaces, campusGeo, onUseGPS, onPickMap, onFromPlace }) {
  return (
    <div
      style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        padding: 12,
        marginBottom: 14,
      }}
    >
      <div
        style={{
          fontSize: 10,
          fontWeight: 800,
          color: 'var(--color-text3)',
          textTransform: 'uppercase',
          letterSpacing: '.8px',
          marginBottom: 10,
        }}
      >
        🧭 ¿Desde dónde salir?
      </div>

      {/* GPS row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', flexShrink: 0 }} />
        <span style={{ fontSize: 12, color: 'var(--color-text2)', flex: 1 }}>
          {userLoc ? '📍 Mi ubicación GPS' : 'GPS no activo'}
        </span>
        {userLoc && (
          <button
            type="button"
            onClick={onUseGPS}
            style={{
              fontSize: 11,
              color: 'var(--color-accent)',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 5,
              background: 'rgba(99,102,241,.09)',
              cursor: 'pointer',
            }}
          >
            Usar GPS
          </button>
        )}
      </div>

      {/* Line connector */}
      <div style={{ width: 1, height: 14, background: 'var(--color-border)', marginLeft: 4, marginBottom: 2 }} />

      {/* Pick on map */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#f97316', flexShrink: 0 }} />
        <span style={{ fontSize: 12, color: 'var(--color-text2)', flex: 1 }}>Toca el mapa</span>
        <button
          type="button"
          onClick={onPickMap}
          style={{
            fontSize: 11,
            color: 'var(--color-accent)',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: 5,
            background: 'rgba(99,102,241,.09)',
            cursor: 'pointer',
          }}
        >
          Elegir
        </button>
      </div>

      {/* From another place */}
      <div
        style={{
          fontSize: 10,
          fontWeight: 700,
          color: 'var(--color-text3)',
          textTransform: 'uppercase',
          letterSpacing: '.8px',
          marginBottom: 6,
        }}
      >
        O desde otro lugar:
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 130, overflowY: 'auto' }}>
        {campusPlaces
          .filter((p) => p.id !== toPlace.id)
          .slice(0, 6)
          .map((fp) => {
            const fc = campusGeo?.features.find((f) => f.properties.placeId === fp.id);
            const ft = campusGeo?.features.find((f) => f.properties.placeId === toPlace.id);
            const cc = fc ? featureCenter(fc) : null;
            const ct = ft ? featureCenter(ft) : null;
            const d = cc && ct ? fmtDist(haversine(cc, ct)) : '–';
            return (
              <button
                type="button"
                key={fp.id}
                onClick={() => onFromPlace(fp)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '5px 8px',
                  borderRadius: 8,
                  background: 'var(--color-bg)',
                  border: '1px solid var(--color-border)',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all var(--trans)',
                }}
              >
                <span>{fp.emoji}</span>
                <span style={{ color: 'var(--color-text)', flex: 1, textAlign: 'left' }}>{fp.nombre}</span>
                <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--color-text3)' }}>{d}</span>
              </button>
            );
          })}
      </div>
    </div>
  );
}

function ActionBtn({ children, onClick, primary }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: 1,
        height: 42,
        borderRadius: 'var(--radius-md)',
        background: primary ? 'var(--color-accent)' : 'var(--color-bg)',
        border: primary ? 'none' : '1.5px solid var(--color-border)',
        color: primary ? '#fff' : 'var(--color-text)',
        fontSize: 13,
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        cursor: 'pointer',
        boxShadow: primary ? '0 4px 12px rgba(99,102,241,.3)' : 'none',
        transition: 'all var(--trans)',
      }}
    >
      {children}
    </button>
  );
}

function SectionTitle({ children }) {
  return (
    <div
      style={{
        fontSize: 10,
        fontWeight: 800,
        color: 'var(--color-text3)',
        textTransform: 'uppercase',
        letterSpacing: '.8px',
        marginBottom: 10,
        marginTop: 4,
      }}
    >
      {children}
    </div>
  );
}

function NearbyItem({ place, dist, cat, onClick }) {
  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '8px 0',
        borderBottom: '1px solid var(--color-border)',
        cursor: 'pointer',
        transition: 'background var(--trans)',
      }}
    >
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 9,
          background: cat.bg,
          fontSize: 15,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {place.emoji}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--color-text)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {place.nombre}
        </div>
        <div style={{ fontSize: 10, color: 'var(--color-text3)' }}>{cat.label}</div>
      </div>
      <div style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--color-text3)' }}>{dist}</div>
    </div>
  );
}
