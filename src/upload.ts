import type { Client, Format, RequestOptions } from './client'
import type { UploadProgress } from './transport'

/**
 * Builds a `multipart/form-data` body, as VichUploader and API Platform multipart operations expect.
 * Blobs and Files are appended as files; arrays as `key[]`, or `key[0][sub]` when they hold objects;
 * nested objects as `key[sub]`; dates as ISO strings; `null` and `undefined` are skipped.
 */
export function toFormData(fields: Record<string, unknown>): FormData {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) append(form, key, value)
  return form
}

function append(form: FormData, key: string, value: unknown): void {
  if (value === null || value === undefined) return
  if (value instanceof Blob) form.append(key, value)
  else if (value instanceof Date) form.append(key, value.toISOString())
  else if (Array.isArray(value)) {
    // PHP starts a new element at every `key[]`, so `key[][a]&key[][b]` would split one object in two.
    const indexed = value.some(isNested)
    value.forEach((v, i) => append(form, indexed ? `${key}[${i}]` : `${key}[]`, v))
  } else if (typeof value === 'object') {
    for (const [sub, v] of Object.entries(value)) append(form, `${key}[${sub}]`, v)
    // oxlint-disable-next-line typescript/no-base-to-string -- objects are handled above
  } else form.append(key, String(value))
}

function isNested(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    !(value instanceof Blob) &&
    !(value instanceof Date)
  )
}

/** What the backend answers when asked to sign an upload. */
export interface PresignedUpload {
  url: string
  /** Defaults to `PUT`. */
  method?: 'PUT' | 'POST' | undefined
  /** Headers the signature requires, such as `content-type`. */
  headers?: Record<string, string> | undefined
  /** Object key to store on the resource afterwards. */
  key?: string | undefined
}

export interface PresignedUploadOptions {
  /**
   * The backend endpoint that signs uploads (it receives `{ filename, contentType }` as JSON), or a
   * function returning the signed upload.
   */
  presign: string | ((file: Blob, filename: string) => Promise<PresignedUpload>)
  /** File name sent to the backend. Defaults to `file.name`, or `'blob'`. */
  filename?: string | undefined
  onUploadProgress?: ((progress: UploadProgress) => void) | undefined
  signal?: AbortSignal | undefined
  /** Timeout in ms of the upload itself, replacing the client's default (large files need longer). */
  timeout?: number | undefined
}

/**
 * Uploads a file straight to object storage (S3, Garage, R2...) with a URL the backend signed:
 * 1. asks the backend to sign (`presign`), with your interceptors (auth);
 * 2. sends the file to the signed URL without default headers or interceptors, so no credentials
 *    leak to the storage host.
 *
 * Returns the signed upload, whose `key` you then store on a resource.
 */
export async function presignedUpload<F extends Format>(
  client: Client<F>,
  file: Blob,
  options: PresignedUploadOptions,
): Promise<PresignedUpload> {
  const filename = options.filename ?? (file instanceof File ? file.name : 'blob')
  const signal = options.signal ? { signal: options.signal } : {}
  const signed =
    typeof options.presign === 'function'
      ? await options.presign(file, filename)
      : await client.request<PresignedUpload>({
          method: 'POST',
          url: options.presign,
          body: { filename, contentType: file.type || 'application/octet-stream' },
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          ...signal,
        })
  const request: RequestOptions = {
    method: signed.method ?? 'PUT',
    url: signed.url,
    body: file,
    headers: signed.headers,
    skipInterceptors: true,
    ...signal,
    ...(options.timeout === undefined ? {} : { timeout: options.timeout }),
    ...(options.onUploadProgress ? { onUploadProgress: options.onUploadProgress } : {}),
  }
  await client.send(request)
  return signed
}
