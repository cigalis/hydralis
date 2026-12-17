import type { Client, Format, RequestOptions } from './client'
import { HydralisError, UnsupportedInFormatError } from './errors'
import { type Collection, type Item, toCollection } from './jsonld'
import { serializeQuery } from './query'
import type {
  FiltersOf,
  ItemOf,
  ListOf,
  Operation,
  OperationsOf,
  PatchOf,
  Resource,
  ResourceTypes,
  WriteOf,
} from './resource'
import { parseWith } from './schema'

/** An item as the format returns it: with JSON-LD metadata, or plain in `json` format. */
export type ItemIn<F extends Format, T> = F extends 'json' ? T : Item<T>

/** API Platform's pagination parameters. Renamed parameters are mapped by the client's `pagination` option. */
export interface PaginationQuery {
  page?: number | undefined
  itemsPerPage?: number | undefined
  /** Enable or disable pagination (needs `pagination_client_enabled`). */
  pagination?: boolean | undefined
  /** Partial pagination (needs `pagination_client_partial`). */
  partial?: boolean | undefined
}

export type ListQuery<R extends ResourceTypes> = FiltersOf<R> & PaginationQuery

/** An IRI (`/books/1`), or an id that fills the resource's item path template. */
export type Identifier = string | number

/** Per-call options. */
export type CallOptions = Pick<RequestOptions, 'headers' | 'signal' | 'timeout' | 'retry'>

export interface PaginateOptions extends CallOptions {
  /**
   * `page` (default) follows `view.next`, or counts pages in `json` format.
   * `cursor` follows `view.next` until an empty page; JSON-LD only.
   */
  mode?: 'page' | 'cursor' | undefined
}

/** URL of the next page, or `undefined` on the last page. An empty page is always the last one. */
export function nextPage(collection: Collection<unknown>): string | undefined {
  return collection.member.length === 0 ? undefined : collection.view?.next
}

/**
 * The `json` format has no links: pages end after an empty page, a page shorter than the first one
 * (the server may cap the page size below `itemsPerPage`), or a repeat of the `previous` page (the
 * server ignores `page` because pagination is disabled for the resource).
 */
export function isLastJsonPage(
  page: readonly unknown[],
  first: readonly unknown[],
  previous?: readonly unknown[],
): boolean {
  return page.length === 0 || page.length < first.length || isRepeat(page, previous)
}

function isRepeat(page: readonly unknown[], previous: readonly unknown[] | undefined): boolean {
  return previous !== undefined && JSON.stringify(page) === JSON.stringify(previous)
}

type MethodsOf<O extends Operation> = O | (O extends 'list' ? 'page' | 'pages' | 'items' : never)

/** A `ResourceClient` with only the methods of the operations the resource exposes. */
export type ExposedResourceClient<R extends ResourceTypes, F extends Format = 'jsonld'> = Omit<
  ResourceClient<R, F>,
  Exclude<MethodsOf<Operation>, MethodsOf<OperationsOf<R>>>
>

export class ResourceClient<R extends ResourceTypes, F extends Format = 'jsonld'> {
  readonly #client: Client<F>
  readonly #resource: Resource<R>

  constructor(client: Client<F>, resource: Resource<R>) {
    this.#client = client
    this.#resource = resource
  }

  /** Collection path of the resource. */
  get path(): string {
    return this.#resource.path
  }

  get format(): F {
    return this.#client.format
  }

  /** Canonical IRI of an item (`/books/1`), whether given an id, an IRI or an absolute URL. */
  iri(id: Identifier): string {
    return this.#client.toIri(this.itemPath(id))
  }

