/**
 * Minimal decoders that narrow `unknown` JSON into typed values (Constitution I: no `any`, no unchecked casts). A
 * mismatch throws `DecodeError` naming where it happened, e.g. `$[2].user.role`. Extra fields are ignored and dropped.
 */

export class DecodeError extends Error {
  readonly path: string
  readonly expected: string

  constructor(path: string, expected: string) {
    super(`${path}: expected ${expected}`)
    this.name = 'DecodeError'
    this.path = path
    this.expected = expected
  }
}

export type Decoder<T> = (value: unknown, path: string) => T

export type Decoded<D> = D extends Decoder<infer T> ? T : never

export const string: Decoder<string> = (value, path) => {
  if (typeof value !== 'string') throw new DecodeError(path, 'a string')
  return value
}

export const number: Decoder<number> = (value, path) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new DecodeError(path, 'a number')
  return value
}

export const boolean: Decoder<boolean> = (value, path) => {
  if (typeof value !== 'boolean') throw new DecodeError(path, 'a boolean')
  return value
}

export function nullable<T>(decoder: Decoder<T>): Decoder<T | null> {
  return (value, path) => (value === null ? null : decoder(value, path))
}

export function array<T>(decoder: Decoder<T>): Decoder<T[]> {
  return (value, path) => {
    if (!Array.isArray(value)) throw new DecodeError(path, 'an array')
    return value.map((item: unknown, i) => decoder(item, `${path}[${String(i)}]`))
  }
}

/** One of a fixed set of strings (a string-literal union). */
export function oneOf<const T extends string>(values: readonly T[]): Decoder<T> {
  return (value, path) => {
    const match = values.find((v) => v === value)
    if (match === undefined) throw new DecodeError(path, `one of ${values.join(', ')}`)
    return match
  }
}

/**
 * A string that is one of `values`, with an unknown **string** normalized to `fallback` (spec 001's rule for roles,
 * orientations and channels). A missing value or another type still fails: that is a malformed answer (FR-006).
 */
export function knownOr<const T extends string, const F extends T>(values: readonly T[], fallback: F): Decoder<T> {
  return (value, path) => {
    const text = string(value, path)
    return values.find((v) => v === text) ?? fallback
  }
}

/** Uses `fallback` instead of failing, for any decode failure. Use sparingly: prefer `knownOr`. */
export function orElse<T, F>(decoder: Decoder<T>, fallback: F): Decoder<T | F> {
  return (value, path) => {
    try {
      return decoder(value, path)
    } catch (error) {
      if (error instanceof DecodeError) return fallback
      throw error
    }
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

type Shape = Record<string, Decoder<unknown>>

/** An object with exactly the listed fields (others are dropped). */
export function object<S extends Shape>(shape: S): Decoder<{ readonly [K in keyof S]: Decoded<S[K]> }> {
  return (value, path) => {
    if (!isRecord(value)) throw new DecodeError(path, 'an object')
    const out: Record<string, unknown> = {}
    for (const [key, decoder] of Object.entries(shape)) {
      out[key] = decoder(value[key], `${path}.${key}`)
    }
    // Justified cast: every key of `shape` was just decoded by its own decoder, so `out` has exactly this type.
    return out as { readonly [K in keyof S]: Decoded<S[K]> }
  }
}

/** Runs a decoder on a whole document; paths start at `$`. */
export function decode<T>(decoder: Decoder<T>, value: unknown): T {
  return decoder(value, '$')
}
