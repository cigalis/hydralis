import type { AxiosInstance } from 'axios'

import type { Transport } from '../transport'

/** Sends requests with your axios instance (its own interceptors and config still apply). */
export function axiosTransport(instance: AxiosInstance): Transport {
  return async ({ method, url, headers, body, signal, onUploadProgress }) => {
    try {
      const response = await instance.request<string>({
        method,
        url,
        headers: Object.fromEntries(headers),
        data: body,
        ...(signal ? { signal } : {}),
        responseType: 'text',
        // Keep the raw text: the Hydralis client parses it.
        transformResponse: [(data: unknown) => data],
        validateStatus: () => true,
        ...(onUploadProgress
          ? {
              onUploadProgress: (e) =>
                onUploadProgress(
                  e.total === undefined
                    ? { loaded: e.loaded }
                    : { loaded: e.loaded, total: e.total },
                ),
            }
          : {}),
      })
      const responseHeaders = new Headers()
      for (const [key, value] of Object.entries(response.headers)) {
        if (value === undefined || value === null) continue
        for (const v of Array.isArray(value) ? value : [value])
          responseHeaders.append(key, String(v))
      }
      return {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
        body: typeof response.data === 'string' ? response.data : '',
      }
    } catch (error) {
      // axios throws its own CanceledError: surface the signal's reason like fetch does.
      if (signal?.aborted) throw signal.reason
      throw error
    }
  }
}
