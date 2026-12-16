import type { KyInstance } from 'ky'

import type { Transport } from '../transport'

/** Sends requests with your ky instance. Hydralis handles retries and timeouts, so ky's are disabled. */
export function kyTransport(instance: KyInstance): Transport {
  return async ({ method, url, headers, body, signal, onUploadProgress }) => {
    const response = await instance(url, {
      method,
      headers,
      ...(body === undefined ? {} : { body }),
      ...(signal ? { signal } : {}),
      throwHttpErrors: false,
      retry: 0,
      timeout: false,
      ...(onUploadProgress
        ? {
            onUploadProgress: (p) =>
              onUploadProgress(
                p.totalBytes
                  ? { loaded: p.transferredBytes, total: p.totalBytes }
                  : { loaded: p.transferredBytes },
              ),
          }
        : {}),
    })
    return {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      body: await response.text(),
    }
  }
}
