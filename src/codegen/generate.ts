/**
 * Generates TypeScript types and resource definitions from an API Platform API:
 * shapes from the OpenAPI document, relation targets from the Hydra documentation.
 * Pure: parsed documents in, source text out.
 */

type Schema = Record<string, any>
type Json = Record<string, unknown>

export interface GenerateInput {
  /** The parsed OpenAPI 3.x document (`/docs.jsonopenapi`). */
  openapi: unknown
  /** The parsed Hydra API documentation (`/docs.jsonld`). */
  hydra: unknown
}

const ITEM_BASES = ['HydraItemBaseSchema', 'HydraItemBaseSchemaWithoutId']
const COLLECTION_BASES = ['HydraCollectionBaseSchema', 'HydraCollectionBaseSchemaNoPagination']
/** Handled by the client's pagination options, so never part of the filter types. */
const PAGINATION_PARAMS = new Set(['page', 'itemsPerPage', 'pagination', 'partial'])
const OPERATIONS = ['get', 'list', 'create', 'update', 'replace', 'delete'] as const
type Operation = (typeof OPERATIONS)[number]
const RESERVED = new Set(
  'break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await resources'.split(
    ' ',
  ),
)

interface Relation {
  target: string
  single: boolean
}

interface Group {
  path: string
  itemPath?: string
  collection: Schema
  item: Schema
}

interface Ctx {
  schemas: Record<string, Schema>
  /** Hydra class → property → relation. */
  relations: Map<string, Map<string, Relation>>
  /** Hydra class (shortName) → emitted item type name. */
  classTypes: Map<string, string>
  /** `$ref`s being expanded, to stop on cycles. */
  stack: string[]
  usesIri: boolean
  usesItem: boolean
  /** Response shapes: API Platform omits null fields (`skip_null_values`), so nullable means optional. */
  output: boolean
}

function obj(value: unknown): Json | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Json)
    : undefined
}

/** Reads a Hydra key whatever its prefix (`supportedClass`, `hydra:supportedClass`...). */
function key(node: Json, name: string): unknown {
  return node[name] ?? node[`hydra:${name}`] ?? node[`rdfs:${name}`] ?? node[`owl:${name}`]
}

function list(value: unknown): unknown[] {
  return value === undefined ? [] : Array.isArray(value) ? value : [value]
}

function lastFragment(iri: string): string {
  return iri.slice(Math.max(iri.lastIndexOf('#'), iri.lastIndexOf('/')) + 1)
}

function readRelations(hydra: Json): Map<string, Map<string, Relation>> {
  const classes = list(key(hydra, 'supportedClass'))
    .map(obj)
    .filter((c) => c !== undefined)
  // Ranges point at class `@id`s; types are named after class titles (the shortName).
  const titles = new Map<string, string>()
  for (const c of classes) {
    const title = key(c, 'title')
    if (typeof c['@id'] === 'string' && typeof title === 'string') titles.set(c['@id'], title)
  }
  const relations = new Map<string, Map<string, Relation>>()
  for (const c of classes) {
    const title = key(c, 'title')
    if (typeof title !== 'string') continue
    const props = new Map<string, Relation>()
    for (const supported of list(key(c, 'supportedProperty'))) {
      const property = obj(key(obj(supported) ?? {}, 'property'))
      if (!property) continue
      const label = key(property, 'label') ?? key(obj(supported) ?? {}, 'title')
      const range = key(property, 'range')
      if (typeof label !== 'string' || typeof range !== 'string') continue
      const target = titles.get(range) ?? titles.get(`#${lastFragment(range)}`)
      if (target) props.set(label, { target, single: key(property, 'maxCardinality') === 1 })
    }
    relations.set(title, props)
  }
  return relations
}

function pascal(value: string): string {
  const name = value
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join('')
  return /^[0-9]/.test(name) ? `_${name}` : name || 'Resource'
}

function camel(value: string): string {
  const name = pascal(value)
  return name[0]!.toLowerCase() + name.slice(1)
}

