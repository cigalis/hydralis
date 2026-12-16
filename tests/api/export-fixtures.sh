#!/bin/sh
# Exports the demo API's OpenAPI and Hydra documentation into tests/fixtures/api/.
# Requires the stack to be running: docker compose -f tests/api/compose.yaml up -d --wait --build
set -eu

root=$(cd "$(dirname "$0")/../.." && pwd)
out="$root/tests/fixtures/api"
exec_php() { docker compose -f "$root/tests/api/compose.yaml" exec -T php "$@"; }

mkdir -p "$out"
exec_php php bin/console api:openapi:export 2>/dev/null > "$out/openapi.json"
exec_php php -r 'echo json_encode(json_decode(file_get_contents("http://127.0.0.1:8080/docs.jsonld")), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), "\n";' > "$out/docs.jsonld"
echo "Exported $out/openapi.json and $out/docs.jsonld"
