import type { Violation } from '../errors'
import type { MockResponse } from './mock-transport'

export interface ItemInit {
  type?: string | undefined
  /** `@context`. Omitted by default. */
  context?: string | undefined
}

/** A JSON-LD item: `{ '@id', '@type', ...data }`. */
export function hydraItem<T extends object>(id: string, data: T, init: ItemInit = {}) {
  return {
    ...(init.context === undefined ? {} : { '@context': init.context }),
    '@id': id,
    '@type': init.type ?? 'Thing',
    ...data,
  }
}

export interface CollectionInit {
  /** Collection IRI, also the base of the `view` IRIs. Defaults to `/items`. */
  id?: string | undefined
  /** Omit for partial or cursor pagination. */
  totalItems?: number | undefined
  /** Current page number, for `view` (page pagination). */
  page?: number | undefined
  /** Number of pages: adds `first`, `last`, `previous` and `next` links (page pagination). */
  pages?: number | undefined
  /** Explicit `view` links, for partial and cursor pagination. */
  next?: string | undefined
  previous?: string | undefined
  /** Use `hydra:`-prefixed keys (`hydra_prefix: true`, API Platform 3 and 4). */
  prefixed?: boolean | undefined
}

/** A Hydra collection payload, as API Platform sends it. */
export function hydraCollection(member: readonly unknown[], init: CollectionInit = {}) {
  const id = init.id ?? '/items'
  const view: Record<string, unknown> = {}
  if (init.page !== undefined) view['@id'] = `${id}?page=${init.page}`
  if (init.pages !== undefined && init.page !== undefined) {
    view.first = `${id}?page=1`
    view.last = `${id}?page=${init.pages}`
    if (init.page > 1) view.previous = `${id}?page=${init.page - 1}`
    if (init.page < init.pages) view.next = `${id}?page=${init.page + 1}`
  }
  if (init.next !== undefined) view.next = init.next
  if (init.previous !== undefined) view.previous = init.previous
  if (Object.keys(view).length > 0) {
    view['@id'] ??= id
    view['@type'] = 'PartialCollectionView'
  }
  const body: Record<string, unknown> = { '@id': id, '@type': 'Collection', member }
  if (init.totalItems !== undefined) body.totalItems = init.totalItems
  if (Object.keys(view).length > 0) body.view = view
  return init.prefixed ? prefix(body) : body
}

function prefix(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(body)) {
    const v = key === 'view' ? prefix(value as Record<string, unknown>) : value
    out[key.startsWith('@') ? key : `hydra:${key}`] = v
  }
  return out
}

/** An RFC 7807 error response (`application/problem+json`), as API Platform 5 sends it. */
export function problem(status: number, detail?: string, extra: object = {}): MockResponse {
  return {
    status,
    headers: { 'content-type': 'application/problem+json' },
    body: {
      '@type': 'Error',
      type: `/errors/${status}`,
      title: 'An error occurred',
      status,
      ...(detail === undefined ? {} : { detail }),
      ...extra,
    },
  }
}

/** A 422 validation error with `violations`. */
export function violations(list: readonly Partial<Violation>[]): MockResponse {
  const full = list.map((v) => ({ propertyPath: '', message: 'This value is not valid.', ...v }))
  return problem(422, full.map((v) => `${v.propertyPath}: ${v.message}`).join('\n'), {
    '@type': 'ConstraintViolation',
    violations: full,
  })
}
