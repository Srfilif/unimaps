# Contributing to UniMaps

## Before you start

- The project is `UNLICENSED` (ADR 0008). Do not redistribute it or publish
  packages until licensing is resolved.
- Read [the architecture overview](docs/architecture/overview.md) and
  [code style](docs/development/code-style.md). Decisions live in
  [docs/decisions](docs/decisions/README.md); if you change an architectural
  choice, add an ADR instead of rewriting history.
- Never commit `.env`, credentials or a campus dataset you are not allowed to
  publish.

## Setup

```bash
corepack enable
pnpm install
pnpm dev          # web (5173) + API (5174); empty map without a dataset
```

Node >= 20.19 and pnpm 10.18.0 are pinned in `package.json` / `.nvmrc`.

## The gate

Every change must pass the same checks CI runs:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:bundle
```

`pnpm verify` runs them in order. Format first with `pnpm format`; do not
disable a rule or delete a test to make the gate pass — fix the cause.

## Making a change

1. Create a branch from `main`.
2. Keep the change focused. A migration-scale commit should be called out
   explicitly in the PR.
3. Add or update tests for logic changes. Domain logic belongs in
   `packages/shared` with tests next to it.
4. Update the docs that describe what you changed. If you touch the data
   contract, update `apps/app/public/data/README.md` and
   `docs/architecture/data-model.md` together.
5. Run the gate, then open a PR describing the problem, the approach and the
   verification you actually performed.

## Conventions

- New code is TypeScript. Convert an existing JS/JSX file when you are already
  changing it (ADR 0004); avoid mechanical mass conversions.
- Components: `PascalCase.jsx`, default export. Hooks: `useSomething.ts`.
- Import domain logic from `@unimaps/shared`; do not duplicate geo, category or
  search logic in the app.
- Do not add a state library, CSS framework, map provider or backend without an
  ADR.
- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).

## Adding a campus data file

Use the contract in `apps/app/public/data/README.md`. The client validates at
load: a dataset with an unknown category, an out-of-range coordinate, a
duplicate id or a geometry pointing at a missing place shows an error panel
instead of a broken map. CI does not validate a dataset for you yet (roadmap
item UNI-018).

## Releasing

Releases are automated with [release-please](https://github.com/googleapis/release-please).
Every push to `main` runs `.github/workflows/release.yml`, which opens or updates
a `chore(main): release X.Y.Z` pull request containing the new `CHANGELOG.md`
entry and the version bump.

Merge that PR to publish the `vX.Y.Z` tag and the GitHub Release. Do not tag by
hand: no workflow pushes directly to the protected `main` branch.

The bump follows the Conventional Commits since the previous tag:

- `fix:` → patch
- `feat:` → minor
- `<type>!:` or a `BREAKING CHANGE:` footer → major

`docs:`, `chore:`, `ci:` and `test:` changes appear in the changelog but do not
trigger a version bump on their own.

## Reporting a vulnerability

Do **not** open a public issue. Follow [SECURITY.md](SECURITY.md).
