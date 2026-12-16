/** RFC 7807 problem details, as API Platform sends them (prefixes removed). */
export interface ProblemDetails {
  '@id'?: string
  '@type'?: string
  type?: string
  title?: string
  detail?: string
  /** Hydra variant of `detail`. */
  description?: string
  status?: number
  instance?: string
  [key: string]: unknown
}

export interface Violation {
  propertyPath: string
  message: string
  code?: string | null
  hint?: string
  payload?: unknown
}

/** Base class of every error thrown by Hydralis. */
export class HydralisError extends Error {
  override name = 'HydralisError'
}

export interface HttpErrorInit {
  status: number
  statusText?: string
  method: string
  url: string
  headers: Headers
  /** Parsed JSON body, raw text, or `undefined` when the body is empty. */
  body: unknown
}

/** The API answered with a status code of 400 or more. */
export class HttpError extends HydralisError {
  override name = 'HttpError'
  readonly status: number
  readonly statusText: string
  readonly method: string
  readonly url: string
  readonly headers: Headers
  readonly body: unknown
  /** Problem details when the body is an RFC 7807 / Hydra error. */
  readonly problem: ProblemDetails | undefined

  constructor(init: HttpErrorInit) {
    const problem = toProblem(init.body)
    const reason =
      problem?.detail ?? problem?.description ?? problem?.title ?? init.statusText ?? ''
    super(`${init.method} ${init.url} failed with ${init.status}${reason ? `: ${reason}` : ''}`)
    this.status = init.status
    this.statusText = init.statusText ?? ''
    this.method = init.method
    this.url = init.url
    this.headers = init.headers
    this.body = init.body
    this.problem = problem
  }
}

/** A 422 response carrying constraint violations. */
export class ValidationError extends HttpError {
  override name = 'ValidationError'
  readonly violations: Violation[]

  constructor(init: HttpErrorInit, violations: Violation[]) {
    super(init)
    this.violations = violations
  }

  /** Violations grouped by `propertyPath` (`''` for violations on the whole object). */
  violationsByField(): Record<string, Violation[]> {
    const out: Record<string, Violation[]> = {}
    for (const v of this.violations) (out[v.propertyPath] ??= []).push(v)
    return out
  }
}

/** The request never got a response (DNS, connection, CORS...). */
export class NetworkError extends HydralisError {
  override name = 'NetworkError'
}

/** The request took longer than its `timeout`. Distinct from a user abort. */
export class TimeoutError extends HydralisError {
  override name = 'TimeoutError'
  readonly timeout: number
  constructor(timeout: number, options?: ErrorOptions) {
    super(`Request timed out after ${timeout} ms`, options)
    this.timeout = timeout
  }
}

/** A JSON-LD-only feature (IRIs, cursor pagination...) was used with the plain `json` format. */
export class UnsupportedInFormatError extends HydralisError {
  override name = 'UnsupportedInFormatError'
}

function unprefix(value: object): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, v] of Object.entries(value))
    out[key.startsWith('hydra:') ? key.slice(6) : key] = v
  return out
}

function toProblem(body: unknown): ProblemDetails | undefined {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return undefined
  const problem = unprefix(body)
  const isProblem = ['title', 'detail', 'description', 'type', 'violations'].some(
    (k) => k in problem,
  )
  return isProblem ? problem : undefined
}

function toViolations(problem: ProblemDetails | undefined): Violation[] | undefined {
  const raw = problem?.['violations']
  if (!Array.isArray(raw)) return undefined
  return raw.filter(
    (v): v is Violation =>
      v !== null &&
      typeof v === 'object' &&
      typeof v.propertyPath === 'string' &&
      typeof v.message === 'string',
  )
}

/** Builds the right error for a failed response: `ValidationError` for 422 with violations, `HttpError` otherwise. */
export function createHttpError(init: HttpErrorInit): HttpError {
  const violations = init.status === 422 ? toViolations(toProblem(init.body)) : undefined
  return violations ? new ValidationError(init, violations) : new HttpError(init)
}

// Guards check `name` instead of `instanceof`, so they work across realms and duplicated copies of the package.
function hasName(error: unknown, names: readonly string[]): boolean {
  return error instanceof Error && names.includes(error.name)
}

export const isHydralisError = (e: unknown): e is HydralisError =>
  hasName(e, [
    'HydralisError',
    'HttpError',
    'ValidationError',
    'NetworkError',
    'TimeoutError',
    'UnsupportedInFormatError',
    'SchemaError',
  ])
export const isHttpError = (e: unknown): e is HttpError =>
  hasName(e, ['HttpError', 'ValidationError'])
export const isValidationError = (e: unknown): e is ValidationError =>
  hasName(e, ['ValidationError'])
export const isNetworkError = (e: unknown): e is NetworkError => hasName(e, ['NetworkError'])
export const isTimeoutError = (e: unknown): e is TimeoutError => hasName(e, ['TimeoutError'])
