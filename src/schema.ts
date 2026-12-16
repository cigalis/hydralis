import { HydralisError } from './errors'

/**
 * The Standard Schema interface (https://standardschema.dev), implemented by Zod, Valibot, ArkType
 * and others. Copied here as the spec recommends, so no dependency is needed.
 */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (
      value: unknown,
    ) => StandardSchemaV1.Result<Output> | Promise<StandardSchemaV1.Result<Output>>
    readonly types?: { readonly input: Input; readonly output: Output } | undefined
  }
}

// oxlint-disable-next-line typescript/no-namespace -- mirrors the Standard Schema spec
export declare namespace StandardSchemaV1 {
  type Result<Output> =
    | { readonly value: Output; readonly issues?: undefined }
    | { readonly issues: readonly Issue[] }
  interface Issue {
    readonly message: string
    readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined
  }
}

/** A request body or a response failed its schema. */
export class SchemaError extends HydralisError {
  override name = 'SchemaError'
  constructor(
    readonly target: 'request' | 'response',
    readonly issues: readonly StandardSchemaV1.Issue[],
  ) {
    super(`Invalid ${target}: ${issues.map(formatIssue).join('; ')}`)
  }
}

export const isSchemaError = (e: unknown): e is SchemaError =>
  e instanceof Error && e.name === 'SchemaError'

const JSONLD_KEYS = ['@context', '@id', '@type'] as const

/**
 * Validates `value` and returns the schema's output. JSON-LD keys of the input are kept, so strict
 * object schemas that strip unknown keys do not lose `@id`.
 */
export async function parseWith(
  schema: StandardSchemaV1 | undefined,
  value: unknown,
  target: 'request' | 'response',
): Promise<unknown> {
  if (schema === undefined) return value
  const result = await schema['~standard'].validate(value)
  if (result.issues) throw new SchemaError(target, result.issues)
  const out = result.value
  if (!isObject(value) || !isObject(out)) return out
  for (const key of JSONLD_KEYS) if (key in value && !(key in out)) out[key] = value[key]
  return out
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function formatIssue(issue: StandardSchemaV1.Issue): string {
  const path = issue.path?.map((p) => String(typeof p === 'object' ? p.key : p)).join('.')
  return path ? `${path}: ${issue.message}` : issue.message
}
