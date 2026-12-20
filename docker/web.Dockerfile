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

RUN pnpm --filter "@cabinet/${APP}" build

FROM nginx:stable-alpine AS runtime
ARG APP
# Адреса соседнего приложения задаются при запуске: entrypoint nginx подставляет
# переменные *_URL в шаблон, поэтому для их смены пересборка не нужна.
ENV ADMIN_URL="" CLIENT_URL="" NGINX_ENVSUBST_FILTER="^(ADMIN|CLIENT)_URL$"
COPY docker/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/${APP}/dist /usr/share/nginx/html
EXPOSE 80
