import type { FiltersOf, Resource, ResourceTypes } from './resource'
import type { PaginationQuery } from './resource-client'

/**
 * Serializes query parameters the way API Platform (PHP) reads them.
 *
 * - Keys are sent as given (`'order[title]'`, `'author.name'`), or built from nested objects
 *   (`{ order: { title: 'asc' } }` → `order[title]=asc`; `{ order: { author: { name: 'asc' } } }` →
 *   `order[author.name]=asc`). Use a dotted key for nested property filters: `{ 'author.name': 'x' }`.
 * - Arrays repeat the key, with `[]` appended when the key has no brackets (`genre[]=a&genre[]=b`).
 *   Under a `[between]` key, a two-item array becomes `a..b`.
 * - Dates become ISO strings, booleans `true`/`false`; `undefined` and `null` are skipped.
 */
export function serializeQuery(query: Record<string, unknown>): URLSearchParams {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) append(params, key, value)
  return params
}

function append(params: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null) return
  if (Array.isArray(value)) {
    if (key.endsWith('[between]')) params.append(key, value.map(scalar).join('..'))
    else {
      const arrayKey = key.endsWith(']') ? key : `${key}[]`
      for (const item of value)
        if (item !== undefined && item !== null) params.append(arrayKey, scalar(item))
    }
  } else if (typeof value === 'object' && !(value instanceof Date)) {
    // One bracket level (`order[title]`), then API Platform's dotted property paths (`order[author.name]`).
    const nested = key.endsWith(']')
    for (const [sub, v] of Object.entries(value)) {
      append(params, nested ? `${key.slice(0, -1)}.${sub}]` : `${key}[${sub}]`, v)
    }
  } else params.append(key, scalar(value))
}

function scalar(value: unknown): string {
  if (value instanceof Date) return value.toISOString()
  return String(value)
}

type Keys<F> = Extract<keyof F, string>
/** Field names `P` such that `F` has a `${prefix}[P]` key, or `string` for untyped filters. */
type Prefixed<F, Prefix extends string> = string extends keyof F
  ? string
  : { [K in Keys<F>]: K extends `${Prefix}[${infer P}]` ? P : never }[Keys<F>]
/** Field names `P` such that `F` has a `P[Op]` key, or `string` for untyped filters. */
type Suffixed<F, Op extends string> = string extends keyof F
  ? string
  : { [K in Keys<F>]: K extends `${infer P}[${Op}]` ? P : never }[Keys<F>]
type ValueOf<F, K extends string> = K extends keyof F ? F[K] : unknown

export type Comparison =
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'ne'
  | 'between'
  | 'after'
  | 'before'
  | 'strictly_after'
  | 'strictly_before'

/**
 * Builds a query object keyed by the exact parameter names of the resource's filters.
 *
 * ```ts
 * books.list(query(bookResource).where('title', 'dune').order('title', 'asc').compare('price', 'gt', 10).build())
 * ```
 */
export class QueryBuilder<F extends object> {
  readonly #params: Record<string, unknown> = {}

  /** Sets a parameter by its exact name. */
  where<K extends Keys<F>>(key: K, value: F[K]): this {
    this.#params[key] = value
    return this
  }

  /** `order[field]=direction`. */
  order<P extends Prefixed<F, 'order'>>(
    field: P,
    direction: ValueOf<F, `order[${P}]`> & string,
  ): this {
    this.#params[`order[${field}]`] = direction
    return this
  }

  /** `field[op]=value`, e.g. `price[gt]=10` or `publishedAt[after]=…`. */
  compare<Op extends Comparison, P extends Suffixed<F, Op>>(
    field: P,
    op: Op,
    value: ValueOf<F, `${P}[${Op}]`>,
  ): this {
    this.#params[`${field}[${op}]`] = value
    return this
  }

  /** `exists[field]=true|false`. */
  exists(field: Prefixed<F, 'exists'>, value = true): this {
    this.#params[`exists[${field}]`] = value
    return this
  }

  /** Sets any parameter, unchecked. */
  raw(key: string, value: unknown): this {
    this.#params[key] = value
    return this
  }

  build(): F {
    return { ...this.#params } as F
  }
}

/** Starts a typed query for a resource (or for an explicit filters type). */
export function query<F extends object = Record<string, unknown>>(): QueryBuilder<F>
export function query<R extends ResourceTypes>(
  resource: Resource<R>,
): QueryBuilder<FiltersOf<R> & PaginationQuery>
export function query(): QueryBuilder<Record<string, unknown>> {
  return new QueryBuilder()
}
