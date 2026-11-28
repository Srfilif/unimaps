// src/components/Header.jsx
import { useRef, useState, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store/useStore';
import { aiSearch, detectIntent, featureCenter, fmtDist, getCat, haversine } from '@unimaps/shared';

export default function Header({ fuseRef, onSelectPlace, style }) {
  const { campusGeo, userLoc, searchHistory, addHistory, removeHistory, dark, toggleDark, openPanel } = useStore(
    useShallow((state) => ({
      campusGeo: state.campusGeo,
      userLoc: state.userLoc,
      searchHistory: state.searchHistory,
      addHistory: state.addHistory,
      removeHistory: state.removeHistory,
      dark: state.dark,
      toggleDark: state.toggleDark,
      openPanel: state.openPanel,
    })),
  );

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [intent, setIntent] = useState(null);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);

  const inputRef = useRef(null);
  const debounce = useRef(null);

  const runSearch = useCallback(
    (q) => {
      if (!fuseRef.current || q.length < 2) {
        setResults([]);
        setIntent(null);
        return;
      }
      setIntent(detectIntent(q));
      setResults(aiSearch(q, fuseRef.current, campusGeo, userLoc));
    },
    [fuseRef, campusGeo, userLoc],
  );

  const handleInput = (e) => {
    const q = e.target.value;
    setQuery(q);
    setCursor(-1);
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => runSearch(q), 180);
    setOpen(true);
  };

  const handleKey = (e) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      setCursor((c) => Math.min(c + 1, results.length - 1));
      e.preventDefault();
    }
    if (e.key === 'ArrowUp') {
      setCursor((c) => Math.max(c - 1, -1));
      e.preventDefault();
    }
    if (e.key === 'Enter' && cursor >= 0) {
      select(results[cursor]);
    }
    if (e.key === 'Enter' && cursor < 0 && results[0]) {
      select(results[0]);
    }
    if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  const select = (place) => {
    addHistory(query || place.nombre, place.id);
    setQuery('');
    setOpen(false);
    setResults([]);
    setCursor(-1);
    onSelectPlace(place);
  };

  const clear = () => {
    setQuery('');
    setOpen(false);
    setResults([]);
    inputRef.current?.focus();
  };

  const INTENT_LABEL = {
    cerca: 'lugares más cercanos',
    comida: 'lugares de comida',
    baño: 'sanitarios',
    deporte: 'instalaciones deportivas',
    salud: 'servicios de salud',
    ruta: 'destino detectado',
  };

  return (
    <>
      {/* Click-outside backdrop */}
      {open && (
        <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 149 }} onClick={() => setOpen(false)} />
      )}

      <header
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 'var(--header-h)',
          background: 'var(--color-glass)',
          backdropFilter: 'var(--blur)',
          WebkitBackdropFilter: 'var(--blur)',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '0 14px',
          zIndex: 100,
          ...style,
        }}
      >
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexShrink: 0 }}>
          <div
            style={{
              width: 34,
              height: 34,
              background: 'linear-gradient(135deg,var(--color-accent),var(--color-accent2))',
              borderRadius: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
              color: '#fff',
              boxShadow: '0 4px 12px rgba(99,102,241,.3)',
            }}
          >
            🗺️
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '-0.3px', color: 'var(--color-text)' }}>
              UniMaps
            </div>
            <div style={{ fontSize: 10, color: 'var(--color-text3)', fontWeight: 400 }}>Mapa Interactivo</div>
          </div>
        </div>

        {/* Search */}
        <div style={{ flex: 1, position: 'relative', maxWidth: 520, zIndex: 150 }} onClick={(e) => e.stopPropagation()}>
          <span
            style={{
              position: 'absolute',
              left: 13,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-text3)',
              fontSize: 13,
              pointerEvents: 'none',
            }}
          >
            🔍
          </span>

          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={open}
            aria-controls="search-results"
            aria-autocomplete="list"
            aria-label="Buscar lugares en el campus"
            aria-activedescendant={cursor >= 0 ? `search-result-${cursor}` : undefined}
            value={query}
            onChange={handleInput}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKey}
            placeholder="'cafetería cerca de D14', 'salón 1000 D14'..."
            autoComplete="off"
            spellCheck={false}
            style={{
              width: '100%',
              height: 38,
              padding: '0 36px 0 38px',
              borderRadius: 'var(--radius-full)',
              border: '1.5px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-text)',
              fontSize: 13,
              fontWeight: 500,
              outline: 'none',
              transition: 'border-color var(--trans), box-shadow var(--trans)',
            }}
            onFocusCapture={(e) => {
              e.target.style.borderColor = 'var(--color-accent)';
              e.target.style.boxShadow = '0 0 0 3px rgba(99,102,241,.15)';
            }}
            onBlurCapture={(e) => {
              e.target.style.borderColor = 'var(--color-border)';
              e.target.style.boxShadow = 'none';
            }}
          />

          {query && (
            <button
              type="button"
              onClick={clear}
              aria-label="Limpiar búsqueda"
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: 'var(--color-text3)',
                color: '#fff',
                fontSize: 9,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ✕
            </button>
          )}

          {/* Dropdown */}
          {open && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                right: 0,
                background: 'var(--color-surface)',
                backdropFilter: 'var(--blur)',
                WebkitBackdropFilter: 'var(--blur)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-lg)',
                maxHeight: 380,
                overflowY: 'auto',
                animation: 'slideDown 180ms ease',
              }}
            >
              {/* Intent badge */}
              {intent && (
                <div
                  style={{
                    padding: '8px 12px',
                    fontSize: 12,
                    color: 'var(--color-accent)',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    background: 'rgba(99,102,241,.07)',
                  }}
                >
                  🧠 Búsqueda contextual: {INTENT_LABEL[intent] ?? intent}
                </div>
              )}

              {/* No results */}
              {query.length >= 2 && results.length === 0 && (
                <div style={{ padding: 24, textAlign: 'center', color: 'var(--color-text3)', fontSize: 13 }}>
                  😕 Sin resultados para "<strong>{query}</strong>"
                </div>
              )}

              {/* Results */}
              {results.length > 0 && (
                <>
                  <SectionTitle>
                    {results.length} resultado{results.length !== 1 && 's'}
                  </SectionTitle>
                  <div id="search-results" role="listbox" aria-label="Resultados de búsqueda">
                    {results.map((p, i) => {
                      const cat = getCat(p.cat);
                      const feat = campusGeo?.features.find((f) => f.properties.placeId === p.id);
                      const center = feat ? featureCenter(feat) : null;
                      const dist = center && userLoc ? fmtDist(haversine(userLoc, center)) : null;
                      return (
                        <SearchItem
                          key={p.id}
                          index={i}
                          active={cursor === i}
                          emoji={p.emoji}
                          name={p.nombre}
                          meta={`${cat.label} · Piso ${p.piso ?? 1}`}
                          badge={dist}
                          catColor={cat.color}
                          catBg={cat.bg}
                          onClick={() => select(p)}
                        />
                      );
                    })}
                  </div>
                </>
              )}

              {/* History */}
              {!query && searchHistory.length > 0 && (
                <>
                  <SectionTitle>Búsquedas recientes</SectionTitle>
                  {searchHistory.slice(0, 6).map((h, i) => (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 12px',
                        cursor: 'pointer',
                        color: 'var(--color-text2)',
                        fontSize: 13,
                        transition: 'background var(--trans)',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(99,102,241,.07)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      onClick={() => {
                        setQuery(h.query);
                        runSearch(h.query);
                      }}
                    >
                      <span style={{ fontSize: 12, color: 'var(--color-text3)' }}>🕐</span>
                      <span style={{ flex: 1 }}>{h.query}</span>
                      <button
                        style={{ color: 'var(--color-text3)', fontSize: 11, padding: '2px 5px', borderRadius: 4 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          removeHistory(i);
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right buttons */}
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <IconBtn onClick={toggleDark} title="Modo oscuro" ariaLabel="Modo oscuro" active={dark} ariaPressed>
            🌙
          </IconBtn>
          <IconBtn onClick={() => openPanel('layers')} title="Capas" ariaLabel="Abrir capas del mapa">
            ⊞
          </IconBtn>
        </div>
      </header>
    </>
  );
}

function SectionTitle({ children }) {
  return (
    <div
      style={{
        padding: '8px 12px 4px',
        fontSize: 10,
        fontWeight: 700,
        color: 'var(--color-text3)',
        textTransform: 'uppercase',
        letterSpacing: '1px',
      }}
    >
      {children}
    </div>
  );
}

function SearchItem({ index, active, emoji, name, meta, badge, catColor, catBg, onClick }) {
  return (
    <div
      id={`search-result-${index}`}
      role="option"
      aria-selected={active}
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '9px 12px',
        cursor: 'pointer',
        background: active ? 'rgba(99,102,241,.09)' : 'transparent',
        transition: 'background var(--trans)',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(99,102,241,.09)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = active ? 'rgba(99,102,241,.09)' : 'transparent')}
    >
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 9,
          background: catBg,
          color: catColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 15,
          flexShrink: 0,
        }}
      >
        {emoji}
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
          {name}
        </div>
        <div style={{ fontSize: 10, color: 'var(--color-text3)', marginTop: 1 }}>{meta}</div>
      </div>
      {badge && (
        <div style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--color-text3)', flexShrink: 0 }}>
          {badge}
        </div>
      )}
    </div>
  );
}

function IconBtn({ children, onClick, title, active, ariaLabel, ariaPressed }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel ?? title}
      aria-pressed={ariaPressed ? Boolean(active) : undefined}
      style={{
        width: 38,
        height: 38,
        borderRadius: 'var(--radius-sm)',
        background: active ? 'rgba(99,102,241,.12)' : 'var(--color-surface)',
        border: `1.5px solid ${active ? 'var(--color-accent)' : 'var(--color-border)'}`,
        color: active ? 'var(--color-accent)' : 'var(--color-text2)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 16,
        transition: 'all var(--trans)',
      }}
    >
      {children}
    </button>
  );
}
