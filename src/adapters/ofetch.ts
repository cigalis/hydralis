import type { $Fetch } from 'ofetch'

import type { Transport } from '../transport'

/** Sends requests with your ofetch instance. Hydralis handles retries and errors, so ofetch's are disabled. */
export function ofetchTransport(instance: $Fetch): Transport {
  return async ({ method, url, headers, body, signal }) => {
    try {
      const response = await instance.raw<string, 'text'>(url, {
        method,
        headers,
        ...(body === undefined ? {} : { body }),
        ...(signal ? { signal } : {}),
        responseType: 'text',
        ignoreResponseError: true,
        retry: 0,
      })
      // oxlint-disable-next-line no-underscore-dangle -- ofetch exposes the parsed body as `_data`
      const data = response._data
      return {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: typeof data === 'string' ? data : '',
      }
    } catch (error) {
      // ofetch wraps aborts in FetchError: surface the signal's reason like fetch does.
      if (signal?.aborted) throw signal.reason
      throw error
    }
  }
}