  /** Fetches one page by URL, typically a `view.next` link. Links to another origin are refused. */
  async page(url: string, options?: CallOptions): Promise<Collection<ItemIn<F, ListOf<R>>>> {
    this.#assert('list')
    return this.#collection(await this.#client.request({ ...options, url }))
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
      mapped[Object.hasOwn(names, key) ? names[key as keyof typeof names] : key] = value
    }
    return serializeQuery(mapped)
  }

  async get(id: Identifier, options?: CallOptions): Promise<ItemIn<F, ItemOf<R>>> {
    this.#assert('get')
    return this.#item(await this.#client.request({ ...options, url: this.itemPath(id) }))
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
    return this.#collection(data)
  }

  /**
   * Iterates over pages, starting from `query`.
   * JSON-LD follows `view.next` and stops on a missing link or an empty page (cursor and partial
   * pagination always send `next`). The `json` format has no links: it counts pages, see
   * `isLastJsonPage()`.
   */
  async *pages(
    query?: ListQuery<R>,
    options: PaginateOptions = {},
  ): AsyncGenerator<Collection<ItemIn<F, ListOf<R>>>, void, undefined> {
    const { mode = 'page', ...call } = options
    if (this.#client.format === 'json') {
      if (mode === 'cursor')
        throw new UnsupportedInFormatError('Cursor pagination needs the JSON-LD format')
      // Without pagination the server returns everything at once.
      if (query?.pagination === false) {
        yield await this.list(query, call)
        return
      }
      let first: readonly unknown[] | undefined
      let previous: readonly unknown[] | undefined
      for (let page = query?.page ?? 1; ; page++) {
        const collection = await this.list({ ...query, page }, call)
        const { member } = collection
        // Past the first page, an empty or repeated page ends the iteration without being yielded.
        if (previous !== undefined && (member.length === 0 || isRepeat(member, previous))) return
        yield collection
        first ??= member
        if (isLastJsonPage(member, first)) return
        previous = member
      }
    }
    let collection = await this.list(query, call)
    const seen = new Set<string>()
    for (;;) {
      yield collection
      const next = nextPage(collection)
      if (next === undefined || seen.has(next)) return
      seen.add(next)
      collection = await this.page(next, call)
    }
  }

  /** Iterates over every item of every page. See `pages()`. */
  async *items(
    query?: ListQuery<R>,
    options?: PaginateOptions,
  ): AsyncGenerator<ItemIn<F, ListOf<R>>, void, undefined> {
    for await (const page of this.pages(query, options)) yield* page.member
  }

  /**
   * `POST`. Pass a `FormData` (see `toFormData()`) for multipart operations; it skips the `write`
   * schema. `onUploadProgress` is called by transports that report progress (axios, ky).
   */
  async create(
    body: WriteOf<R> | FormData,
    options?: CallOptions & Pick<RequestOptions, 'onUploadProgress'>,
  ): Promise<ItemIn<F, ItemOf<R>>> {
    this.#assert('create')
    const payload =
      body instanceof FormData
        ? body
        : await parseWith(this.#resource.schemas?.write, body, 'request')
    return this.#item(
      await this.#client.request({
        ...options,
        method: 'POST',
        url: this.#resource.path,
        body: payload,
      }),
    )
  }

  /** `PATCH` with `application/merge-patch+json`: only the given fields change. */
  async update(
    id: Identifier,
    patch: PatchOf<R>,
    options?: CallOptions,
  ): Promise<ItemIn<F, ItemOf<R>>> {
    this.#assert('update')
    const payload = await parseWith(this.#resource.schemas?.patch, patch, 'request')
    return this.#item(
      await this.#client.request({
        ...options,
        method: 'PATCH',
        url: this.itemPath(id),
        body: payload,
      }),
    )
  }

  /** `PUT`: replaces the whole item. API Platform only exposes it when the resource enables it. */
  async replace(
    id: Identifier,
    body: WriteOf<R>,
    options?: CallOptions,
  ): Promise<ItemIn<F, ItemOf<R>>> {
    this.#assert('replace')
    const payload = await parseWith(this.#resource.schemas?.write, body, 'request')
    return this.#item(
      await this.#client.request({
        ...options,
        method: 'PUT',
        url: this.itemPath(id),
        body: payload,
      }),
    )
  }

  async delete(id: Identifier, options?: CallOptions): Promise<void> {
    this.#assert('delete')
    await this.#client.request({ ...options, method: 'DELETE', url: this.itemPath(id) })
  }

  async #item(data: unknown): Promise<ItemIn<F, ItemOf<R>>> {
    return (await parseWith(this.#resource.schemas?.item, data, 'response')) as ItemIn<F, ItemOf<R>>
  }

  async #collection(data: unknown): Promise<Collection<ItemIn<F, ListOf<R>>>> {
    const collection = toCollection<ItemIn<F, ListOf<R>>>(data)
    const schema = this.#resource.schemas?.list ?? this.#resource.schemas?.item
    if (schema === undefined) return collection
    const member = await Promise.all(collection.member.map((m) => parseWith(schema, m, 'response')))
    return { ...collection, member: member as ItemIn<F, ListOf<R>>[] }
  }

  #assert(operation: Operation): void {
    const { operations, path } = this.#resource
    if (operations && !operations.includes(operation)) {
      throw new HydralisError(`Operation "${operation}" is not exposed by ${path}`)
    }
  }
}
