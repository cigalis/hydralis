/**
 * Serializes query parameters the way API Platform (PHP) reads them.
 *
 * - Keys are sent as given (`'order[title]'`, `'price[gt]'`), or built from nested objects
 *   (`{ order: { title: 'asc' } }` → `order[title]=asc`).
 * - Arrays repeat the key, with `[]` appended when the key has no brackets (`genre[]=a&genre[]=b`).
 *   Under a `[between]` key, a two-item array becomes `a..b`.
 * - Dates become ISO strings, booleans `true`/`false`; `undefined` and `null` are skipped.
 */
export function serializeQuery(query: Record<string, unknown>): URLSearchParams {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) append(params, key, value)
  return params
}

function append(params: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null) return
  if (Array.isArray(value)) {
    if (key.endsWith('[between]')) params.append(key, value.map(scalar).join('..'))
    else {
      const arrayKey = key.endsWith(']') ? key : `${key}[]`
      for (const item of value)
        if (item !== undefined && item !== null) params.append(arrayKey, scalar(item))
    }
  } else if (typeof value === 'object' && !(value instanceof Date)) {
    for (const [sub, v] of Object.entries(value)) append(params, `${key}[${sub}]`, v)
  } else params.append(key, scalar(value))
}

function scalar(value: unknown): string {
  if (value instanceof Date) return value.toISOString()
  return String(value)
}
