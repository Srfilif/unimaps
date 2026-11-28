// src/components/Legend.jsx
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import { CATEGORIES, CAT_KEYS } from '@unimaps/shared';

export default function Legend() {
  const { legendVisible, campusPlaces, layers, toggleLayer } = useStore(
    useShallow((state) => ({
      legendVisible: state.legendVisible,
      campusPlaces: state.campusPlaces,
      layers: state.layers,
      toggleLayer: state.toggleLayer,
    })),
  );

  return (
    <div
      style={{
        position: 'fixed',
        left: 14,
        bottom: 'calc(var(--nav-h) + 14px)',
        background: 'var(--color-surface)',
        backdropFilter: 'var(--blur)',
        WebkitBackdropFilter: 'var(--blur)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-md)',
        padding: '12px 14px',
        zIndex: 50,
        maxWidth: 172,
        transition: 'transform var(--trans), opacity var(--trans)',
        transform: legendVisible ? 'none' : 'translateY(16px)',
        opacity: legendVisible ? 1 : 0,
        pointerEvents: legendVisible ? 'auto' : 'none',
      }}
    >
      <div
        style={{
          fontSize: 9,
          fontWeight: 800,
          color: 'var(--color-text3)',
          textTransform: 'uppercase',
          letterSpacing: '1px',
          marginBottom: 8,
        }}
      >
        Categorías
      </div>

      {CAT_KEYS.map((key) => {
        const cfg = CATEGORIES[key];
        const count = campusPlaces.filter((p) => p.cat === key).length;
        if (!count) return null;
        const on = layers[key] !== false;
        return (
          <button
            type="button"
            key={key}
            onClick={() => toggleLayer(key)}
            aria-pressed={on}
            aria-label={`Capa ${cfg.label}: ${count} lugares`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              width: '100%',
              marginBottom: 5,
              cursor: 'pointer',
              padding: '2px 4px',
              borderRadius: 5,
              border: 'none',
              background: 'transparent',
              textAlign: 'left',
              opacity: on ? 1 : 0.35,
              transition: 'all var(--trans)',
            }}
          >
            <span
              aria-hidden="true"
              style={{ width: 9, height: 9, borderRadius: '50%', background: cfg.color, flexShrink: 0 }}
            />
            <span style={{ fontSize: 11, color: 'var(--color-text2)', fontWeight: 500 }}>{cfg.label}</span>
            <span style={{ marginLeft: 'auto', fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--color-text3)' }}>
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ── LayerPanel ────────────────────────────────────────────────────────────────
export function LayerPanel({ bottomOffset }) {
  const { layerPanelVisible, layers, toggleLayer, campusPlaces } = useStore(
    useShallow((state) => ({
      layerPanelVisible: state.layerPanelVisible,
      layers: state.layers,
      toggleLayer: state.toggleLayer,
      campusPlaces: state.campusPlaces,
    })),
  );

  const extraLayers = [
    ['labels', '🏷️', 'Etiquetas'],
    ['heatmap', '🔥', 'Heatmap'],
    ['routes', '🗺️', 'Rutas'],
  ];

  return (
    <div
      style={{
        position: 'fixed',
        left: 14,
        bottom: bottomOffset,
        background: 'var(--color-surface)',
        backdropFilter: 'var(--blur)',
        WebkitBackdropFilter: 'var(--blur)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-lg)',
        padding: 14,
        zIndex: 60,
        width: 224,
        transition: 'transform var(--trans), opacity var(--trans)',
        transform: layerPanelVisible ? 'none' : 'translateY(16px) scale(0.95)',
        opacity: layerPanelVisible ? 1 : 0,
        pointerEvents: layerPanelVisible ? 'auto' : 'none',
      }}
    >
      <div
        style={{
          fontSize: 10,
          fontWeight: 800,
          color: 'var(--color-text3)',
          textTransform: 'uppercase',
          letterSpacing: '1px',
          marginBottom: 10,
        }}
      >
        Capas del mapa
      </div>

      {CAT_KEYS.map((key) => {
        const cfg = CATEGORIES[key];
        const count = campusPlaces.filter((p) => p.cat === key).length;
        return (
          <LayerRow
            key={key}
            label={cfg.label}
            dot={cfg.color}
            on={layers[key] !== false}
            onChange={() => toggleLayer(key)}
          >
            {count > 0 && (
              <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--color-text3)', marginLeft: 4 }}>
                ({count})
              </span>
            )}
          </LayerRow>
        );
      })}

      <div style={{ height: 1, background: 'var(--color-border)', margin: '10px 0' }} />

      {extraLayers.map(([key, emoji, label]) => (
        <LayerRow key={key} label={`${emoji} ${label}`} on={layers[key] !== false} onChange={() => toggleLayer(key)} />
      ))}
    </div>
  );
}

function LayerRow({ label, dot, on, onChange, children }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onChange}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        padding: '6px 0',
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
          fontSize: 12,
          fontWeight: 600,
          color: 'var(--color-text)',
        }}
      >
        {dot && <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', background: dot }} />}
        {label}
        {children}
      </span>
      {/* Toggle (visual only: the row is the control) */}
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
