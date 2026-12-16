// `process` is read through globalThis so the shared tsconfig needs no Node types.
const env: Record<string, string | undefined> | undefined = Reflect.get(globalThis, 'process')?.env

export const baseUrl = env?.HYDRALIS_API_URL ?? 'http://localhost:8080'

export interface ApiResponse {
  status: number
  contentType: string
  // Raw parsed JSON: the library has no types yet.
  body: any
}

/** Sends a request to the demo API and parses the JSON body. */
export async function api(path: string, init: RequestInit = {}): Promise<ApiResponse> {
  const response = await fetch(new URL(path, baseUrl), init)
  const text = await response.text()
  return {
    status: response.status,
    contentType: response.headers.get('content-type') ?? '',
    body: text === '' ? {} : JSON.parse(text),
  }
}

/** Sends a JSON-LD body with the given method. */
export function send(
  method: string,
  path: string,
  body: unknown,
  contentType = 'application/ld+json',
) {
  return api(path, { method, headers: { 'content-type': contentType }, body: JSON.stringify(body) })
}

export const newBook = {
  title: 'Integration test book',
  publishedAt: '2024-01-01T00:00:00+00:00',
  genre: 'fantasy',
  price: 10,
  author: '/authors/1',
}
