# ADR 0001 — Consolidate into a pnpm monorepo

- Status: Accepted
- Date: 2026-11-28

## Context

The product existed as two repositories: `mapauv-react` (the React/Vite student
application) and `mapauv-back` (an earlier static prototype with Leaflet,
search, routing and UI scripts). They shared concepts — categories, coordinate
handling, GeoJSON joining, walking-time estimates — but not code. Two
repositories meant two lockfiles, two dependency trees, two Docker builds and no
way to change a shared concept once.

The application is a single SPA, so a monorepo was only worth it if it carried
real shared code and one build/deploy pipeline.

## Decision

Consolidate into one repository, `unimaps`, using a **pnpm workspace**:

- `apps/app` — the student SPA (the only deployable application).
- `packages/shared` — framework-agnostic domain logic.
- `packages/eslint-config`, `packages/typescript-config` — tooling presets.
- `infrastructure/` — Dockerfile, nginx configuration, scripts.
- `legacy/prototype` — the old prototype, preserved but not a workspace package.

pnpm is pinned through `packageManager` (`pnpm@10.18.0`) and the root scripts
delegate to workspace filters so every documented command is real:

```
pnpm dev | build | lint | typecheck | test | format | clean | verify
```

## Consequences

- One lockfile (`pnpm-lock.yaml`), one dependency resolution, one CI pipeline,
  one Docker build context.
- Shared logic is imported as `@unimaps/shared`; a change lands everywhere at
  once.
- `npm`/`yarn` lockfiles are not supported. `.npmrc` and `onlyBuiltDependencies`
  must be kept in sync with pnpm 10's script-blocking default.
- The Dockerfile must copy individual `package.json` files into the `deps`
  stage; adding a workspace package requires updating that list.
- pnpm's strict node_modules layout means bind-mounting host dependencies into
  the dev container breaks symlinks — the dev compose file mounts sources only.

## Alternatives considered

- **Keep two repositories, publish a shared package.** Rejected: no publishing
  pipeline, version churn, and the prototype is not a maintained dependency.
- **npm workspaces.** Rejected: no first-class dependency isolation or
  `--filter` ergonomics; the project already standardised on pnpm.

## References

- [Migration report](../migration/README.md)
- [Monorepo architecture](../architecture/overview.md)
