import { useStore } from '../store/useStore';

/**
 * Persistent, actionable replacement for the old transient toast when campus
 * data cannot be loaded or does not satisfy the data contract.
 */
export default function DataErrorPanel() {
  const dataStatus = useStore((state) => state.dataStatus);
  const dataError = useStore((state) => state.dataError);
  const dataIssues = useStore((state) => state.dataIssues);
  const reloadData = useStore((state) => state.reloadData);

  if (dataStatus !== 'error') return null;

  return (
    <div
      role="alert"
      style={{
        position: 'fixed',
        left: 12,
        right: 12,
        bottom: 'calc(var(--nav-h) + 16px)',
        zIndex: 400,
        maxWidth: 520,
        margin: '0 auto',
        background: 'var(--color-surface)',
        border: '1.5px solid #ef4444',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-lg)',
        padding: '14px 16px',
        pointerEvents: 'auto',
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--color-text)', marginBottom: 4 }}>
        ⚠️ No se pudieron cargar los datos del campus
      </div>

      <p style={{ fontSize: 12, color: 'var(--color-text2)', lineHeight: 1.5, marginBottom: 10 }}>
        {dataError ?? 'Error desconocido'}
      </p>

      {dataIssues.length > 0 && (
        <details style={{ marginBottom: 10 }}>
          <summary style={{ fontSize: 11, color: 'var(--color-text3)', cursor: 'pointer' }}>
            Ver detalles ({dataIssues.length})
          </summary>
          <ul
            style={{
              margin: '8px 0 0',
              paddingLeft: 18,
              maxHeight: 140,
              overflowY: 'auto',
              fontFamily: 'var(--mono)',
              fontSize: 10,
              lineHeight: 1.6,
              color: 'var(--color-text3)',
            }}
          >
            {dataIssues.slice(0, 20).map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </details>
      )}

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button
          type="button"
          onClick={reloadData}
          style={{
            height: 34,
            padding: '0 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--color-accent)',
            color: '#fff',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Reintentar
        </button>
        <span style={{ fontSize: 10, color: 'var(--color-text3)' }}>
          El mapa permanece vacío hasta que los datos sean válidos.
        </span>
      </div>
    </div>
  );
}
