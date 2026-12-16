import { describe, expect, test } from 'vitest'

import {
  HttpError,
  NetworkError,
  TimeoutError,
  ValidationError,
  createHttpError,
  isHttpError,
  isHydralisError,
  isTimeoutError,
  isValidationError,
} from './errors'

const base = { method: 'POST', url: 'https://api.test/books', headers: new Headers() }

describe('createHttpError', () => {
  test('parses a JSON-LD validation error with violations', () => {
    const error = createHttpError({
      ...base,
      status: 422,
      body: {
        '@context': '/contexts/ConstraintViolation',
        '@type': 'ConstraintViolation',
        title: 'An error occurred',
        description: 'title: This value should not be blank.',
        violations: [
          { propertyPath: 'title', message: 'This value should not be blank.', code: 'c1051bb4' },
          { propertyPath: 'items[0].name', message: 'Too short.' },
          { propertyPath: 'title', message: 'Too short.' },
          { propertyPath: '', message: 'Global.' },
        ],
      },
    })
    expect(error).toBeInstanceOf(ValidationError)
    expect(isValidationError(error)).toBe(true)
    if (!isValidationError(error)) return
    expect(error.violations).toHaveLength(4)
    const byField = error.violationsByField()
    expect(byField['title']).toHaveLength(2)
    expect(byField['items[0].name']?.[0]?.message).toBe('Too short.')
    expect(byField['']).toHaveLength(1)
    expect(error.message).toBe(
      'POST https://api.test/books failed with 422: title: This value should not be blank.',
    )
  })

  test('accepts hydra-prefixed keys and plain JSON problems', () => {
    const prefixed = createHttpError({
      ...base,
      status: 400,
      body: {
        '@type': 'hydra:Error',
        'hydra:title': 'An error occurred',
        'hydra:description': 'Bad input',
      },
    })
    expect(prefixed.problem?.description).toBe('Bad input')
    const plain = createHttpError({
      ...base,
      status: 404,
      body: { title: 'Not Found', detail: 'Not Found', status: 404 },
    })
    expect(plain.problem?.detail).toBe('Not Found')
    expect(plain).not.toBeInstanceOf(ValidationError)
  })

  test('keeps raw text for non-JSON bodies, and handles empty ones', () => {
    const html = createHttpError({
      ...base,
      status: 502,
      statusText: 'Bad Gateway',
      body: '<html>502</html>',
    })
    expect(html).toBeInstanceOf(HttpError)
    expect(html.body).toBe('<html>502</html>')
    expect(html.problem).toBeUndefined()
    expect(html.message).toBe('POST https://api.test/books failed with 502: Bad Gateway')
    const empty = createHttpError({ ...base, status: 500, body: undefined })
    expect(empty.message).toBe('POST https://api.test/books failed with 500')
  })

  test('a 422 without violations is a plain HttpError', () => {
    expect(createHttpError({ ...base, status: 422, body: { title: 'x' } })).not.toBeInstanceOf(
      ValidationError,
    )
  })
})

describe('guards', () => {
  test('recognize errors by name', () => {
    expect(isHydralisError(new NetworkError('down'))).toBe(true)
    expect(isTimeoutError(new TimeoutError(10))).toBe(true)
    expect(isHttpError(new TimeoutError(10))).toBe(false)
    expect(isHydralisError(new Error('x'))).toBe(false)
    const foreign = Object.assign(new Error('x'), { name: 'ValidationError' })
    expect(isValidationError(foreign)).toBe(true)
  })
})
