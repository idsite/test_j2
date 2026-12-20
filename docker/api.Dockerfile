# syntax=docker/dockerfile:1

# Образ API (NestJS + Prisma). Контекст сборки — корень репозитория:
#   docker build -f docker/api.Dockerfile .

FROM node:24-bookworm-slim AS base
ENV CI=true
# openssl нужен движку миграций Prisma.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/* \
 && npm install --global pnpm@12.26.0
WORKDIR /repo

# Манифесты всех пакетов воркспейса: по ним pnpm сверяет lockfile.
FROM base AS manifests
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/client/package.json apps/client/
COPY apps/admin/package.json apps/admin/
COPY packages/ui/package.json packages/ui/
COPY packages/api-client/package.json packages/api-client/

# Сборка: все зависимости, генерация клиента Prisma, компиляция.
FROM manifests AS build
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@cabinet/api..."
COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN pnpm --filter @cabinet/api build

# Зависимости для запуска — без инструментов разработки.
FROM manifests AS prod-deps
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter "@cabinet/api..."

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=prod-deps /repo/node_modules node_modules
COPY --from=prod-deps /repo/apps/api/node_modules apps/api/node_modules
COPY --from=build /repo/apps/api/dist apps/api/dist
COPY apps/api/package.json apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma
COPY apps/api/assets apps/api/assets
# Тестовые данные: из них при первом запуске наполняется БД.
COPY materials materials
COPY docker/api-entrypoint.sh /usr/local/bin/api-entrypoint.sh

WORKDIR /repo/apps/api
USER node
EXPOSE 3000
ENTRYPOINT ["sh", "/usr/local/bin/api-entrypoint.sh"]
