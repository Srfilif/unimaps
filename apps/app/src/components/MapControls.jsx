// src/components/MapControls.jsx
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';

export default function MapControls({ onZoomIn, onZoomOut, onStartGPS, onStopGPS, onEnableCompass, topOffset }) {
  const {
    trackingGPS,
    layerPanelVisible,
    toggleLayerPanel,
    layers,
    toggleLayer,
    legendVisible,
    toggleLegend,
    compassAngle,
  } = useStore(
    useShallow((state) => ({
      trackingGPS: state.trackingGPS,
      layerPanelVisible: state.layerPanelVisible,
      toggleLayerPanel: state.toggleLayerPanel,
      layers: state.layers,
      toggleLayer: state.toggleLayer,
      legendVisible: state.legendVisible,
      toggleLegend: state.toggleLegend,
      compassAngle: state.compassAngle,
    })),
  );

  return (
    <>
      {/* Floating control column */}
      <div
        style={{
          position: 'fixed',
          right: 14,
          top: topOffset,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          zIndex: 50,
        }}
      >
        <CtrlBtn
          onClick={trackingGPS ? onStopGPS : onStartGPS}
          active={trackingGPS}
          title="Mi ubicación"
          ariaLabel={trackingGPS ? 'Detener mi ubicación' : 'Mostrar mi ubicación'}
          ariaPressed
        >
          📍
        </CtrlBtn>

        <CtrlBtn onClick={onZoomIn} title="Acercar" ariaLabel="Acercar el mapa">
          +
        </CtrlBtn>
        <CtrlBtn onClick={onZoomOut} title="Alejar" ariaLabel="Alejar el mapa">
          −
        </CtrlBtn>

        <Separator />

        <CtrlBtn
          onClick={toggleLayerPanel}
          active={layerPanelVisible}
          title="Capas"
          ariaLabel="Panel de capas"
          ariaPressed
        >
          🗂
        </CtrlBtn>

        <CtrlBtn
          onClick={() => toggleLayer('heatmap')}
          active={layers.heatmap}
          title="Mapa de calor"
          ariaLabel="Mapa de calor"
          ariaPressed
        >
          🔥
        </CtrlBtn>

        <CtrlBtn onClick={toggleLegend} active={legendVisible} title="Leyenda" ariaLabel="Leyenda" ariaPressed>
          ℹ️
        </CtrlBtn>
      </div>

      {/* Compass */}
      <button
        type="button"
        onClick={onEnableCompass}
        aria-label={`Activar brújula (actual: ${Math.round(compassAngle)} grados)`}
        title="Activar brújula"
        style={{
          position: 'fixed',
          right: 14,
          bottom: 'calc(var(--nav-h) + 14px)',
          width: 42,
          height: 42,
          borderRadius: '50%',
          background: 'var(--color-surface)',
          backdropFilter: 'var(--blur)',
          WebkitBackdropFilter: 'var(--blur)',
          border: '1.5px solid var(--color-border)',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          zIndex: 50,
          transition: 'all var(--trans)',
        }}
      >
        <div
          style={{
            width: 20,
            height: 20,
            position: 'relative',
            transition: 'transform .3s ease',
            transform: `rotate(${compassAngle}deg)`,
          }}
        >
          {/* North — red */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderBottom: '10px solid #ef4444',
            }}
          />
          {/* South — muted */}
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '10px solid var(--color-text3)',
            }}
          />
        </div>
      </button>
    </>
  );
}

function CtrlBtn({ children, onClick, active, title, ariaLabel, ariaPressed }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel ?? title}
      aria-pressed={ariaPressed ? Boolean(active) : undefined}
      style={{
        width: 40,
        height: 40,
        borderRadius: 'var(--radius-md)',
        background: active ? 'rgba(99,102,241,.12)' : 'var(--color-surface)',
        backdropFilter: 'var(--blur)',
        WebkitBackdropFilter: 'var(--blur)',
        border: `1.5px solid ${active ? 'var(--color-accent)' : 'var(--color-border)'}`,
        boxShadow: 'var(--shadow-sm)',
        color: active ? 'var(--color-accent)' : 'var(--color-text2)',
        fontSize: 15,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        transition: 'all var(--trans)',
      }}
    >
      {children}
    </button>
  );
}

function Separator() {
  return <div style={{ height: 1, background: 'var(--color-border)', margin: '2px 4px' }} />;
}
