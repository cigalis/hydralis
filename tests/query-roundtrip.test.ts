import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, test } from 'vitest'

import { serializeQuery } from '../src/query'

interface Schema {
  type?: string | string[]
  enum?: unknown[]
  format?: string
  items?: Schema
}
interface Parameter {
  name: string
  in: string
  schema?: Schema
}

const fixtures = join(import.meta.dirname, 'fixtures')

function sample(name: string, schema: Schema = {}): unknown {
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== 'null') : schema.type
  if (type === 'array' || name.endsWith('[]')) return [sample(name.slice(0, -2), schema.items)]
  if (schema.enum?.length) return schema.enum[0]
  if (type === 'integer' || type === 'number') return 1
  if (type === 'boolean') return true
  if (schema.format === 'date-time' || schema.format === 'date') return new Date(0)
  return 'x'
}

// Every query parameter an API Platform app declares must come out of the serializer under the same name.
for (const dir of readdirSync(fixtures)) {
  const file = join(fixtures, dir, 'openapi.json')
  if (!existsSync(file)) continue
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  const params = new Map<string, Parameter>()
  for (const operations of Object.values<Record<string, { parameters?: Parameter[] }>>(doc.paths)) {
    for (const operation of Object.values(operations)) {
      for (const p of operation?.parameters ?? []) if (p.in === 'query') params.set(p.name, p)
    }
  }
  describe(`${dir} query parameters`, () => {
    test.each([...params.values()].map((p) => [p.name, p] as const))('%s', (name, p) => {
      const keys = [...serializeQuery({ [name]: sample(name, p.schema) }).keys()]
      expect(new Set(keys)).toEqual(new Set([name]))
    })
  })
}
