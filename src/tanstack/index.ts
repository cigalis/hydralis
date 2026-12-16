import type { InfiniteData, QueryClient, QueryFunctionContext } from '@tanstack/query-core'

import type { Format } from '../client'
import type { Collection } from '../jsonld'
import type { ItemOf, ListOf, OperationsOf, PatchOf, ResourceTypes, WriteOf } from '../resource'
import {
  type CallOptions,
  type ExposedResourceClient,
  type Identifier,
  type ItemIn,
  type ListQuery,
  type ResourceClient,
  isLastJsonPage,
  nextPage,
} from '../resource-client'

/** Query keys: `[path]`, `[path, 'list', query]`, `[path, 'item', iri]`. */
export interface ResourceKeys {
  all: readonly [string]
  lists: readonly [string, 'list']
  list: (query?: object) => readonly [string, 'list', string]
  items: readonly [string, 'item']
  item: (id: Identifier) => readonly [string, 'item', string]
}

type Page<R extends ResourceTypes, F extends Format> = Collection<ItemIn<F, ListOf<R>>>
type One<R extends ResourceTypes, F extends Format> = ItemIn<F, ItemOf<R>>
type PageParam = string | number | undefined

/** The operation each query or mutation needs. */
interface Needs {
  item: 'get'
  list: 'list'
  infinite: 'list'
  create: 'create'
  update: 'update'
  replace: 'replace'
  delete: 'delete'
}
type Unexposed<R extends ResourceTypes> = {
  [K in keyof Needs]: Needs[K] extends OperationsOf<R> ? never : K
}[keyof Needs]

/**
 * TanStack Query options for one resource. Works with every TanStack adapter (React, Vue, Svelte,
 * Solid, Angular): pass the returned objects to `useQuery`, `useInfiniteQuery`, `useMutation`...
 *
 * ```ts
 * const books = resourceQueries(client.resource(bookResource))
 * useQuery(books.item(1))
 * useMutation(books.update(queryClient))
 * ```
 */
export function resourceQueries<R extends ResourceTypes, F extends Format>(
  exposed: ExposedResourceClient<R, F> | ResourceClient<R, F>,
): Omit<ReturnType<typeof allQueries<R, F>>, Unexposed<R>> {
  // The returned type hides what the resource does not expose, so the full client is safe here.
  return allQueries(exposed as ResourceClient<R, F>)
}

function allQueries<R extends ResourceTypes, F extends Format>(resource: ResourceClient<R, F>) {
  const path = resource.path
  const keys: ResourceKeys = {
    all: [path],
    lists: [path, 'list'],
    list: (query) => [path, 'list', sortedQuery(resource, query)],
    items: [path, 'item'],
    item: (id) => [path, 'item', resource.iri(id)],
  }

  /** After a write: refresh the item from the response and mark every list stale. */
  const settle = async (
    queryClient: QueryClient,
    id: Identifier | undefined,
    data: One<R, F> | undefined,
  ) => {
    if (id !== undefined && data !== undefined)
      queryClient.setQueryData<One<R, F>>(keys.item(id), () => data)
    await queryClient.invalidateQueries({ queryKey: keys.lists })
  }

  return {
    keys,

    item: (id: Identifier, options?: CallOptions) => ({
      queryKey: keys.item(id),
      queryFn: (context: QueryFunctionContext) => resource.get(id, signalOf(context, options)),
    }),

    list: (query?: ListQuery<R>, options?: CallOptions) => ({
      queryKey: keys.list(query),
      queryFn: (context: QueryFunctionContext) => resource.list(query, signalOf(context, options)),
    }),

    /**
     * Pages for `useInfiniteQuery`. JSON-LD follows `view.next` (page and cursor pagination);
     * the `json` format counts pages and stops on a short or empty page.
     */
    infinite: (query?: ListQuery<R>, options?: CallOptions) => {
      const json = resource.format === 'json'
      return {
        queryKey: [path, 'list', sortedQuery(resource, query), 'infinite'] as const,
        initialPageParam: undefined as PageParam,
        queryFn: (context: QueryFunctionContext<readonly unknown[], PageParam>) => {
          const call = signalOf(context, options)
          const { pageParam } = context
          if (typeof pageParam === 'string') return resource.page(pageParam, call)
          return resource.list(
            pageParam === undefined ? query : { ...query, page: pageParam },
            call,
          )
        },
        getNextPageParam: (
          last: Page<R, F>,
          pages: Page<R, F>[],
          lastParam: PageParam,
        ): PageParam => {
          if (!json) return nextPage(last)
          // shortcut: a repeated page (pagination disabled on the server) stays in `data.pages` once
          // before the pages end; drop it in the queryFn if users see the duplicate.
          const first = pages[0]?.member ?? []
          if (
            query?.pagination === false ||
            isLastJsonPage(last.member, first, pages.at(-2)?.member)
          )
            return undefined
          return (typeof lastParam === 'number' ? lastParam : (query?.page ?? 1)) + 1
        },
      }
    },

    create: (queryClient: QueryClient, options?: CallOptions) => ({
      mutationFn: (body: WriteOf<R>) => resource.create(body, options),
      onSuccess: async (data: One<R, F>) => {
        const id = idOf(data)
        await settle(queryClient, id, id === undefined ? undefined : data)
      },
    }),

    update: (queryClient: QueryClient, options?: CallOptions) => ({
      mutationFn: ({ id, patch }: { id: Identifier; patch: PatchOf<R> }) =>
        resource.update(id, patch, options),
      onSuccess: (data: One<R, F>, { id }: { id: Identifier }) => settle(queryClient, id, data),
    }),

    replace: (queryClient: QueryClient, options?: CallOptions) => ({
      mutationFn: ({ id, body }: { id: Identifier; body: WriteOf<R> }) =>
        resource.replace(id, body, options),
      onSuccess: (data: One<R, F>, { id }: { id: Identifier }) => settle(queryClient, id, data),
    }),

    delete: (queryClient: QueryClient, options?: CallOptions) => ({
      mutationFn: (id: Identifier) => resource.delete(id, options),
      onSuccess: async (_: void, id: Identifier) => {
        queryClient.removeQueries({ queryKey: keys.item(id) })
        await queryClient.invalidateQueries({ queryKey: keys.lists })
      },
    }),
  }
}

export type ResourceQueries<R extends ResourceTypes, F extends Format> = ReturnType<
  typeof resourceQueries<R, F>
>
export type { InfiniteData }

/** Combines TanStack's cancellation signal with the caller's. */
function signalOf(context: { signal: AbortSignal }, options?: CallOptions): CallOptions {
  return {
    ...options,
    signal: options?.signal ? AbortSignal.any([options.signal, context.signal]) : context.signal,
  }
}

function sortedQuery<R extends ResourceTypes, F extends Format>(
  resource: ResourceClient<R, F>,
  query?: object,
): string {
  const params = resource.listQuery(query as ListQuery<R> | undefined)
  params.sort()
  return params.toString()
}

function idOf(data: unknown): string | undefined {
  if (data === null || typeof data !== 'object') return undefined
  const id = (data as Record<string, unknown>)['@id']
  return typeof id === 'string' ? id : undefined
}
