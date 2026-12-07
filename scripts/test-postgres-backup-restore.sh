#!/usr/bin/env bash
# Only a disposable GitHub Actions Postgres service; no DATABASE_URL from production.
set -euo pipefail
: "${RPM_TEST_PG_CONTAINER:?Requires isolated CI container ID}"
[[ "${GITHUB_ACTIONS:-}" == "true" ]] || { echo "CI only"; exit 1; }
PG="$RPM_TEST_PG_CONTAINER"
# Explicit isolated names, never restore over rpm_test or a production database.
docker exec "$PG" createdb -U rpm_test rpm_backup_fixture
docker exec "$PG" createdb -U rpm_test rpm_restore_fixture
docker exec -i "$PG" psql -v ON_ERROR_STOP=1 -U rpm_test -d rpm_backup_fixture <<'SQL'
CREATE TABLE orders_fixture (id bigint PRIMARY KEY, customer jsonb NOT NULL, total numeric(12,2), status text);
INSERT INTO orders_fixture VALUES(1,'{"name":"Synthetic","options":{"EGT":"7"}}',5950.00,'confirmed'),(2,'{"name":"Fixture"}',123.45,'new');
SQL
FILE=$(mktemp)
trap 'rm -f "$FILE"' EXIT
docker exec "$PG" pg_dump -U rpm_test -Fc --no-owner --no-acl rpm_backup_fixture > "$FILE"
test -s "$FILE"
docker exec -i "$PG" pg_restore -U rpm_test --exit-on-error --no-owner --no-acl -d rpm_restore_fixture < "$FILE"
RESTORED=$(docker exec "$PG" psql -U rpm_test -d rpm_restore_fixture -Atc "SELECT count(*) || ':' || sum(total) || ':' || max(customer->'options'->>'EGT') FROM orders_fixture")
test "$RESTORED" = "2:6073.45:7"
echo "PASS synthetic backup/restore: rows, money and JSON verified"
