#!/usr/bin/env bash
# Снимок рабочей базы для эталонного теста tests/snapshot.
#
# Берёт дамп из контейнера Postgres прода, разворачивает его во временную базу
# рядом, вычищает персональное (пароли, логины, сессии, журнал действий) и
# выгружает обезличенный SQL в tests/fixtures/lpk-snapshot.sql.
#
#   bash scripts/snapshot-fixture.sh [контейнер-db]   # по умолчанию stroycontrol-db
#
# После снимка эталон пересчитывается: npx vitest run tests/snapshot -u (проверить diff).
set -euo pipefail

cd "$(dirname "$0")/.."

DB_CONTAINER="${1:-stroycontrol-db}"
DB_USER=stroycontrol
SRC_DB=stroycontrol
TMP_DB=sc_fixture_tmp
OUT=tests/fixtures/lpk-snapshot.sql

psql_c() { docker exec -i "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -q -U "$DB_USER" "$@"; }

docker exec "$DB_CONTAINER" dropdb -U "$DB_USER" --if-exists "$TMP_DB"
docker exec "$DB_CONTAINER" createdb -U "$DB_USER" "$TMP_DB"
trap 'docker exec "$DB_CONTAINER" dropdb -U "$DB_USER" --if-exists "$TMP_DB"' EXIT

docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$SRC_DB" -Fc \
  | docker exec -i "$DB_CONTAINER" pg_restore -U "$DB_USER" -d "$TMP_DB" --no-owner

psql_c -d "$TMP_DB" <<'SQL'
delete from sessions;
delete from audit_log;
update users set
  login = 'user' || id,
  name = 'Пользователь ' || id,
  password_hash = '!fixture';
SQL

mkdir -p "$(dirname "$OUT")"
{
  echo "-- Обезличенный снимок рабочей базы ЛПК от $(date -u +%Y-%m-%dT%H:%MZ)."
  echo "-- Сделан scripts/snapshot-fixture.sh; пароли, логины, сессии и журнал вычищены."
  docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$TMP_DB" \
    --no-owner --no-privileges --no-comments --inserts --rows-per-insert=200 \
    | grep -v -E '^\\(un)?restrict '   # мета-команды psql: тест грузит SQL драйвером
} > "$OUT"

echo "Снимок: $OUT ($(wc -c < "$OUT") байт)"
