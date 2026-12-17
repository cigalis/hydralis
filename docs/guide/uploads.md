---
description: 'Upload files to API Platform with Hydralis: multipart forms for VichUploader, presigned uploads to S3, Garage or R2, and progress.'
---

# Uploads

## Multipart (VichUploader)

`toFormData()` builds a `multipart/form-data` body. Pass it to `create()`:

```ts
import { toFormData } from '@cigalis/hydralis'

const media = client.resource(mediaObjectResource)
await media.create(toFormData({ file, description: 'Cover' }), {
  onUploadProgress: ({ loaded, total }) => console.log(loaded, total),
})
```

Blobs and Files are sent as files, arrays as `key[]`, nested objects as
`key[sub]`, dates as ISO strings. `null` and `undefined` are skipped. The
`write` [schema](./validation) is not applied to `FormData`.

API Platform 5 has no multipart decoder: the API needs one (see the demo API in
`tests/api/src/Serializer/`).

## Presigned uploads (S3, Garage, R2)

The browser sends the file straight to object storage, with a URL the backend
signed:

```ts
import { presignedUpload } from '@cigalis/hydralis'

const { key } = await presignedUpload(client, file, { presign: '/uploads/presign' })
await documents.create({ key, filename: file.name })
```

1. Hydralis `POST`s `{ filename, contentType }` to `presign`, with your headers
   and interceptors. The backend answers `{ url, method?, headers?, key? }`.
2. It sends the file to `url` (`PUT` by default) with the signed `headers`
   only: no default headers and no interceptors, so credentials never reach the
   storage host.

`presign` can also be a function returning `{ url, method?, headers?, key? }`,
for any other backend contract.

Pass `timeout` to give the upload more time than the client's default timeout.

## Progress

`create()` and `presignedUpload()` take an `onUploadProgress` callback. It
receives `{ loaded, total }` in bytes; `total` is missing when the size is
unknown.

Only some [transports](./transports) report progress: axios, and ky where the
runtime supports request streams. With `fetch` and ofetch the callback is never
called, and the upload still succeeds.
