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
  /** Operations the API exposes. Defaults to all of them. */
  readonly operations?: readonly Operation[]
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

export function defineResource<R extends ResourceTypes>(
  resource: Omit<Resource<R>, 'types'>,
): Resource<R> {
  return resource
}
