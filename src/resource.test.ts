import { expect, expectTypeOf, test } from 'vitest'

import { type ListOf, type PatchOf, type WriteOf, defineResource } from './resource'

interface Book {
  id: number
  title: string
}

test('defineResource returns the definition and carries types', () => {
  const books = defineResource<{ item: Book; write: { title: string } }>({ path: '/books' })
  expect(books).toEqual({ path: '/books' })
  type R = NonNullable<(typeof books)['types']>
  expectTypeOf<ListOf<R>>().toEqualTypeOf<Book>()
  expectTypeOf<WriteOf<R>>().toEqualTypeOf<{ title: string }>()
  expectTypeOf<PatchOf<R>>().toEqualTypeOf<Partial<{ title: string }>>()
})
