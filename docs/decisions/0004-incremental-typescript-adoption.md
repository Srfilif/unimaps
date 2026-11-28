# ADR 0004 — Adopt TypeScript incrementally, keep UI code in JSX

- Status: Accepted
- Date: 2026-11-28

## Context

The migrated application mixes languages:

- `apps/app/src/main.tsx`, `App.tsx`, `store/useStore.ts` and the tests are
  TypeScript with `strict` enabled.
- Components (`Header`, `DetailSheet`, `SidePanel`, `Legend`, `MapControls`,
  `CampusBar`, `UI`) and hooks (`useCampusData`, `useLeafletMap`) are
  JavaScript/JSX.
- `@unimaps/shared` is strict TypeScript.

The migration brief explicitly forbids rewriting the application unnecessarily.
A mechanical conversion of ~2,000 lines of JSX during a repository move would
mix two kinds of risk (structure and typing) and would be untestable in the time
available.

## Decision

Adopt TypeScript incrementally:

- New source files are TypeScript.
- An existing JS/JSX file is converted when it is already being modified and
  has tests or manual verification covering it.
- The app tsconfig keeps `allowJs: true`, `checkJs: false` so the JSX tree
  compiles without being type-checked.
- Shared domain logic is always TypeScript, so the typed boundary is the
  `@unimaps/shared` API.

## Consequences

- The store, shared package and entry point are type-safe; UI components can
  still pass wrong props, misspell a store field, or pass GeoJSON coordinates in
  the wrong order without a compile error (audit `UNI-006`).
- `pnpm typecheck` is green but does not cover the largest part of the UI.
- Conversion is a reviewable, per-file task rather than a mega-commit, and it is
  sequenced in the remediation roadmap.
- Editors lose completions inside JSX files; the JSDoc annotations that exist are
  sparse.

## Alternatives considered

- **Convert everything during the migration.** Rejected: high risk, no tests for
  map behaviour, and out of scope for a restructure.
- **Stay JavaScript everywhere.** Rejected: the store and shared API benefit
  immediately from types, and new code has no reason to be untyped.

## References

- [Code style](../development/code-style.md)
- [Frontend audit](../audit/2026-11-28/frontend-audit.md)
