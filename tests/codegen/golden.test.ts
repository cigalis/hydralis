import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, test } from 'vitest'

import { generate } from '../../src/codegen/generate'

const fixtures = join(import.meta.dirname, '..', 'fixtures')

// Every fixture dir with both documents (Hydra as `hydra.jsonld` or `docs.jsonld`) has a committed golden output, which `pnpm typecheck` also checks.
for (const dir of readdirSync(fixtures)) {
  const openapi = join(fixtures, dir, 'openapi.json')
  const hydra = ['hydra.jsonld', 'docs.jsonld']
    .map((name) => join(fixtures, dir, name))
    .find((file) => existsSync(file))
  if (!existsSync(openapi) || !hydra) continue
  const input = {
    openapi: JSON.parse(readFileSync(openapi, 'utf8')),
    hydra: JSON.parse(readFileSync(hydra, 'utf8')),
  }
  describe(`${dir} codegen`, () => {
    test('matches the golden file', () => {
      const golden = join(fixtures, dir, 'hydralis.gen.ts')
      const output = generate(input)
      if (process.env['UPDATE_GOLDEN']) writeFileSync(golden, output)
      expect(existsSync(golden), 'missing golden: run `pnpm codegen:update-golden`').toBe(true)
      expect(output).toBe(readFileSync(golden, 'utf8'))
    })

    test('is deterministic', () => {
      expect(generate(structuredClone(input))).toBe(generate(input))
    })
  })
}
