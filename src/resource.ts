/** The types of one API resource. Only `item` is required. */
export interface ResourceTypes {
  /** Item type, as returned by `GET /books/{id}`. */
  item: object
  /** Collection member type, as returned by `GET /books`. Defaults to `item`. */
  list?: object
  /** Body of `POST` and `PUT`. */
  write?: object
  /** Body of `PATCH` (merge patch: every field optional). */
  patch?: object
  /** Query parameters of the collection, keyed by their exact names (`'order[title]'`). */
  filters?: object
  /**
   * Operations the API exposes, as a union (`'get' | 'list'`). The client then only has those
   * methods. Defaults to all of them.
   */
  operations?: Operation
}

import type { StandardSchemaV1 } from './schema'

/**
 * Optional runtime schemas (Zod, Valibot, ArkType: any Standard Schema). Responses are validated
 * with `item` (and `list` for collection members, defaulting to `item`); request bodies with `write`
 * (`create`, `replace`) and `patch` (`update`). The schema output replaces the value.
 */
export interface ResourceSchemas {
  item?: StandardSchemaV1 | undefined
  list?: StandardSchemaV1 | undefined
  write?: StandardSchemaV1 | undefined
  patch?: StandardSchemaV1 | undefined
}

export type Operation = 'get' | 'list' | 'create' | 'update' | 'replace' | 'delete'

/**
 * Describes one resource of the API. Write it by hand or let `hydralis generate` emit it.
 *
 * ```ts
 * const books = defineResource<{ item: Book; write: BookInput }>({ path: '/books' })
 * ```
 */
export interface Resource<R extends ResourceTypes = ResourceTypes> {
  /** Collection path, e.g. `/books`. */
  readonly path: string
  /** Item path template with an `{id}` placeholder. Defaults to `${path}/{id}`. */
  readonly itemPath?: string
  /** Operations the API exposes, checked before each request. Defaults to all of them. */
  readonly operations?: readonly OperationsOf<R>[]
  /** Runtime validation. See `ResourceSchemas`. */
  readonly schemas?: ResourceSchemas
  /** Type carrier only; never set at runtime. */
  readonly types?: R
}

export type ItemOf<R extends ResourceTypes> = R['item']
export type ListOf<R extends ResourceTypes> = R['list'] extends object ? R['list'] : R['item']
export type WriteOf<R extends ResourceTypes> = R['write'] extends object
  ? R['write']
  : Partial<R['item']>
export type PatchOf<R extends ResourceTypes> = R['patch'] extends object
  ? R['patch']
  : Partial<WriteOf<R>>
export type FiltersOf<R extends ResourceTypes> = R['filters'] extends object
  ? R['filters']
  : Record<string, unknown>

export type OperationsOf<R extends ResourceTypes> = R['operations'] extends Operation
  ? R['operations']
  : Operation

export function defineResource<R extends ResourceTypes>(
  resource: Omit<Resource<R>, 'types'>,
): Resource<R> {
  return resource
}
