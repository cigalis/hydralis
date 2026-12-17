import { HydralisError, NetworkError, TimeoutError, createHttpError } from './errors'
import { fetchTransport } from './fetch-transport'
import type { Resource, ResourceTypes } from './resource'
import { type ExposedResourceClient, ResourceClient } from './resource-client'
import type {
  HttpMethod,
  RequestBody,
  Transport,
  TransportRequest,
  TransportResponse,
  UploadProgress,
} from './transport'

export type Format = 'jsonld' | 'json'

export type RequestInterceptor = (
  request: TransportRequest,
) => TransportRequest | Promise<TransportRequest>
export type ResponseInterceptor = (
  response: TransportResponse,
  request: TransportRequest,
) => TransportResponse | Promise<TransportResponse>

export interface RetryOptions {
  /** Number of retries after the first attempt. Default: 0. */
  retries?: number | undefined
  /** First backoff delay in ms, doubled on each retry. Default: 300. */
  baseDelay?: number | undefined
  /** Maximum delay in ms, also caps `Retry-After`. Default: 10 000. */
  maxDelay?: number | undefined
}

/** Names of the pagination query parameters, if the API renamed them. */
export interface PaginationNames {
  page: string
  itemsPerPage: string
  pagination: string
  partial: string
}

export interface ClientOptions<F extends Format = Format> {
  /**
   * API origin: `https://api.example.com`. IRIs and resource paths resolve against it, so they must
   * include any route prefix (`/api/books`), as API Platform IRIs do.
   */
  baseUrl: string
  transport?: Transport | undefined
  /** `jsonld` (default) or plain `json`. */
  format?: F | undefined
  headers?: HeadersInit | undefined
  interceptors?: { request?: RequestInterceptor[]; response?: ResponseInterceptor[] } | undefined
  /** Default timeout in ms for every request. */
  timeout?: number | undefined
  /** Default retry policy for idempotent requests. Off by default. */
  retry?: RetryOptions | undefined
  pagination?: Partial<PaginationNames> | undefined
}

export type QueryParams = Record<string, unknown>

export interface RequestOptions {
  method?: HttpMethod | undefined
  /** An IRI, a path (`/books`) or an absolute URL. */
  url: string
  query?: string | URLSearchParams | undefined
  /**
   * Serialized as JSON, unless it is a string (already serialized JSON), a `FormData`, a `Blob`,
   * `URLSearchParams`, an `ArrayBuffer` or a typed array: those are sent as is.
   */
  body?: unknown
  headers?: HeadersInit | undefined
  signal?: AbortSignal | undefined
  timeout?: number | undefined
  retry?: RetryOptions | false | undefined
  /**
   * Skip the client's interceptors and default headers (e.g. for a presigned S3 upload). Required for
   * a URL on another origin than `baseUrl`.
   */
  skipInterceptors?: boolean | undefined
  onUploadProgress?: (progress: UploadProgress) => void | undefined
}

export interface ClientResponse<T> {
  status: number
  headers: Headers
  data: T
}

const MEDIA_TYPES: Record<Format, string> = {
  jsonld: 'application/ld+json',
  json: 'application/json',
}
const IDEMPOTENT = new Set<HttpMethod>(['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE'])
const RETRYABLE_STATUS = new Set([429, 503])

export class Client<F extends Format = 'jsonld'> {
  readonly baseUrl: string
  readonly format: F
  readonly pagination: PaginationNames
  readonly #options: ClientOptions<F>
  readonly #transport: Transport

  constructor(options: ClientOptions<F>) {
    this.#options = options
    this.baseUrl = options.baseUrl
    this.format = options.format ?? ('jsonld' as F)
    this.#transport = options.transport ?? fetchTransport()
    this.pagination = {
      page: 'page',
      itemsPerPage: 'itemsPerPage',
      pagination: 'pagination',
      partial: 'partial',
      ...options.pagination,
    }
  }

  /** Resolves an IRI or path against `baseUrl`. */
  resolve(iriOrUrl: string): URL {
    return new URL(iriOrUrl, this.baseUrl)
  }

  /** Canonical IRI of a URL: path, query and hash, without the API origin. Other origins are kept whole. */
  toIri(url: string | URL): string {
    const target = typeof url === 'string' ? this.resolve(url) : url
    return target.origin === new URL(this.baseUrl).origin
      ? `${target.pathname}${target.search}${target.hash}`
      : target.href
  }

  /** Typed CRUD operations for one resource: only those it exposes. */
  resource<R extends ResourceTypes>(resource: Resource<R>): ExposedResourceClient<R, F> {
    return new ResourceClient(this, resource)
  }

  /** Sends a request and returns the parsed body. */
  async request<T = unknown>(options: RequestOptions): Promise<T> {
    return (await this.send<T>(options)).data
  }

