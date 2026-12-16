import { type Server, createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

import axios from 'axios'
import ky from 'ky'
import { ofetch } from 'ofetch'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { axiosTransport } from '../src/adapters/axios'
import { kyTransport } from '../src/adapters/ky'
import { ofetchTransport } from '../src/adapters/ofetch'
import {
  HttpError,
  NetworkError,
  TimeoutError,
  ValidationError,
  createClient,
  fetchTransport,
} from '../src/index'
import type { Transport } from '../src/transport'

let server: Server
let baseUrl: string

beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString()
      const echo = {
        method: req.method,
        url: req.url,
        contentType: req.headers['content-type'] ?? null,
        auth: req.headers.authorization ?? null,
        body,
      }
      if (req.url === '/slow') {
        setTimeout(() => res.end('{}'), 2000)
      } else if (req.url === '/invalid') {
        res.writeHead(422, { 'content-type': 'application/problem+json' })
        res.end(JSON.stringify({ violations: [{ propertyPath: 'title', message: 'Blank.' }] }))
      } else if (req.url === '/missing') {
        res.writeHead(404, { 'content-type': 'application/problem+json' })
        res.end(JSON.stringify({ title: 'Not Found', detail: 'Not Found', status: 404 }))
      } else if (req.url === '/empty') {
        res.writeHead(204)
        res.end()
      } else {
        res.writeHead(200, { 'content-type': 'application/ld+json' })
        res.end(JSON.stringify(echo))
      }
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())))

const transports: [string, () => Transport][] = [
  ['fetch', () => fetchTransport()],
  ['axios', () => axiosTransport(axios)],
  ['ky', () => kyTransport(ky.create())],
  ['ofetch', () => ofetchTransport(ofetch.create({}))],
]

// The same contract for every transport, against a real HTTP server.
describe.each(transports)('%s transport', (_, make) => {
  const client = () =>
    createClient({ baseUrl, transport: make(), headers: { authorization: 'Bearer t' } })

  test('sends method, headers and JSON body; parses the response', async () => {
    const data = await client().request<{
      method: string
      contentType: string
      auth: string
      body: string
    }>({
      method: 'PATCH',
      url: '/books/1?x=1',
      body: { title: 'a' },
    })
    expect(data).toMatchObject({
      method: 'PATCH',
      contentType: 'application/merge-patch+json',
      auth: 'Bearer t',
      body: '{"title":"a"}',
    })
  })

  test('sends FormData as multipart', async () => {
    const form = new FormData()
    form.set('file', new Blob(['hello'], { type: 'text/plain' }), 'hello.txt')
    const data = await client().request<{ contentType: string; body: string }>({
      method: 'POST',
      url: '/upload',
      body: form,
    })
    expect(data.contentType).toMatch(/^multipart\/form-data; boundary=/)
    expect(data.body).toContain('hello')
  })

  test('resolves error statuses into typed errors', async () => {
    await expect(client().request({ url: '/missing' })).rejects.toBeInstanceOf(HttpError)
    await expect(
      client().request({ method: 'POST', url: '/invalid', body: {} }),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(await client().request({ url: '/empty' })).toBeUndefined()
  })

  test('maps timeouts, aborts and network errors', async () => {
    await expect(client().request({ url: '/slow', timeout: 50 })).rejects.toBeInstanceOf(
      TimeoutError,
    )
    const controller = new AbortController()
    const pending = client().request({ url: '/slow', signal: controller.signal })
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    const offline = createClient({ baseUrl: 'http://127.0.0.1:1', transport: make() })
    await expect(offline.request({ url: '/x' })).rejects.toBeInstanceOf(NetworkError)
  })
})
