#!/usr/bin/env node
/// <reference types="node" />
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'

import { generate } from '../codegen/generate'

const HELP = `Usage: hydralis generate --openapi <url|file> --hydra <url|file> --out <file>

Generates TypeScript types and resource definitions from an API Platform API.

Options:
  --openapi <url|file>  OpenAPI document, e.g. https://example.com/docs.jsonopenapi
  --hydra <url|file>    Hydra documentation, e.g. https://example.com/docs.jsonld
  --out <file>          Output file, e.g. src/api.gen.ts
  -h, --help            Show this help
`

async function load(source: string, accept: string): Promise<unknown> {
  if (!/^https?:\/\//.test(source)) return JSON.parse(await readFile(source, 'utf8'))
  const response = await fetch(source, { headers: { accept } })
  if (!response.ok) throw new Error(`GET ${source}: ${response.status} ${response.statusText}`)
  return response.json()
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      openapi: { type: 'string' },
      hydra: { type: 'string' },
      out: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (values.help) {
    process.stdout.write(HELP)
    return
  }
  const { openapi, hydra, out } = values
  if (positionals[0] !== 'generate' || positionals.length > 1 || !openapi || !hydra || !out) {
    process.stderr.write(HELP)
    process.exitCode = 2
    return
  }
  const source = generate({
    openapi: await load(openapi, 'application/vnd.openapi+json, application/json'),
    hydra: await load(hydra, 'application/ld+json'),
  })
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, source)
  process.stdout.write(`Wrote ${out}\n`)
}

main().catch((error: unknown) => {
  process.stderr.write(`hydralis: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
