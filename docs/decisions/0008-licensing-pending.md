# ADR 0008 — Ship as `UNLICENSED` until ownership is confirmed

- Status: Pending (needs a human decision)
- Date: 2026-11-28

## Context

The two source repositories did not carry a consistent license:

- `mapauv-react` declared `"license": "UNLICENSED"` and no `LICENSE` file.
- `mapauv-back` (the prototype) ships a `LICENSE` file declaring **CC0 1.0**.

The migrated packages therefore declare `"license": "UNLICENSED"`, and the
prototype's CC0 file is preserved at `legacy/prototype/LICENSE`.

Choosing a license is an ownership decision (institution, authors, contributors)
that a migration cannot make on its own. Guessing — especially MIT or Apache-2.0
— would grant rights nobody granted to the project.

## Decision

- Root and workspace packages stay `UNLICENSED` (all rights reserved by default).
- The prototype keeps its original CC0 license, scoped to `legacy/prototype`.
- No new license text is added until the copyright holder is identified.

## Consequences

- The repository can be deployed internally, but **not** redistributed or
  published (npm, Docker Hub public tags, open-source release) safely.
- Third-party contributions cannot be accepted without a contributor agreement
  or an explicit license.
- `packages/shared` cannot be published to a registry while unlicensed.
- The audit flags this as an informational finding; resolving it requires a
  decision from the project owner, not an engineering task.

## What resolves it

1. Identify the copyright holder (university, lab, individual authors).
2. Choose a license compatible with the Leaflet (BSD-2-Clause), CARTO tile terms
   and Google Fonts usage already in the product.
3. Add `LICENSE`, update every `package.json`, and supersede this ADR.

## References

- [README — License](../../README.md#license)
- [Documentation audit](../audit/2026-11-28/documentation-audit.md)
