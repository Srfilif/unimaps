// src/components/SidePanel.jsx
import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import { CATEGORIES, CAT_KEYS, getCat } from '@unimaps/shared';

export default function SidePanel({ onOpenPlace }) {
  const { panelOpen, panelView, closePanel, favorites, toggleFav, campusPlaces, layers, toggleLayer } = useStore(
    useShallow((state) => ({
      panelOpen: state.panelOpen,
      panelView: state.panelView,
      closePanel: state.closePanel,
      favorites: state.favorites,
      toggleFav: state.toggleFav,
      campusPlaces: state.campusPlaces,
      layers: state.layers,
      toggleLayer: state.toggleLayer,
    })),
  );

  useEffect(() => {
    if (!panelOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelOpen, closePanel]);

  const titles = {
    favorites: '⭐ Favoritos',
    layers: '🗂 Capas del Mapa',
    about: 'ℹ️ Acerca de',
  };

  return (
    <>
      {/* Overlay */}
      <div
        aria-hidden="true"
        onClick={closePanel}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,.45)',
          backdropFilter: 'blur(3px)',
          WebkitBackdropFilter: 'blur(3px)',
          zIndex: 250,
          opacity: panelOpen ? 1 : 0,
          pointerEvents: panelOpen ? 'auto' : 'none',
          transition: 'opacity 300ms ease',
        }}
      />

      {/* Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={titles[panelView] ?? 'Menú'}
        aria-hidden={!panelOpen}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          bottom: 0,
          width: 'var(--panel-w)',
          maxWidth: '92vw',
          background: 'var(--color-surface)',
          backdropFilter: 'var(--blur)',
          WebkitBackdropFilter: 'var(--blur)',
          borderRight: '1px solid var(--color-border)',
          boxShadow: '8px 0 40px rgba(0,0,0,.12)',
          zIndex: 300,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          transform: panelOpen ? 'translateX(0)' : 'translateX(-100%)',
          transition: 'transform 350ms cubic-bezier(.4,0,.2,1)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '18px 18px 14px',
            borderBottom: '1px solid var(--color-border)',
            flexShrink: 0,
          }}
        >
          <h2 style={{ fontSize: 17, fontWeight: 800, color: 'var(--color-text)' }}>{titles[panelView] ?? 'Menú'}</h2>
          <button
            type="button"
            onClick={closePanel}
            aria-label="Cerrar panel"
            style={{
              color: 'var(--color-text3)',
              fontSize: 17,
              padding: 4,
              borderRadius: 7,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 16px' }}>
          {panelView === 'favorites' && (
            <FavoritesView
              favorites={favorites}
              campusPlaces={campusPlaces}
              onOpen={(place) => {
                closePanel();
                onOpenPlace(place);
              }}
              onRemove={(place) => toggleFav(place)}
            />
          )}
          {panelView === 'layers' && <LayersView layers={layers} campusPlaces={campusPlaces} onToggle={toggleLayer} />}
          {panelView === 'about' && <AboutView />}
        </div>
      </aside>
    </>
  );
}

// ── Favorites view ────────────────────────────────────────────────────────────
function FavoritesView({ favorites, campusPlaces, onOpen, onRemove }) {
  if (favorites.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--color-text3)' }}>
        <div style={{ fontSize: 36, marginBottom: 10, opacity: 0.3 }}>⭐</div>
        <p style={{ fontSize: 13 }}>
          No tienes favoritos.
          <br />
          Abre un lugar y toca ⭐ para guardarlo.
        </p>
      </div>
    );
  }

  return (
    <div>
      {favorites.map((fav) => {
        const cat = getCat(fav.cat);
        const place = campusPlaces.find((p) => p.id === fav.id);
        return (
          <div
            key={fav.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: 10,
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              marginBottom: 7,
              cursor: 'pointer',
              transition: 'all var(--trans)',
            }}
            onClick={() => {
              if (place) onOpen(place);
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--color-accent)';
              e.currentTarget.style.background = 'rgba(99,102,241,.05)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--color-border)';
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: cat.bg,
                fontSize: 17,
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {fav.emoji}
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
                {fav.nombre}
              </div>
              <div style={{ fontSize: 10, color: 'var(--color-text3)', textTransform: 'capitalize' }}>{cat.label}</div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(fav);
              }}
              style={{ color: 'var(--color-text3)', fontSize: 13, padding: 4, borderRadius: 5 }}
            >
              🗑
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ── Layers view ───────────────────────────────────────────────────────────────
function LayersView({ layers, campusPlaces, onToggle }) {
  const extraLayers = [
    ['labels', '🏷️', 'Etiquetas permanentes'],
    ['heatmap', '🔥', 'Heatmap de uso'],
    ['routes', '🗺️', 'Mostrar rutas'],
  ];

  return (
    <div>
      <p style={{ fontSize: 12, color: 'var(--color-text3)', marginBottom: 16, lineHeight: 1.5 }}>
        Activa o desactiva capas en tiempo real. El heatmap muestra las zonas más concurridas del campus.
      </p>

      {CAT_KEYS.map((key) => {
        const cfg = CATEGORIES[key];
        const count = campusPlaces.filter((p) => p.cat === key).length;
        return (
          <LayerRow key={key} on={layers[key] !== false} onToggle={() => onToggle(key)}>
            <div style={{ width: 11, height: 11, borderRadius: '50%', background: cfg.color }} />
            {cfg.emoji} {cfg.label}
            {count > 0 && (
              <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--color-text3)', marginLeft: 4 }}>
                ({count})
              </span>
            )}
          </LayerRow>
        );
      })}

      <div style={{ height: 1, background: 'var(--color-border)', margin: '12px 0' }} />

      {extraLayers.map(([key, emoji, label]) => (
        <LayerRow key={key} on={layers[key] !== false} onToggle={() => onToggle(key)}>
          {emoji} {label}
        </LayerRow>
      ))}

      <div style={{ height: 1, background: 'var(--color-border)', margin: '12px 0' }} />

      {/* AI search tip */}
      <div
        style={{
          background: 'rgba(99,102,241,.07)',
          borderRadius: 10,
          padding: '10px 12px',
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-accent)', marginBottom: 6 }}>
          🧠 Búsqueda IA
        </div>
        <p style={{ fontSize: 11, color: 'var(--color-text3)', lineHeight: 1.6 }}>
          Prueba búsquedas como:
          <br />
          <strong>"cafetería cerca de ingeniería"</strong>
          <br />
          <strong>"salón 1000 D14"</strong>
          <br />
          <strong>"baño más cercano"</strong>
          <br />
          <strong>"piscina universitaria"</strong>
        </p>
      </div>
    </div>
  );
}

