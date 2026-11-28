import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Last-resort boundary: a render exception must never leave a blank page.
 * Reporting is intentionally a console call for now; a telemetry hook is a
 * separate roadmap item.
 */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[UniMaps] render error', error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div
        role="alert"
        style={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          background: 'var(--color-bg)',
          zIndex: 2000,
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: '100%',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 18,
            boxShadow: 'var(--shadow-xl)',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 34, marginBottom: 10 }}>🗺️</div>
          <h1 style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-text)', marginBottom: 8 }}>
            UniMaps encontró un problema
          </h1>
          <p style={{ fontSize: 13, color: 'var(--color-text2)', lineHeight: 1.6, marginBottom: 18 }}>
            La aplicación no pudo mostrar esta pantalla. Puedes reintentar; si el problema continúa, recarga la página.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              style={{
                flex: 1,
                height: 40,
                borderRadius: 'var(--radius-md)',
                border: '1.5px solid var(--color-border)',
                background: 'var(--color-bg)',
                color: 'var(--color-text)',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                flex: 1,
                height: 40,
                borderRadius: 'var(--radius-md)',
                background: 'var(--color-accent)',
                color: '#fff',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Recargar
            </button>
          </div>
        </div>
      </div>
    );
  }
}
