/** Removes the `hydra:` prefix from the keys (API Platform's `hydra_prefix` setting). Internal. */
export function unprefix(value: object): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, v] of Object.entries(value))
    out[key.startsWith('hydra:') ? key.slice(6) : key] = v
  return out
}
