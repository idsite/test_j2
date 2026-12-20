#!/bin/sh
# Запуск API в контейнере: схема БД → тестовые данные → сервер.
set -e

echo "[api] Применяю миграции"
node_modules/.bin/prisma migrate deploy

# Идемпотентно: если учебная заявка уже есть, сид её не трогает.
echo "[api] Наполняю БД из materials/"
node dist/seed/run.js

echo "[api] Запускаю сервер"
exec node dist/main.js
