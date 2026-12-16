import { expect, test } from 'vitest'

import { TimeoutError, createClient } from './index'

// Runs in a real browser: the built-in fetch, Headers, URL and AbortSignal.any must all work.
test('the fetch transport works in a browser', async () => {
  const client = createClient({ baseUrl: 'https://api.test', timeout: 5000 })
  const data = await client.request({
    url: 'data:application/ld+json,{"@id":"/books/1","title":"a"}',
  })
  expect(data).toEqual({ '@id': '/books/1', title: 'a' })
})

test('timeouts work in a browser', async () => {
  const client = createClient({
    baseUrl: 'https://api.test',
    transport: ({ signal }) =>
      new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason))),
  })
  await expect(client.request({ url: '/x', timeout: 10 })).rejects.toBeInstanceOf(TimeoutError)
})