function unique(name: string, taken: Set<string>): string {
  let result = name
  for (let i = 2; taken.has(result) || RESERVED.has(result); i++) result = `${name}${i}`
  taken.add(result)
  return result
}

function quote(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`
}

function literal(value: unknown): string {
  return typeof value === 'string' ? quote(value) : JSON.stringify(value)
}

function propName(name: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : quote(name)
}

function union(types: string[]): string {
  const distinct = [...new Set(types)]
  if (distinct.includes('unknown')) return 'unknown'
  return distinct.join(' | ') || 'unknown'
}

function refName(ref: string): string {
  return ref.slice(ref.lastIndexOf('/') + 1)
}

function resolve(schema: Schema | undefined, ctx: Ctx): Schema | undefined {
  return typeof schema?.['$ref'] === 'string' ? ctx.schemas[refName(schema['$ref'])] : schema
}

/** Splits `allOf: [HydraItemBaseSchema, {...}]` into its base and its own fields. */
function unwrapItem(schema: Schema, ctx: Ctx): { base?: string; fields: Schema } {
  const resolved = resolve(schema, ctx) ?? {}
  if (!Array.isArray(resolved['allOf'])) return { fields: resolved }
  const parts: Schema[] = resolved['allOf']
  const base = parts.find((p) => ITEM_BASES.includes(refName(String(p['$ref'] ?? ''))))
  if (!base) return { fields: resolved }
  const rest = parts.filter((p) => p !== base)
  return {
    base: refName(base['$ref']),
    fields: rest.length === 1 ? rest[0]! : { allOf: rest },
  }
}

/** The member schema of a collection response, or `undefined` if it is not a collection. */
function collectionMember(schema: Schema | undefined, ctx: Ctx): Schema | undefined {
  const resolved = resolve(schema, ctx)
  if (!resolved) return undefined
  if (resolved['type'] === 'array') return resolved['items']
  if (!Array.isArray(resolved['allOf'])) return undefined
  const parts: Schema[] = resolved['allOf']
  if (!parts.some((p) => COLLECTION_BASES.includes(refName(String(p['$ref'] ?? ''))))) {
    return undefined
  }
  for (const part of parts) {
    const props = resolve(part, ctx)?.['properties']
    const member = props?.['member'] ?? props?.['hydra:member']
    if (member) return member['items']
  }
  return undefined
}

function content(body: Schema | undefined, ...types: string[]): Schema | undefined {
  const media = body?.['content']
  if (!media) return undefined
  for (const type of types) if (media[type]?.schema) return media[type].schema
  return Object.values<Schema>(media)[0]?.['schema']
}

function response(operation: Schema | undefined, ...statuses: string[]): Schema | undefined {
  for (const status of statuses) {
    const schema = content(
      operation?.['responses']?.[status],
      'application/ld+json',
      'application/json',
    )
    if (schema) return schema
  }
  return undefined
}

/** The TypeScript type of a schema. `owner` is the Hydra class whose property it is. */
function typeOf(schema: Schema | undefined, ctx: Ctx, owner?: string, prop?: string): string {
  if (!schema || typeof schema !== 'object') return 'unknown'
  const ref = schema['$ref']
  if (typeof ref === 'string') {
    if (ctx.stack.includes(ref)) return 'unknown' // shortcut: cyclic embedding is untyped, name the types if an API needs it
    ctx.stack.push(ref)
    // An embedded object is typed in the context of the class it relates to.
    const relation = owner && prop ? ctx.relations.get(owner)?.get(prop) : undefined
    const { base, fields } = unwrapItem(schema, ctx)
    let type = objectType(fields, ctx, prop ? relation?.target : owner)
    if (base === 'HydraItemBaseSchema') {
      ctx.usesItem = true
      type = `Item<${type}>`
    }
    ctx.stack.pop()
    return type
  }
  if (schema['const'] !== undefined) return literal(schema['const'])
  if (Array.isArray(schema['enum'])) {
    const values = schema['enum'].map(literal)
    const types = list(schema['type'])
    if (types.includes('null') && !values.includes('null')) values.push('null')
    return union(values)
  }
  for (const combinator of ['anyOf', 'oneOf']) {
    if (Array.isArray(schema[combinator])) {
      return union(schema[combinator].map((s: Schema) => typeOf(s, ctx, owner, prop)))
    }
  }
  if (Array.isArray(schema['allOf'])) {
    const parts: string[] = schema['allOf'].map((s: Schema) => typeOf(s, ctx, owner, prop))
    return parts.length === 1 ? parts[0]! : parts.map((p) => `(${p})`).join(' & ')
  }
  const types = list(schema['type']) as string[]
  if (types.length > 1) {
    return union(types.map((type) => typeOf({ ...schema, type }, ctx, owner, prop)))
  }
  switch (types[0]) {
    case 'null':
      return 'null'
    case 'boolean':
      return 'boolean'
    case 'integer':
    case 'number':
      return 'number'
    case 'string':
      if (schema['format'] === 'binary') return 'Blob' // multipart uploads
      return schema['format'] === 'iri-reference' ? iriType(ctx, owner, prop, false) : 'string'
    case 'array': {
      const items = schema['items'] as Schema | undefined
      const item =
        items?.['format'] === 'iri-reference' && list(items['type']).includes('string')
          ? iriType(ctx, owner, prop, true)
          : typeOf(items, ctx, owner, prop)
      return /^[\w<>]+$/.test(item) ? `${item}[]` : `(${item})[]`
    }
    case 'object':
      return objectType(schema, ctx, owner)
    default:
      return schema['properties'] ? objectType(schema, ctx, owner) : 'unknown'
  }
}

/**
 * `Iri<Target>` when Hydra names the target class. A single IRI on a to-many Hydra property
 * (no `owl:maxCardinality: 1`) is a link to a collection, not to an item, so it stays a plain `Iri`.
 */
function iriType(ctx: Ctx, owner: string | undefined, prop: string | undefined, many: boolean) {
  ctx.usesIri = true
  const relation = owner && prop ? ctx.relations.get(owner)?.get(prop) : undefined
  const target = relation ? ctx.classTypes.get(relation.target) : undefined
  return target && (many || relation?.single) ? `Iri<${target}>` : 'Iri'
}

function objectType(schema: Schema, ctx: Ctx, owner?: string, optional = false): string {
  const body = objectBody(schema, ctx, owner, optional, '  ')
  return body ?? typeOf(schema, ctx, owner)
}

/** `{ ... }` for an object schema (merging `allOf` object parts), or `undefined` if not an object. */
function objectBody(
  schema: Schema,
  ctx: Ctx,
  owner: string | undefined,
  optional: boolean,
  indent: string,
): string | undefined {
  const merged = mergeObject(schema, ctx)
  if (!merged) return undefined
  const lines: string[] = []
  for (const [name, prop] of Object.entries<Schema>(merged.properties)) {
    const omitted = optional || !merged.required.has(name) || (ctx.output && nullable(prop))
    const mark = omitted ? '?' : ''
    const type = typeOf(prop, ctx, owner, name).replaceAll('\n', `\n${indent}`)
    lines.push(`${indent}${propName(name)}${mark}: ${type}`)
  }
  if (merged.additional) {
    lines.push(
      `${indent}[key: string]: ${merged.additional === true ? 'unknown' : typeOf(merged.additional, ctx)}`,
    )
  }
  return lines.length === 0 ? '{}' : `{\n${lines.join('\n')}\n}`
}

function nullable(schema: Schema): boolean {
  return (
    schema['nullable'] === true ||
    list(schema['type']).includes('null') ||
    list(schema['enum']).includes(null) ||
    [...list(schema['anyOf']), ...list(schema['oneOf'])].some((s) => nullable(obj(s) ?? {}))
  )
}

function mergeObject(
  schema: Schema,
  ctx: Ctx,
): { properties: Schema; required: Set<string>; additional?: Schema | true } | undefined {
  const resolved = resolve(schema, ctx) ?? {}
  const parts: Schema[] = Array.isArray(resolved['allOf'])
    ? resolved['allOf'].map((p: Schema) => resolve(p, ctx) ?? {})
    : [resolved]
  if (parts.some((p) => !(p['properties'] || p['type'] === 'object') || p['allOf']))
    return undefined
  const properties: Schema = {}
  const required = new Set<string>()
  let additional: Schema | true | undefined
  for (const part of parts) {
    Object.assign(properties, part['properties'])
    for (const name of list(part['required'])) required.add(String(name))
    const extra = part['additionalProperties']
    if (extra === true || obj(extra)) additional = extra
  }
  return additional === undefined ? { properties, required } : { properties, required, additional }
}

function filterType(param: Schema, ctx: Ctx): string {
  const schema: Schema = param['schema'] ?? {}
  const format = schema['format'] ?? schema['items']?.['format']
  let type = typeOf(schema, ctx)
  if (format === 'date-time' || format === 'date')
    type = type.replace(/\bstring\b/, 'string | Date')
  if (param['name'].endsWith('[]') && schema['type'] !== 'array') {
    type = /^[\w<>]+$/.test(type) ? `${type}[]` : `(${type})[]`
  }
  return type
}

function groupPaths(paths: Record<string, Schema>): Group[] {
  const groups = new Map<string, Group>()
  // oxlint-disable-next-line unicorn/no-array-sort -- toSorted() is ES2023; the lib is ES2022
  for (const path of Object.keys(paths).sort()) {
    const match = /^(.*)\/\{[^/}]+\}$/.exec(path)
    const base = match ? match[1] || '/' : path
    const group = groups.get(base) ?? { path: base, collection: {}, item: {} }
    if (match) {
      group.itemPath = `${base}/{id}`
      group.item = paths[path]!
    } else group.collection = paths[path]!
    groups.set(base, group)
  }
  return [...groups.values()]
}

export function generate({ openapi, hydra }: GenerateInput): string {
  const doc = obj(openapi)
  const paths = obj(doc?.['paths'])
  if (!doc || !paths) throw new TypeError('Expected an OpenAPI document with `paths`')
  const hydraDoc = obj(hydra)
  if (!hydraDoc) throw new TypeError('Expected a Hydra API documentation object')

  const ctx: Ctx = {
    schemas: (obj(obj(doc['components'])?.['schemas']) ?? {}) as Record<string, Schema>,
    relations: readRelations(hydraDoc),
    classTypes: new Map(),
    stack: [],
    usesIri: false,
    usesItem: false,
    output: false,
  }

  const typeNames = new Set(['Iri', 'Item', 'defineResource'])
  const constNames = new Set<string>()
  const resources = groupPaths(paths as Record<string, Schema>).flatMap((group) => {
    const { collection: c, item: i } = group
    const listSchema = collectionMember(response(c['get'], '200'), ctx)
    const itemSchema =
      response(i['get'], '200') ??
      response(i['patch'], '200') ??
      response(i['put'], '200', '201') ??
      response(c['post'], '201', '200') ??
      listSchema
    if (!itemSchema) return [] // shortcut: groups with no readable schema (only DELETE) are skipped
    const tag = [c['get'], c['post'], i['get'], i['patch'], i['put'], i['delete']].find(
      (op) => op?.['tags']?.[0],
    )?.['tags'][0]
    const segments = group.path.split('/').filter((s) => s && !s.startsWith('{'))
    const shortName = typeof tag === 'string' ? tag : pascal(segments.at(-1) ?? 'Resource')
    const name = unique(pascal(shortName), typeNames)
    if (!ctx.classTypes.has(shortName)) ctx.classTypes.set(shortName, name)
    const operations: Operation[] = []
    if (i['get']) operations.push('get')
    if (listSchema) operations.push('list')
    if (c['post']) operations.push('create')
    if (i['patch']) operations.push('update')
    if (i['put']) operations.push('replace')
    if (i['delete']) operations.push('delete')
    return [
      {
        ...group,
        shortName,
        name,
        constName: unique(camel(segments.join('_')), constNames),
        operations,
        itemSchema,
        listSchema: listSchema && !sameSchema(listSchema, itemSchema) ? listSchema : undefined,
        writeSchema: content(
          c['post']?.['requestBody'] ?? i['put']?.['requestBody'],
          'application/ld+json',
          'application/json',
        ),
        patchSchema: content(i['patch']?.['requestBody'], 'application/merge-patch+json'),
        filters: c['get'] ? queryParams(c['get']) : undefined,
      },
    ]
  })

  const declarations: string[] = []
  /** Declares `name` (`unique()` it unless already reserved) for a schema, unwrapping Hydra item bases. */
  const emit = (
    name: string,
    schema: Schema | undefined,
    owner: string,
    kind: 'output' | 'write' | 'patch',
  ) => {
    if (!schema) return undefined
    ctx.output = kind === 'output'
    const { fields } = unwrapItem(schema, ctx)
    const body = objectBody(fields, ctx, owner, kind === 'patch', '  ')
    declarations.push(
      body === undefined
        ? `export type ${name} = ${typeOf(fields, ctx, owner)}`
        : `export interface ${name} ${body}`,
    )
    return name
  }
  const derived = (name: string, schema: Schema | undefined) =>
    schema ? unique(name, typeNames) : ''

  const definitions: string[] = []
  for (const r of resources) {
    const types: [string, string | undefined][] = [
      ['item', emit(r.name, r.itemSchema, r.shortName, 'output')],
      ['list', emit(derived(`${r.name}List`, r.listSchema), r.listSchema, r.shortName, 'output')],
      [
        'write',
        emit(derived(`${r.name}Write`, r.writeSchema), r.writeSchema, r.shortName, 'write'),
      ],
      [
        'patch',
        emit(derived(`${r.name}Patch`, r.patchSchema), r.patchSchema, r.shortName, 'patch'),
      ],
    ]
    if (r.filters) {
      const filters = unique(`${r.name}Filters`, typeNames)
      const lines = r.filters.map((p) => `  ${propName(p['name'])}?: ${filterType(p, ctx)}`)
      declarations.push(
        `export interface ${filters} ${lines.length ? `{\n${lines.join('\n')}\n}` : '{}'}`,
      )
      types.push(['filters', filters])
    }
    types.push(['operations', r.operations.map(quote).join(' | ') || 'never'])
    const typeArg = types
      .filter(([, t]) => t)
      .map(([k, t]) => `${k}: ${t}`)
      .join('; ')
    const fields = [`path: ${quote(r.path)}`]
    if (r.itemPath) fields.push(`itemPath: ${quote(r.itemPath)}`)
    fields.push(`operations: [${r.operations.map(quote).join(', ')}]`)
    definitions.push(
      `export const ${r.constName} = defineResource<{ ${typeArg} }>({\n  ${fields.join(',\n  ')},\n})`,
    )
  }

  const typeImports = [ctx.usesIri && 'type Iri', ctx.usesItem && 'type Item'].filter(Boolean)
  return (
    [
      '// Generated by hydralis. Do not edit.',
      `import { ${['defineResource', ...typeImports].join(', ')} } from '@cigalis/hydralis'`,
      ...declarations,
      ...definitions,
      `export const resources = {\n${resources.map((r) => `  ${r.constName},\n`).join('')}} as const`,
    ].join('\n\n') + '\n'
  )
}

function queryParams(operation: Schema): Schema[] {
  const params: Schema[] = (operation['parameters'] ?? []).filter(
    (p: Schema) => p['in'] === 'query' && !PAGINATION_PARAMS.has(p['name']),
  )
  return params
}

function sameSchema(a: Schema, b: Schema): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
