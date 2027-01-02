#!/usr/bin/env bash
# Synthetic data in disposable GitHub Actions Postgres only. No production URL.
set -euo pipefail
umask 077
: "${RPM_TEST_PG_CONTAINER:?Requires isolated CI container ID}"
[[ "${GITHUB_ACTIONS:-}" == "true" ]] || { echo "CI only"; exit 1; }
PG="$RPM_TEST_PG_CONTAINER"
[[ "$PG" =~ ^[a-f0-9]{64}$ ]] || { echo "Invalid CI container ID"; exit 1; }
[[ "$(docker inspect --format '{{.Config.Image}}' "$PG")" =~ ^postgres:(16|18)$ ]] || { echo "Unexpected container image"; exit 1; }
# The commands use the container's local Unix socket, never an external host.
run_pg(){ docker exec -i "$PG" env -u PGHOST -u PGHOSTADDR -u PGPORT "$@"; }
SOURCE=rpm_backup_fixture
TARGET=rpm_restore_fixture
FILE=$(mktemp)
created_source=0
created_target=0
cleanup(){
 rm -f "$FILE"
 if [[ "$created_target" == 1 ]]; then run_pg dropdb -U rpm_test "$TARGET" || true; fi
 if [[ "$created_source" == 1 ]]; then run_pg dropdb -U rpm_test "$SOURCE" || true; fi
}
trap cleanup EXIT
run_pg createdb -U rpm_test "$SOURCE"
created_source=1
run_pg createdb -U rpm_test "$TARGET"
created_target=1
run_pg psql -v ON_ERROR_STOP=1 -U rpm_test -d "$SOURCE" <<'SQL'
CREATE TABLE customers_fixture (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, email text UNIQUE NOT NULL);
CREATE TABLE orders_fixture (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, customer_id bigint NOT NULL REFERENCES customers_fixture(id), customer jsonb NOT NULL, total numeric(12,2) NOT NULL CHECK(total>0), status text NOT NULL);
CREATE INDEX orders_fixture_status_idx ON orders_fixture(status);
CREATE TABLE outbox_fixture (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id bigint NOT NULL REFERENCES orders_fixture(id), revision integer NOT NULL, payload jsonb NOT NULL, UNIQUE(order_id,revision));
INSERT INTO customers_fixture(email) VALUES('backup-fixture@example.invalid');
INSERT INTO orders_fixture(customer_id,customer,total,status) VALUES(1,'{"name":"Synthetic","options":{"EGT":"7"}}',5950.00,'confirmed'),(1,'{"name":"Fixture"}',123.45,'new');
INSERT INTO outbox_fixture(order_id,revision,payload) VALUES(1,0,'{"kind":"new"}');
SQL
run_pg pg_dump -U rpm_test -Fc --no-owner --no-acl "$SOURCE" > "$FILE"
test -s "$FILE"
run_pg pg_restore -l < "$FILE" >/dev/null
run_pg pg_restore -U rpm_test --exit-on-error --single-transaction --no-owner --no-acl -d "$TARGET" < "$FILE"
run_pg psql -v ON_ERROR_STOP=1 -U rpm_test -d "$TARGET" <<'SQL'
DO $$
BEGIN
 IF (SELECT count(*) FROM customers_fixture) <> 1 OR
    (SELECT count(*) FROM orders_fixture) <> 2 OR
    (SELECT sum(total) FROM orders_fixture) <> 6073.45 OR
    (SELECT customer->'options'->>'EGT' FROM orders_fixture WHERE id=1) IS DISTINCT FROM '7' OR
    (SELECT status FROM orders_fixture WHERE id=2) IS DISTINCT FROM 'new' OR
    (SELECT payload->>'kind' FROM outbox_fixture WHERE order_id=1 AND revision=0) IS DISTINCT FROM 'new' OR
    to_regclass('public.orders_fixture_status_idx') IS NULL
 THEN RAISE EXCEPTION 'Restored fixture mismatch'; END IF;
 BEGIN
  INSERT INTO orders_fixture(customer_id,customer,total,status) VALUES(999,'{}',1,'new');
  RAISE EXCEPTION 'Missing foreign key';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
 BEGIN
  INSERT INTO outbox_fixture(order_id,revision,payload) VALUES(1,0,'{}');
  RAISE EXCEPTION 'Missing uniqueness';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
 BEGIN
  INSERT INTO orders_fixture(customer_id,customer,total,status) VALUES(1,'{}',-1,'new');
  RAISE EXCEPTION 'Missing amount constraint';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;
-- Failed INSERTs above may consume identity values, so verify a separate
-- untouched identity generator still resumes after the restored record.
DO $$
DECLARE new_id bigint;
BEGIN
 INSERT INTO customers_fixture(email) VALUES('second-fixture@example.invalid') RETURNING id INTO new_id;
 IF new_id <> 2 THEN RAISE EXCEPTION 'Identity sequence did not restore'; END IF;
END $$;
SQL
echo "PASS synthetic backup/restore: rows, money, JSON, outbox, constraints, index and identity verified"
