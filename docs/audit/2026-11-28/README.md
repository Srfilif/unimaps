# UniMaps — post-migration technical audit

- **Audit date:** 2026-11-28
- **Revision:** migrated monorepo at v1.0.0 (rebranding + pnpm restructure)
- **Method:** static review of the migrated tree, plus executions of
  `pnpm install/lint/typecheck/test/build/audit/outdated`, Docker Compose
  validation, a production image build and a runtime probe of the container.
- **Scope:** the migrated repository only. Findings are about inherited product
  behaviour and about issues introduced or left open by the restructure.

## Reports

| Report                                            | Contents                                        |
| ------------------------------------------------- | ----------------------------------------------- |
| [Executive summary](executive-summary.md)         | The one-page version                            |
| [Architecture audit](architecture-audit.md)       | Boundaries, coupling, duplication, scalability  |
| [Frontend audit](frontend-audit.md)               | Components, state, type safety, error handling  |
| [Map system audit](map-system-audit.md)           | Rendering, layers, markers, routing, provider   |
| [Geospatial data audit](geospatial-data-audit.md) | Coordinate contract, centroids, validation      |
| [Security audit](security-audit.md)               | CSP, injection, secrets, location data, headers |
| [Infrastructure audit](infrastructure-audit.md)   | Docker, nginx, compose, health, logs            |
| [Dependency audit](dependency-audit.md)           | Advisories, drift, licenses, abandoned packages |
| [Performance audit](performance-audit.md)         | Bundle, layer rebuild cost, re-render cost      |
| [Testing audit](testing-audit.md)                 | Coverage, gaps, CI reliability                  |
| [Accessibility audit](accessibility-audit.md)     | Keyboard, semantics, ARIA, motion               |
| [Documentation audit](documentation-audit.md)     | Accuracy of docs vs. code                       |
| [Findings](findings.md)                           | Audit snapshot: evidence and recommendations    |
| [Remediation roadmap](remediation-roadmap.md)     | Phased delivery order                           |
| [Remediation log](remediation-log.md)             | What was fixed afterwards, with evidence        |

**No backend audit is included**: the repository has no server, API, database or
worker (ADR 0002). Reporting backend findings would require inventing a backend.

## Severity summary

| Severity      | Count | IDs                                                                                               |
| ------------- | ----- | ------------------------------------------------------------------------------------------------- |
| Critical      | 1     | UNI-001                                                                                           |
| High          | 4     | UNI-002, UNI-003, UNI-009, UNI-019                                                                |
| Medium        | 11    | UNI-004, UNI-005, UNI-006, UNI-007, UNI-010, UNI-012, UNI-014, UNI-015, UNI-018, UNI-023, UNI-024 |
| Low           | 6     | UNI-008, UNI-011, UNI-013, UNI-016, UNI-017, UNI-020                                              |
| Informational | 2     | UNI-021, UNI-022                                                                                  |

**Total: 24 findings.** None were fixed as part of the migration, except
documentation drift, which is recorded in the documentation audit as resolved
during this audit pass.

> **Update — same-day remediation pass.** Findings were then addressed in
> roadmap order: 11 are fixed, 7 partially mitigated and 5 remain open. Current
> status, changes and verification evidence are in the
> [remediation log](remediation-log.md). The reports below intentionally keep
> their original findings so the audit trail stays intact.

## What is healthy

- The monorepo is real: workspace scripts execute, the lockfile is frozen, and
  `pnpm verify` passes (lint, typecheck, 30 tests, production build).
- The container is correctly hardened: uid 101, `read_only`, `cap_drop: ALL`,
  `no-new-privileges`, resource and log limits, `/healthz` wired to Docker and
  CI. Compose files validate; the production image builds and serves.
- Security headers and a strict CSP are present and verified over HTTP.
- No secrets are tracked; the app requires none.
- Coordinates, categories, deep links and `/data` paths survived the move
  unchanged.

## Limitations of this audit

- **No real dataset exists**, so map rendering, search ranking, routing and
  clustering could not be observed against real coordinates. Findings about
  those paths are derived from code and container behaviour, not from a live
  populated map.
- No mobile device was available: geolocation, compass and touch behaviour were
  reviewed statically.
- Deployment was verified locally with Docker Compose, not on Coolify or a real
  domain with TLS.
- `pnpm audit` and `pnpm outdated` require the registry; results reflect the
  audit run on 2026-11-28 and may change.
