# Demo API for integration tests

A minimal Symfony + API Platform 5.0 app. The integration tests in
`tests/integration/` run against it, and its OpenAPI and Hydra exports in
`tests/fixtures/api/` are the golden fixtures for the library.

- PHP 8.5, API Platform 5.0 (pinned by `composer.lock`), Doctrine ORM on SQLite.
- The database is recreated with a fixed data set (`app:seed`) every time the
  container starts.
- Garage (single node) stores presigned uploads.

## Run it

Only Docker is needed:

```sh
docker compose -f tests/api/compose.yaml up -d --wait --build
pnpm test:integration
docker compose -f tests/api/compose.yaml down -v
```

- The API listens on http://localhost:8080 (`HYDRALIS_API_URL` overrides it in
  the tests). Swagger UI is at http://localhost:8080/docs.
- Garage's S3 API listens on http://localhost:3900, region `us-east-1`. The test-only key and bucket are in `compose.yaml`; the node config is `garage.toml`.
  Presigned URLs are signed for that host, so the test runner must reach it
  there.

To restore the seed data, restart the app: `docker compose -f tests/api/compose.yaml restart php`.

## Refresh the golden fixtures

With the stack running:

```sh
pnpm api:export
```

This writes `tests/fixtures/api/openapi.json` (OpenAPI 3.2, from
`bin/console api:openapi:export`) and `tests/fixtures/api/docs.jsonld` (Hydra).
CI fails when the committed files differ from a fresh export.

## Resources

| Resource      | Covers                                                                                                                                                                                                                                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Book`        | Collection (`book:list`, author as IRI), item (`book:read`, author embedded) and write (`book:write`) groups; nullable `isbn`, date, enum, number; PUT enabled; `QueryParameter` filters: partial, exact (`genre[]`), sort, comparison, date, exists, nested (`author.name`); client pagination controls |
| `Author`      | `books` as IRIs                                                                                                                                                                                                                                                                                          |
| `Review`      | Cursor pagination on `id`, with `id[lt]`/`id[gt]` and `order[id]`                                                                                                                                                                                                                                        |
| `MediaObject` | VichUploader upload: `POST /media_objects` as `multipart/form-data` with a `file` field                                                                                                                                                                                                                  |
| `Document`    | Created from the `key` returned by `POST /uploads/presign` (`{filename, contentType}` → `{url, method, headers, key}`) after a `PUT` to Garage                                                                                                                                                           |

## Notes

- API Platform has no multipart decoder, so `src/Serializer/` adds one, as its
  file upload documentation suggests.
- VichUploader needs `twig: false` because Twig is not installed.
- `POST /uploads/presign` is a plain Symfony controller, so it is not in the
  OpenAPI export.
- Object storage is Garage, as MinIO is deprecated. `--single-node
  --default-bucket` creates the layout, the key and the bucket at startup, so
  there is no init container.
