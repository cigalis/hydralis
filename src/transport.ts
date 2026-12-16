export type HttpMethod = 'GET' | 'HEAD' | 'OPTIONS' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface UploadProgress {
  loaded: number
  total?: number
}

/** Request bodies a transport must accept. JSON is already serialized to a string. */
export type RequestBody =
  | string
  | FormData
  | Blob
  | URLSearchParams
  | ArrayBuffer
  | ArrayBufferView<ArrayBuffer>

/** What the client hands to a transport. The body is already serialized. */
export interface TransportRequest {
  method: HttpMethod
  /** Absolute URL. */
  url: string
  headers: Headers
  body?: RequestBody
  signal?: AbortSignal
  /** Only called by transports that can report upload progress. */
  onUploadProgress?: (progress: UploadProgress) => void
}

/** What a transport returns. The client parses `body` and maps error statuses. */
export interface TransportResponse {
  status: number
  statusText?: string
  headers: Headers
  /** Raw response body; `''` when empty. */
  body: string
}

/**
 * Sends one HTTP request. A transport must resolve for every HTTP status, and reject only when no
 * response was received (the client turns that into a `NetworkError`) or when `signal` aborts.
 */
export type Transport = (request: TransportRequest) => Promise<TransportResponse>
