import type { Client, Format, RequestOptions } from './client'
import { HydralisError } from './errors'
import { type Collection, type Item, toCollection } from './jsonld'
import { serializeQuery } from './query'
import type {
  FiltersOf,
  ItemOf,
  ListOf,
  Operation,
  PatchOf,
  Resource,
  ResourceTypes,
  WriteOf,
} from './resource'

/** An item as the format returns it: with JSON-LD metadata, or plain in `json` format. */
export type ItemIn<F extends Format, T> = F extends 'json' ? T : Item<T>

/** API Platform's pagination parameters. Renamed parameters are mapped by the client's `pagination` option. */
export interface PaginationQuery {
  page?: number
  itemsPerPage?: number
  /** Enable or disable pagination (needs `pagination_client_enabled`). */
  pagination?: boolean
  /** Partial pagination (needs `pagination_client_partial`). */
  partial?: boolean
}

export type ListQuery<R extends ResourceTypes> = FiltersOf<R> & PaginationQuery

/** An IRI (`/books/1`), or an id that fills the resource's item path template. */
export type Identifier = string | number

/** Per-call options. */
export type CallOptions = Pick<RequestOptions, 'headers' | 'signal' | 'timeout' | 'retry'>

export class ResourceClient<R extends ResourceTypes, F extends Format = 'jsonld'> {
  readonly #client: Client<F>
  readonly #resource: Resource<R>

  constructor(client: Client<F>, resource: Resource<R>) {
    this.#client = client
    this.#resource = resource
  }

  /** The URL path of one item: IRIs pass through, ids fill the `{id}` placeholder. */
  itemPath(id: Identifier): string {
    const value = String(id)
    if (typeof id === 'string' && (value.startsWith('/') || value.includes('://'))) return value
    const template = this.#resource.itemPath ?? `${this.#resource.path}/{id}`
    return template.replace('{id}', encodeURIComponent(value))
  }

  /** Query string for a list request, with pagination parameters mapped to the client's names. */
  listQuery(query: ListQuery<R> | undefined): URLSearchParams {
    if (!query) return new URLSearchParams()
    const names = this.#client.pagination
    const mapped: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(query)) {
      mapped[key in names ? names[key as keyof typeof names] : key] = value
    }
    return serializeQuery(mapped)
  }

  async get(id: Identifier, options?: CallOptions): Promise<ItemIn<F, ItemOf<R>>> {
    this.#assert('get')
    return this.#client.request({ ...options, url: this.itemPath(id) })
  }

  async list(
    query?: ListQuery<R>,
    options?: CallOptions,
  ): Promise<Collection<ItemIn<F, ListOf<R>>>> {
    this.#assert('list')
    const data = await this.#client.request({
      ...options,
      url: this.#resource.path,
      query: this.listQuery(query),
    })
    return toCollection(data)
  }

  async create(body: WriteOf<R>, options?: CallOptions): Promise<ItemIn<F, ItemOf<R>>> {
    this.#assert('create')
    return this.#client.request({ ...options, method: 'POST', url: this.#resource.path, body })
  }

  /** `PATCH` with `application/merge-patch+json`: only the given fields change. */
  async update(
    id: Identifier,
    patch: PatchOf<R>,
    options?: CallOptions,
  ): Promise<ItemIn<F, ItemOf<R>>> {
    this.#assert('update')
    return this.#client.request({
      ...options,
      method: 'PATCH',
      url: this.itemPath(id),
      body: patch,
    })
  }

  /** `PUT`: replaces the whole item. API Platform only exposes it when the resource enables it. */
  async replace(
    id: Identifier,
    body: WriteOf<R>,
    options?: CallOptions,
  ): Promise<ItemIn<F, ItemOf<R>>> {
    this.#assert('replace')
    return this.#client.request({ ...options, method: 'PUT', url: this.itemPath(id), body })
  }

  async delete(id: Identifier, options?: CallOptions): Promise<void> {
    this.#assert('delete')
    await this.#client.request({ ...options, method: 'DELETE', url: this.itemPath(id) })
  }

  #assert(operation: Operation): void {
    const { operations, path } = this.#resource
    if (operations && !operations.includes(operation)) {
      throw new HydralisError(`Operation "${operation}" is not exposed by ${path}`)
    }
  }
}
