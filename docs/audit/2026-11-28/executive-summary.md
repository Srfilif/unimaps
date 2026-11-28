# Executive summary

## Verdict

The **migration itself is sound**: the repository is a working pnpm monorepo,
the quality gate passes, the container is hardened and functional, and no
existing behaviour or geographic data was altered. The **product**, however,
still has the defects it inherited, and one of them is existential: a deploy of
this repository shows an empty map because no campus dataset exists anywhere in
the codebase or its history.

## Top risks

1. **UNI-001 (Critical) — no campus data.** `apps/app/public/data/` contains only
   its README; `legacy/prototype/campus1.geojson` is 0 bytes. The app fetches
   `campuses.json`, gets `index.html` back from the SPA fallback (`200
text/html`, confirmed in the running container), fails to parse it and stays
   empty. Monitoring on `/healthz` reports healthy.
2. **UNI-019 (High) — `featureCenter` returns `[0, 0]` for MultiPolygon.**
   MultiPolygon is a declared, rendered geometry type. Routing to one, or flying
   to it, targets the Gulf of Guinea. Polygon centroids are also vertex means,
   which can fall outside concave shapes.
3. **UNI-003 (High) — failures are silent.** Every data error collapses into a
   3-second toast; there is no `response.ok`/content-type check, no retry and no
   error state. Combined with UNI-001, a broken deployment is indistinguishable
   from an empty campus.
4. **UNI-002 (High) — public CARTO tiles without a key.** Production traffic can
   be rate-limited or watermarked. It is a licensing/operations risk, not a code
   bug.
5. **UNI-009 (High) — accessibility.** Icon-only controls depend on `title`,
   layer toggles are clickable `<div>`s, overlays have no dialog semantics or
   focus management, and toasts are not announced. An institutional product
   should not ship like this.
6. **UNI-005 / UNI-018 (Medium) — data is neither validated nor escaped** before
   being interpolated into `innerHTML` icon templates and used as layer keys.
7. **UNI-024 (Medium) — the compose port binds all interfaces**, so a same-host
   proxy can be bypassed over plain HTTP unless a host firewall blocks it.

## What the migration changed (and did not)

- Moved to `apps/app`, extracted `@unimaps/shared`, added `infrastructure/`,
  Compose files, CI, and complete documentation.
- Fixed the storage-key rebrand path (`campusmap-storage` → `unimaps-storage`)
  without losing user preferences.
- Did **not** convert JSX to TypeScript, rewrite the map, change the tile
  provider, or invent a backend — deliberate, documented decisions (ADR 0002,
  0003, 0004, 0005).

## Verification actually performed

`pnpm install --frozen-lockfile`, `lint`, `typecheck`, **30 tests**, `build`
(474 KB JS / 144.66 KB gzip), `format:check` (initially failing on 12 files, then
fixed), `pnpm audit` (no advisories), Compose validation for all three file
combinations, a production image build, and a container probe:
`/healthz` 200, uid 101, CSP present, SPA fallback 200,
`/data/campuses.json` → `200 text/html` (the critical finding, reproduced).

Not verified: a populated map, mobile/geolocation behaviour, a real Coolify/TLS
deployment.

## Recommended next steps

1. **Phase 0:** obtain and validate a dataset (UNI-001, UNI-018), stop the app
   from silently accepting HTML as data, fix MultiPolygon centroids and escape
   dataset-driven HTML.
2. **Phase 1:** resolve tile licensing, add an error boundary, and start the
   accessibility and typing work.
3. **Phase 2+:** layer/render performance, real routing (or honest labelling),
   URL state, telemetry and test coverage.

Ordering, dependencies and complexity: [remediation roadmap](remediation-roadmap.md).
