# syntax=docker/dockerfile:1

# Образ фронтенда: кабинет покупателя или админка — выбирается аргументом APP.
# Контекст сборки — корень репозитория:
#   docker build -f docker/web.Dockerfile --build-arg APP=client .

FROM node:24-bookworm-slim AS build
ARG APP
ENV CI=true
RUN npm install --global pnpm@12.26.0
WORKDIR /repo

# Манифесты всех пакетов воркспейса: по ним pnpm сверяет lockfile.
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/client/package.json apps/client/
COPY apps/admin/package.json apps/admin/
COPY packages/ui/package.json packages/ui/
COPY packages/api-client/package.json packages/api-client/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@cabinet/${APP}..."

COPY tsconfig.base.json ./
COPY packages packages
COPY apps/${APP} apps/${APP}

# Адреса соседнего приложения вшиваются в сборку (Vite подставляет VITE_* при компиляции).
ARG VITE_ADMIN_URL
ARG VITE_CLIENT_URL
ENV VITE_ADMIN_URL=${VITE_ADMIN_URL} VITE_CLIENT_URL=${VITE_CLIENT_URL}
RUN pnpm --filter "@cabinet/${APP}" build

FROM nginx:stable-alpine AS runtime
ARG APP
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/${APP}/dist /usr/share/nginx/html
EXPOSE 80
