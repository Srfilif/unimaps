// src/components/UI.jsx
// Misc small UI components: BottomNav, Toast, AnnouncementBar, HeatmapBadge, WelcomePopup

import { useState, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';

// ── Bottom Navigation ─────────────────────────────────────────────────────────
export function BottomNav({ onHome, onSearch }) {
  const { activeNav, setActiveNav, openPanel, layers, toggleLayer } = useStore(
    useShallow((state) => ({
      activeNav: state.activeNav,
      setActiveNav: state.setActiveNav,
      openPanel: state.openPanel,
      layers: state.layers,
      toggleLayer: state.toggleLayer,
    })),
  );

  const items = [
    { k: 'home', e: '🏠', l: 'Inicio', fn: onHome },
    { k: 'search', e: '🔍', l: 'Buscar', fn: onSearch },
    { k: 'favs', e: '⭐', l: 'Guardados', fn: () => openPanel('favorites') },
    { k: 'layers', e: '🗂', l: 'Capas', fn: () => openPanel('layers') },
    { k: 'heat', e: '🔥', l: 'Calor', fn: () => toggleLayer('heatmap') },
  ];

  return (
    <nav
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        height: 'var(--nav-h)',
        background: 'var(--color-glass)',
        backdropFilter: 'var(--blur)',
        WebkitBackdropFilter: 'var(--blur)',
        borderTop: '1px solid var(--color-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        padding: '0 8px',
        paddingBottom: 'env(safe-area-inset-bottom, 0)',
        zIndex: 100,
      }}
    >
      {items.map((item) => {
        const isActive = item.k === 'heat' ? layers.heatmap : activeNav === item.k;
        return (
          <button
            type="button"
            key={item.k}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => {
              setActiveNav(item.k);
              item.fn();
            }}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 3,
              padding: '6px 14px',
              borderRadius: 12,
              color: isActive ? 'var(--color-accent)' : 'var(--color-text3)',
              fontSize: 9,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '.5px',
              cursor: 'pointer',
              transition: 'all var(--trans)',
              position: 'relative',
            }}
          >
            {isActive && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: 28,
                  height: 2,
                  background: 'var(--color-accent)',
                  borderRadius: '0 0 3px 3px',
                }}
              />
            )}
            <span style={{ fontSize: 19 }}>{item.e}</span>
            <span>{item.l}</span>
          </button>
        );
      })}
    </nav>
  );
}

// ── Toast Stack ───────────────────────────────────────────────────────────────
export function ToastStack({ topOffset }) {
  const { toasts } = useStore(useShallow((state) => ({ toasts: state.toasts })));
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      style={{
        position: 'fixed',
        top: topOffset,
        right: 14,
        zIndex: 500,
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        pointerEvents: 'none',
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            padding: '10px 14px',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--color-text)',
            maxWidth: 280,
            animation: 'toastIn 280ms ease',
            pointerEvents: 'auto',
          }}
        >
          <span>{t.icon}</span>
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

// ── Announcement Bar ──────────────────────────────────────────────────────────
export function AnnouncementBar() {
  const { announcementVisible, hideAnnouncement } = useStore(
    useShallow((state) => ({
      announcementVisible: state.announcementVisible,
      hideAnnouncement: state.hideAnnouncement,
    })),
  );
  if (!announcementVisible) return null;
  return (
    <div
      role="region"
      aria-label="Anuncio del campus"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 101,
        background: 'linear-gradient(135deg,var(--color-accent),var(--color-accent2))',
        color: '#fff',
        padding: '8px 44px 8px 16px',
        fontSize: 12,
        fontWeight: 600,
        textAlign: 'center',
      }}
    >
      📅 Semana de Inducción · Lun 8–Vie 12 · Auditorio Mayor · 9:00 AM
      <button
        type="button"
        onClick={hideAnnouncement}
        aria-label="Cerrar anuncio"
        style={{
          position: 'absolute',
          right: 12,
          top: '50%',
          transform: 'translateY(-50%)',
          color: 'rgba(255,255,255,.75)',
          fontSize: 15,
          cursor: 'pointer',
        }}
      >
        ✕
      </button>
    </div>
  );
}

