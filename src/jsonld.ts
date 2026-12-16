import { UnsupportedInFormatError } from './errors'

declare const iriTarget: unique symbol

/**
 * An IRI (`/books/1`) pointing to a resource of type `T`.
 * A plain string is assignable to it; `T` only carries the target type.
 */
// oxlint-disable-next-line typescript/no-explicit-any -- an untyped IRI must be assignable to any `Iri<T>`
export type Iri<T = any> = string & { readonly [iriTarget]?: T }

/** JSON-LD metadata API Platform adds to every item. */
export interface JsonLdMeta<T = unknown> {
  '@id': Iri<T>
  '@type': string | string[]
  '@context'?: string | Record<string, unknown>
}

/** A JSON-LD item: the resource fields plus its metadata, as sent by the API. */
export type Item<T> = T & JsonLdMeta<T>

/** A relation that is either an IRI or an embedded item, depending on serialization groups. */
export type Ref<T> = Iri<T> | Item<T>

export interface HydraView {
  '@id': string
  '@type'?: string
  first?: string
  last?: string
  previous?: string
  next?: string
}

export interface IriTemplateMapping {
  variable: string
  property: string | null
  required: boolean
}

export interface IriTemplate {
  template: string
  variableRepresentation?: string
  mapping: IriTemplateMapping[]
}

/**
 * A Hydra collection. Hydralis always exposes unprefixed keys (`member`, `view`...),
 * whatever the API's `hydra_prefix` setting.
 */
export interface Collection<T> {
  '@id'?: string
  '@type'?: string | string[]
  member: T[]
  /** Missing with partial pagination and in plain JSON format. */
  totalItems?: number
  /** Missing on a single unfiltered page and in plain JSON format. */
  view?: HydraView
  search?: IriTemplate
}

const HYDRA_KEYS = ['member', 'totalItems', 'view', 'search'] as const

function unprefix<T extends Record<string, unknown>>(value: T): T {
  const out: Record<string, unknown> = {}
  for (const [key, v] of Object.entries(value)) {
    out[key.startsWith('hydra:') ? key.slice(6) : key] = v
  }
  return out as T
}

/**
 * Normalizes a collection payload: accepts `hydra:`-prefixed or unprefixed keys,
 * and plain JSON arrays (`json` format), and returns unprefixed keys.
 */
export function toCollection<T>(payload: unknown): Collection<T> {
  if (Array.isArray(payload)) return { member: payload as T[] }
  if (payload === null || typeof payload !== 'object') {
    throw new TypeError('Expected a collection payload')
  }
  const source = payload as Record<string, unknown>
  const out: Record<string, unknown> = { ...source }
  for (const key of HYDRA_KEYS) {
    const prefixed = `hydra:${key}`
    if (prefixed in source) {
      out[key] ??= source[prefixed]
      delete out[prefixed]
    }
  }
  if (!Array.isArray(out['member'])) throw new TypeError('Expected a collection payload')
  if (out['view'] && typeof out['view'] === 'object')
    out['view'] = unprefix(out['view'] as Record<string, unknown>)
  if (out['search'] && typeof out['search'] === 'object') {
    const search = unprefix(out['search'] as Record<string, unknown>)
    if (Array.isArray(search['mapping'])) {
      search['mapping'] = search['mapping'].map((m) =>
        m && typeof m === 'object' ? unprefix(m as Record<string, unknown>) : m,
      )
    }
    out['search'] = search
  }
  return out as unknown as Collection<T>
}

export function isIri(value: unknown): value is Iri {
  return typeof value === 'string'
}

/** `true` when the relation is an embedded object rather than an IRI. */
export function isEmbedded<T>(ref: Ref<T>): ref is Item<T> {
  return typeof ref === 'object' && ref !== null
}

/**
 * Returns the IRI of a relation, whether it is an IRI or an embedded item.
 * Throws for an embedded object without `@id` (plain `json` format).
 */
export function iriOf<T>(ref: Ref<T>): Iri<T> {
  if (!isEmbedded(ref)) return ref
  if (typeof ref['@id'] !== 'string') {
    throw new UnsupportedInFormatError(
      'This embedded relation has no @id: IRIs need the JSON-LD format',
    )
  }
  return ref['@id']
}