function LayerRow({ children, on, onToggle }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        padding: '10px 0',
        border: 'none',
        borderBottom: '1px solid var(--color-border)',
        background: 'transparent',
        cursor: 'pointer',
        textAlign: 'left',
      }}
    >
      <span
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 7,
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--color-text)',
        }}
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        style={{
          width: 36,
          height: 20,
          borderRadius: 10,
          background: on ? 'var(--color-accent)' : 'var(--color-border)',
          position: 'relative',
          transition: 'background var(--trans)',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 3,
            left: 3,
            width: 14,
            height: 14,
            borderRadius: '50%',
            background: '#fff',
            transition: 'transform var(--trans)',
            transform: on ? 'translateX(16px)' : 'none',
          }}
        />
      </span>
    </button>
  );
}

function AboutView() {
  return (
    <div style={{ fontSize: 13, color: 'var(--color-text2)', lineHeight: 1.6 }}>
      <div style={{ fontSize: 36, marginBottom: 12, textAlign: 'center' }}>🗺️</div>
      <p style={{ marginBottom: 12 }}>
        <strong>UniMaps</strong> es un sistema de mapas interactivos universitarios con búsqueda inteligente, heatmap de
        uso, rutas y gestión de múltiples sedes.
      </p>
      <p style={{ marginBottom: 12, fontSize: 12 }}>
        Arquitectura: <code style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>campuses.json</code> →{' '}
        <code style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>/campuses/:id/geo.json</code> +{' '}
        <code style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>places.json</code>
      </p>
      <p style={{ fontSize: 12, color: 'var(--color-text3)' }}>
        Stack: React + Vite · Zustand · Leaflet.js · Fuse.js · CartoDB Voyager
      </p>
    </div>
  );
}