// ── Heatmap active badge ──────────────────────────────────────────────────────
export function HeatmapBadge({ topOffset }) {
  const { layers } = useStore(useShallow((state) => ({ layers: state.layers })));
  if (!layers.heatmap) return null;
  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        top: topOffset,
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(249,115,22,.88)',
        color: '#fff',
        fontSize: 11,
        fontWeight: 700,
        padding: '5px 14px',
        borderRadius: 'var(--radius-full)',
        backdropFilter: 'var(--blur)',
        WebkitBackdropFilter: 'var(--blur)',
        zIndex: 60,
        animation: 'fadeIn 300ms ease',
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      🔥 Mapa de calor activo · zonas más visitadas
    </div>
  );
}

// ── Loader ────────────────────────────────────────────────────────────────────
export function Loader() {
  const { mapReady } = useStore(useShallow((state) => ({ mapReady: state.mapReady })));
  const [out, setOut] = useState(false);

  useEffect(() => {
    if (mapReady) setTimeout(() => setOut(true), 400);
  }, [mapReady]);

  if (out) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!mapReady}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--color-bg)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        opacity: mapReady ? 0 : 1,
        pointerEvents: mapReady ? 'none' : 'auto',
        transition: 'opacity 400ms ease',
      }}
    >
      <div
        style={{
          width: 68,
          height: 68,
          background: 'linear-gradient(135deg,var(--color-accent),var(--color-accent2))',
          borderRadius: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 30,
          color: '#fff',
          boxShadow: '0 8px 28px rgba(99,102,241,.35)',
          animation: 'loaderPulse 1.4s ease-in-out infinite',
        }}
      >
        🗺️
      </div>

      <div style={{ width: 180, height: 3, background: 'var(--color-border)', borderRadius: 2, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            borderRadius: 2,
            background: 'linear-gradient(90deg,var(--color-accent),var(--color-accent3))',
            animation: 'loaderBar 2s ease-in-out forwards',
          }}
        />
      </div>

      <p style={{ fontSize: 13, color: 'var(--color-text3)', fontWeight: 500 }}>Cargando UniMaps...</p>

      <style>{`
        @keyframes loaderPulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.06)} }
        @keyframes loaderBar   { from{width:0} to{width:100%} }
      `}</style>
    </div>
  );
}

// ── Welcome Popup ─────────────────────────────────────────────────────────────
export function WelcomePopup() {
  const { mapReady } = useStore(useShallow((state) => ({ mapReady: state.mapReady })));
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!mapReady) return;
    // A shared deep link should land on the place itself, not behind a modal.
    if (new URLSearchParams(window.location.search).has('lugar')) {
      sessionStorage.setItem('unimaps-welcome', '1');
      return;
    }
    if (!sessionStorage.getItem('unimaps-welcome')) {
      setTimeout(() => setVisible(true), 3000);
      sessionStorage.setItem('unimaps-welcome', '1');
    }
  }, [mapReady]);

  useEffect(() => {
    if (!visible) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setVisible(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setVisible(false);
      }}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,.5)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        zIndex: 600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        animation: 'fadeIn 250ms ease',
      }}
    >
      <div
        style={{
          background: 'var(--color-surface)',
          borderRadius: 20,
          padding: 26,
          maxWidth: 380,
          width: '100%',
          boxShadow: 'var(--shadow-xl)',
          border: '1px solid var(--color-border)',
          animation: 'popIn 350ms cubic-bezier(.4,0,.2,1)',
          position: 'relative',
        }}
      >
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Cerrar bienvenida"
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            color: 'var(--color-text3)',
            fontSize: 17,
            cursor: 'pointer',
          }}
        >
          ✕
        </button>

        <div style={{ fontSize: 36, marginBottom: 12, display: 'block' }}>🗺️</div>
        <h2 id="welcome-title" style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-text)', marginBottom: 8 }}>
          ¡Bienvenido al Campus!
        </h2>
        <p style={{ fontSize: 13, color: 'var(--color-text2)', lineHeight: 1.6, marginBottom: 18 }}>
          Usa el <strong>buscador inteligente</strong>: prueba <em>"cafetería cerca de D14"</em> o <em>"salón 1000"</em>
          .<br />
          Activa <strong>📍 GPS</strong> para obtener rutas automáticas.
          <br />
          Guarda lugares con <strong>⭐</strong> y activa <strong>🔥</strong> para ver el heatmap de uso.
        </p>
        <button
          type="button"
          autoFocus
          onClick={() => setVisible(false)}
          style={{
            width: '100%',
            height: 42,
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-accent)',
            color: '#fff',
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(99,102,241,.3)',
          }}
        >
          ✅ Explorar campus
        </button>
      </div>
    </div>
  );
}
