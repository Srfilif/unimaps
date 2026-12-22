# Scripts reference

All commands run from the repository root.

## Root scripts

| Script               | What it does                                                                          |
| -------------------- | ------------------------------------------------------------------------------------- |
| `pnpm dev`           | Runs every workspace `dev` script in parallel: web (5173) + API (5174)                |
| `pnpm dev:web`       | Runs `@unimaps/app` dev server only (Vite, port 5173)                                 |
| `pnpm dev:api`       | Runs `@unimaps/api` dev server only (tsx watch, port 5174)                            |
| `pnpm build`         | Runs `build` in every workspace package that defines it                               |
| `pnpm preview`       | Serves the production build locally (port 4173)                                       |
| `pnpm lint`          | ESLint in every package                                                               |
| `pnpm typecheck`     | `tsc --noEmit` in every package                                                       |
| `pnpm test`          | Vitest `run` in every package                                                         |
| `pnpm format`        | Prettier `--write` over the repository                                                |
| `pnpm format:check`  | Prettier `--check` (used by CI)                                                       |
| `pnpm clean`         | Removes dependencies, build output and coverage                                       |
| `pnpm check:bundle`  | Fails if initial JS exceeds the gzip budget (200 KB, excludes the lazy heatmap chunk) |
| `pnpm verify`        | `lint && typecheck && test && build && check:bundle`                                  |
| `pnpm docker:build`  | Builds the production image locally                                                   |
| `pnpm docker:dev`    | `docker compose` base + dev override, foreground                                      |
| `pnpm docker:prod`   | `docker compose` base + prod override, detached                                       |
| `pnpm docker:down`   | Stops the production stack                                                            |
| `pnpm docker:config` | Validates the production compose configuration                                        |
| `pnpm docker:logs`   | Follows logs of the production stack                                                  |

## Package scripts

### `apps/app`

| Script       | Command                                                                                 |
| ------------ | --------------------------------------------------------------------------------------- |
| `dev`        | `vite`                                                                                  |
| `build`      | `tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.node.json --noEmit && vite build` |
| `preview`    | `vite preview`                                                                          |
| `lint`       | `eslint .`                                                                              |
| `typecheck`  | `tsc` for app and node configs                                                          |
| `test`       | `vitest run`                                                                            |
| `test:watch` | `vitest`                                                                                |

### `apps/api`

| Script       | Command                         |
| ------------ | ------------------------------- |
| `dev`        | `tsx watch src/server.ts`       |
| `build`      | `tsc -p tsconfig.build.json`    |
| `start`      | `node dist/server.js`           |
| `lint`       | `eslint .`                      |
| `typecheck`  | `tsc -p tsconfig.json --noEmit` |
| `test`       | `vitest run`                    |
| `test:watch` | `vitest`                        |

The API is read-only and serves the same dataset as the static build. Endpoints
and configuration are documented in [`apps/api/README.md`](../../apps/api/README.md).

### `packages/shared`

| Script       | Command        |
| ------------ | -------------- |
| `lint`       | `eslint .`     |
| `typecheck`  | `tsc --noEmit` |
| `test`       | `vitest run`   |
| `test:watch` | `vitest`       |

`@unimaps/shared` is consumed as source through the workspace
(`exports` → `./src/index.ts`) and deliberately has **no `build` script**: Vite
compiles it as part of the app. A build step would only be added when a
non-bundler consumer appears. Because the root `build` uses
`pnpm -r --if-present build`, only `@unimaps/app` builds today.

## Workspace filters

Run a script in one package:

```bash
pnpm --filter @unimaps/app test
pnpm --filter @unimaps/shared typecheck
```

Add a dependency to the app:

```bash
pnpm --filter @unimaps/app add <package>
```

## Environment variables

Root `.env` (never committed) is only read by Docker Compose. Vite exposes
variables prefixed with `VITE_`; the only one used today is
`VITE_USE_POLLING` (set by the dev compose override). See
[environment](../deployment/environment.md).

The API reads `API_PORT` (default `5174`), `API_HOST` (default `127.0.0.1`) and
`UNIMAPS_DATA_DIR` (default `apps/app/public/data`) from the process
environment. The Vite proxy target is controlled by `API_PROXY_TARGET`.
