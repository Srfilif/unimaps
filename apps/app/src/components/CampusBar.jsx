// src/components/CampusBar.jsx
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';

export default function CampusBar({ topOffset = 60 }) {
  const { campusList, activeCampus, setActiveCampus, setSheetOpen, clearSelectedPlace, addToast } = useStore(
    useShallow((state) => ({
      campusList: state.campusList,
      activeCampus: state.activeCampus,
      setActiveCampus: state.setActiveCampus,
      setSheetOpen: state.setSheetOpen,
      clearSelectedPlace: state.clearSelectedPlace,
      addToast: state.addToast,
    })),
  );

  const switchCampus = (campus) => {
    setActiveCampus(campus);
    setSheetOpen(false);
    clearSelectedPlace();
    addToast(`Campus: ${campus.name}`, campus.emoji);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: topOffset,
        left: 0,
        right: 0,
        height: 'var(--campus-h)',
        background: 'var(--color-glass)',
        backdropFilter: 'var(--blur)',
        WebkitBackdropFilter: 'var(--blur)',
        borderBottom: '1px solid var(--color-border)',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '0 14px',
        overflowX: 'auto',
        scrollbarWidth: 'none',
        zIndex: 99,
      }}
    >
      <style>{`div::-webkit-scrollbar { display: none; }`}</style>

      {campusList.map((campus) => {
        const isActive = activeCampus?.id === campus.id;
        return (
          <button
            key={campus.id}
            onClick={() => switchCampus(campus)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 13px',
              borderRadius: 'var(--radius-full)',
              border: `1.5px solid ${isActive ? 'var(--color-accent)' : 'var(--color-border)'}`,
              background: isActive ? 'var(--color-accent)' : 'var(--color-surface)',
              color: isActive ? '#fff' : 'var(--color-text2)',
              fontSize: 12,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              flexShrink: 0,
              transition: 'all var(--trans)',
              boxShadow: isActive ? '0 4px 12px rgba(99,102,241,.3)' : 'none',
            }}
          >
            <span>{campus.emoji}</span>
            {campus.short}
          </button>
        );
      })}

      <div style={{ width: 1, height: 18, background: 'var(--color-border)', margin: '0 4px', flexShrink: 0 }} />

      <button
        onClick={() => addToast('Gestor de sedes próximamente', '✏️')}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '5px 13px',
          borderRadius: 'var(--radius-full)',
          border: '1.5px solid rgba(99,102,241,.3)',
          background: 'var(--color-surface)',
          color: 'var(--color-accent)',
          fontSize: 12,
          fontWeight: 600,
          whiteSpace: 'nowrap',
          flexShrink: 0,
          cursor: 'pointer',
          transition: 'all var(--trans)',
        }}
      >
        + Sede
      </button>
    </div>
  );
}
