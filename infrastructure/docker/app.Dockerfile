# syntax=docker/dockerfile:1.7
#
# UniMaps — multi-stage image for the student web application.
#
#   target=deps   : installs the pnpm workspace (cached layer)
#   target=build  : type-checks and builds apps/app
#   target=dev    : Vite dev server for docker-compose.dev.yml
#   target=runner : unprivileged nginx serving the static bundle
#
# Base images are pinned to manifest-list digests so a republished tag cannot
# silently change the build. Update both version and digest deliberately.
ARG NODE_VERSION=22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a
ARG PNPM_VERSION=10.18.0

# ---------------------------------------------------------------------------
# Base: Node + pnpm
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS base
ARG PNPM_VERSION
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true \
    NPM_CONFIG_UPDATE_NOTIFIER=false
RUN npm install --global pnpm@${PNPM_VERSION} \
    && npm cache clean --force
WORKDIR /workspace

# ---------------------------------------------------------------------------
# Dependencies: only manifests, so source changes do not bust the cache
# ---------------------------------------------------------------------------
FROM base AS deps
COPY .npmrc package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/app/package.json apps/app/package.json
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/eslint-config/package.json packages/eslint-config/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile

# ---------------------------------------------------------------------------
# Build: type-check + production bundle
# ---------------------------------------------------------------------------
FROM deps AS build
COPY . .
RUN pnpm --filter @unimaps/app build

# ---------------------------------------------------------------------------
# Development: Vite dev server with source bind-mounts from compose
# ---------------------------------------------------------------------------
FROM deps AS dev
COPY . .
EXPOSE 5173
CMD ["pnpm", "--filter", "@unimaps/app", "dev", "--host", "0.0.0.0", "--port", "5173"]

# ---------------------------------------------------------------------------
# Runner: unprivileged nginx
# ---------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.27-alpine@sha256:65e3e85dbaed8ba248841d9d58a899b6197106c23cb0ff1a132b7bfe0547e4c0 AS runner

LABEL org.opencontainers.image.title="UniMaps" \
      org.opencontainers.image.description="UniMaps — interactive university campus map" \
      org.opencontainers.image.licenses="UNLICENSED"

COPY infrastructure/nginx/app.conf /etc/nginx/conf.d/default.conf
COPY infrastructure/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /workspace/apps/app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

# nginx-unprivileged already runs as uid 101 (nginx).
