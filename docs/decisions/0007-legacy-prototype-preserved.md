# ADR 0007 — Keep the static prototype under `legacy/`, outside the workspace

- Status: Accepted
- Date: 2026-11-28

## Context

`mapauv-back` is an early static prototype: plain `index.html`, `map.js`,
`routing.js`, `search.js`, `ui.js`, `style.css`, `sw.js`, `geojson-handler.js`
and a `campus1.geojson` file. It is the historical origin of the product and
the reference for some behaviours (search phrasing, routing idea, heatmap).

It is not a maintained application: it has no build, no tests and no data
(`campus1.geojson` is 0 bytes).

## Decision

Preserve the prototype verbatim at `legacy/prototype/` and keep it **out of the
product**:

- not a pnpm workspace package (`pnpm-workspace.yaml` only matches `apps/*` and
  `packages/*`),
- ignored by ESLint (`legacy/**` in `sharedIgnores`) and Prettier
  (`.prettierignore`),
- excluded from the Docker build context (`.dockerignore`),
- its CC0 `LICENSE` and `.vscode/settings.json` remain untouched.

## Consequences

- The original implementation and its licensing remain auditable; nothing was
  deleted during the migration.
- Dead code stays in the repository and can confuse newcomers, so the README and
  this ADR state explicitly that it is not part of the product.
- Deleting it later is a one-directory change once the dataset question is
  resolved.
- It cannot be built or served by any workspace command; `pnpm dev` serves only
  `apps/app`.

## Alternatives considered

- **Delete the prototype.** Rejected: the brief required preserving existing
  work, and it is the only record of the static implementation.
- **Turn it into a workspace package.** Rejected: no build, no maintenance, would
  force lint/typecheck/format work on frozen code.

## References

- [Migration report](../migration/README.md#preserved-legacy-code)
- [README](../../README.md)
