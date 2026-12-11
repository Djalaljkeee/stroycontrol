#!/usr/bin/env bash
# Обновление развёрнутого пилота: подтянуть коммиты, пересобрать образ,
# накатить миграции, перезапустить приложение.
#
# Импорт исходных данных (import:all) здесь НЕ вызывается: с 27.10.2026 данные
# ЛПК ведутся в системе, а импорт пересоздаёт записи source = ks6a / prihody
# вместе с ручными разнесениями. Скрипт сам отказывается работать на непустой
# базе; новый КС-6а грузится через интерфейс («Выполнение»).
set -euo pipefail

cd "$(dirname "$0")/.."

git pull --ff-only
# С APP_IMAGE в .env образ берётся готовым из CI, иначе собирается здесь.
if grep -qE '^APP_IMAGE=.+' .env 2>/dev/null; then
  docker compose pull app
else
  docker compose build app
fi
docker compose run --rm app npm run db:migrate
docker compose up -d app
docker compose ps
