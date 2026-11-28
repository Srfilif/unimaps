# Documentation audit

## State at the start of this audit

The migration had produced good architecture, development and deployment
documentation (11 files), but four sections referenced by the README were
**empty directories**:

| Directory                | Referenced from                                    | State before | State now               |
| ------------------------ | -------------------------------------------------- | ------------ | ----------------------- |
| `docs/decisions/`        | README, architecture overview, ADR 0004 mention    | Empty        | 8 ADRs + index          |
| `docs/migration/`        | README                                             | Empty        | Full migration report   |
| `docs/infrastructure/`   | README                                             | Empty        | Infrastructure overview |
| `docs/audit/2026-11-28/` | README, CI comments, monitoring notes, data README | Empty        | 15 reports              |

Every one of those links was broken (verified by a link-existence pass over all
Markdown files). This audit's first act was to close them; the sections are
written against the code, not aspirational.

Three link targets were also missing outside those directories:

- `docs/deployment/reverse-proxy-tls.md` (linked from the deployment overview)
- `docs/deployment/operations.md` (linked from the deployment overview)
- `docs/decisions/0008-licensing-pending.md` (linked from the README)

All three now exist.

## Claims that did not match the code

| Document                      | Claim                                                  | Reality                                                     | Action                                                   |
| ----------------------------- | ------------------------------------------------------ | ----------------------------------------------------------- | -------------------------------------------------------- |
| `docs/development/scripts.md` | `@unimaps/shared` has a `build` script emitting `dist` | No `build` script; consumed as source                       | Corrected, with the reason (ADR 0005)                    |
| `docs/development/testing.md` | 9 geo + 7 categories + 7 search tests                  | 10 + 4 + 9 = 23 shared                                      | Corrected; total (30) was already right                  |
| `README.md` (Status)          | Migration verified including format checks             | `pnpm format:check` failed on 12 files                      | Formatting applied; check re-run and now passing         |
| `docs/development/testing.md` | Deep link “verified manually with headless Edge”       | Cannot be reproduced from this repository; no evidence file | Left as a historical claim, flagged here as unverifiable |

The README's claim that the Docker build and runtime checks passed was
independently reproduced in this audit (build, `/healthz`, uid 101, headers,
SPA fallback).

## Documentation quality — good

- **Architecture** (`overview.md`, `frontend.md`, `data-model.md`) matches the
  code closely: coordinate contract, layer rendering table, store persistence
  fields, known constraints.
- **Deployment** documents real behaviour: stage table, compose combinations,
  hardening flags, Coolify steps, CSP-coupled third-party origins, and the
  “HTML instead of JSON” failure mode.
- **Data contract** (`apps/app/public/data/README.md`) is precise about file
  layout, coordinate order, category keys and the absence of validation.
- **Comments in code** explain non-obvious decisions (deep-link one-shot flag,
  legacy storage key, polling for Docker HMR, sourcemaps disabled).

## Remaining documentation gaps

1. **No `CONTRIBUTING.md`**, no PR template, no issue template. The repo has a
   code-style guide, but not how to propose a change or run the gate before a
   PR.
2. **No `SECURITY.md`**: no disclosure contact, no supported-version statement.
   Relevant now that the repo is a single deployable product.
3. **No `CHANGELOG.md`** or release process; `UNIMAPS_VERSION` exists but nothing
   defines how a version is cut.
4. **No fixture dataset documented** for local development; the only guidance is
   “provide your own data”, which leaves a new developer with an empty map.
5. **No ADRs for** the deferred decisions already implicit in the code: query
   parameter routing, no error boundary, `localStorage` persistence policy.
   They are recorded as findings, which is acceptable for now.
6. **No runbook index** at the repository root; operations live under
   `docs/deployment/operations.md` and are easy to miss.
7. **Audit evidence is prose**: commands and outputs are summarised, not attached.
   This is fine for a repository document but limits independent reproduction.

## Consistency

- Terminology is consistent: “campus”, “place”, “layer”, “category”, “sedes” in
  UI copy vs. “campus” in docs (intentional: the UI is Spanish).
- The docs use `UNI-###` identifiers, which now resolve to
  [findings.md](findings.md). Before this pass they pointed at nothing.
- Diagrams are ASCII rather than Mermaid; readable in any renderer, at the cost
  of being hand-maintained. Acceptable.

## Recommendation

Add `CONTRIBUTING.md`, `SECURITY.md` and a release/versioning note before the
repository is opened to other contributors. Everything else is either accurate
or explicitly listed as a known gap.

## Related findings

UNI-021 (privacy documentation), UNI-024 (port binding must be documented in
deployment guidance once changed).