  /** Sends a request and returns status, headers and the parsed body. Throws on error statuses. */
  async send<T = unknown>(options: RequestOptions): Promise<ClientResponse<T>> {
    let request = this.#buildRequest(options)
    if (!options.skipInterceptors) {
      for (const interceptor of this.#options.interceptors?.request ?? [])
        request = await interceptor(request)
    }
    let response = await this.#sendWithRetry(request, options)
    if (!options.skipInterceptors) {
      for (const interceptor of this.#options.interceptors?.response ?? [])
        response = await interceptor(response, request)
    }
    const data = parseBody(response)
    if (response.status >= 400) {
      throw createHttpError({
        status: response.status,
        ...(response.statusText === undefined ? {} : { statusText: response.statusText }),
        method: request.method,
        url: request.url,
        headers: response.headers,
        body: data,
      })
    }
    return { status: response.status, headers: response.headers, data: data as T }
  }

  #buildRequest(options: RequestOptions): TransportRequest {
    const method = options.method ?? 'GET'
    const url = this.resolve(options.url)
    // Default headers and interceptors carry credentials: they must not leak to another host.
    if (!options.skipInterceptors && url.origin !== new URL(this.baseUrl).origin) {
      throw new HydralisError(
        `Refusing to send credentials to another origin: ${url.href} (pass skipInterceptors)`,
      )
    }
    if (options.query !== undefined) {
      const query = new URLSearchParams(options.query)
      for (const [key, value] of query) url.searchParams.append(key, value)
    }
    const headers = new Headers(options.skipInterceptors ? undefined : this.#options.headers)
    // The content type depends on the body: a client-wide default must not override it.
    headers.delete('content-type')
    if (!options.skipInterceptors && !headers.has('accept'))
      headers.set('accept', MEDIA_TYPES[this.format])
    const { body } = options
    if (body !== undefined && (method === 'GET' || method === 'HEAD')) {
      throw new TypeError(`A ${method} request cannot have a body`)
    }
    let payload: RequestBody | undefined
    if (body === undefined || typeof body === 'string' || isRawBody(body)) {
      payload = body
    } else {
      payload = JSON.stringify(body)
    }
    // Objects and strings are JSON: merge patch for PATCH, the format's media type otherwise.
    if (typeof payload === 'string') {
      headers.set(
        'content-type',
        method === 'PATCH' ? 'application/merge-patch+json' : MEDIA_TYPES[this.format],
      )
    }
    new Headers(options.headers).forEach((value, key) => headers.set(key, value))
    return {
      method,
      url: url.href,
      headers,
      ...(payload === undefined ? {} : { body: payload }),
      ...(options.signal ? { signal: options.signal } : {}),
      ...(options.onUploadProgress ? { onUploadProgress: options.onUploadProgress } : {}),
    }
  }

  async #sendWithRetry(
    request: TransportRequest,
    options: RequestOptions,
  ): Promise<TransportResponse> {
    const policy = options.retry === false ? undefined : (options.retry ?? this.#options.retry)
    const retries = IDEMPOTENT.has(request.method) ? (policy?.retries ?? 0) : 0
    const baseDelay = policy?.baseDelay ?? 300
    const maxDelay = policy?.maxDelay ?? 10_000
    for (let attempt = 0; ; attempt++) {
      const last = attempt >= retries
      try {
        const response = await this.#sendOnce(request, options.timeout ?? this.#options.timeout)
        if (last || !RETRYABLE_STATUS.has(response.status)) return response
        await sleep(
          retryAfter(response.headers) ?? baseDelay * 2 ** attempt,
          maxDelay,
          request.signal,
        )
      } catch (error) {
        if (last || !(error instanceof NetworkError)) throw error
        await sleep(baseDelay * 2 ** attempt, maxDelay, request.signal)
      }
    }
  }

  async #sendOnce(
    request: TransportRequest,
    timeout: number | undefined,
  ): Promise<TransportResponse> {
    const timeoutSignal = timeout === undefined ? undefined : AbortSignal.timeout(timeout)
    const signals = [request.signal, timeoutSignal].filter((s): s is AbortSignal => s !== undefined)
    const signal = signals.length > 1 ? AbortSignal.any(signals) : signals[0]
    try {
      return await this.#transport(signal ? { ...request, signal } : request)
    } catch (error) {
      if (timeoutSignal?.aborted && !request.signal?.aborted)
        throw new TimeoutError(timeout ?? 0, { cause: error })
      if (request.signal?.aborted) throw error
      throw new NetworkError(`${request.method} ${request.url} failed: no response`, {
        cause: error,
      })
    }
  }
}

export function createClient<F extends Format = 'jsonld'>(options: ClientOptions<F>): Client<F> {
  return new Client(options)
}

function isRawBody(body: unknown): body is Exclude<RequestBody, string> {
  return (
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  )
}

function parseBody(response: TransportResponse): unknown {
  if (response.body === '') return undefined
  const type = response.headers.get('content-type') ?? ''
  if (!/[/+]json\b/.test(type)) return response.body
  try {
    return JSON.parse(response.body)
  } catch {
    return response.body
  }
}

/** Delay from a `Retry-After` header (seconds or HTTP date), in ms. */
function retryAfter(headers: Headers): number | undefined {
  const value = headers.get('retry-after')
  if (value === null) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
  const date = Date.parse(value)
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now())
}

function sleep(ms: number, max: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    const timer = setTimeout(
      () => {
        signal?.removeEventListener('abort', onAbort)
        resolve()
      },
      Math.min(ms, max),
    )
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
