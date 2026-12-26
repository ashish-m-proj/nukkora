#!/usr/bin/env bash
# Builds an empty database from the migrations and runs every SQL test.
set -euo pipefail
dropdb --if-exists nukkora_test
createdb nukkora_test
run() { psql -q -v ON_ERROR_STOP=1 -d nukkora_test -f "$1" >/dev/null || { echo "FAILED: $1"; exit 1; }; }
run supabase/ci/stub.sql
for file in supabase/migrations/*.sql supabase/tests/*.sql; do run "$file"; echo "ok $file"; done
