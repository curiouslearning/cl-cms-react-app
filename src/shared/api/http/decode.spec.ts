import { array, boolean, decode, DecodeError, knownOr, nullable, number, object, oneOf, orElse, string } from './decode'

describe('decoders', () => {
  it('accepts values of the right type', () => {
    expect(decode(string, 'a')).toBe('a')
    expect(decode(number, 2)).toBe(2)
    expect(decode(boolean, false)).toBe(false)
    expect(decode(nullable(string), null)).toBeNull()
    expect(decode(array(number), [1, 2])).toEqual([1, 2])
    expect(decode(oneOf(['portrait', 'landscape']), 'landscape')).toBe('landscape')
  })

  it.each([
    ['a string', string, 1],
    ['a number', number, '1'],
    ['a number', number, Number.NaN],
    ['a boolean', boolean, 'true'],
    ['an array', array(string), {}],
    ['one of a, b', oneOf(['a', 'b']), 'c'],
    ['an object', object({}), []],
    ['an object', object({}), null],
  ])('rejects what is not %s', (expected, decoder, value) => {
    expect(() => decode(decoder, value)).toThrow(new DecodeError('$', expected))
  })

  it('decodes objects field by field, dropping extra fields', () => {
    const user = object({ email: string, role: oneOf(['admin', 'user']), picture: nullable(string) })
    expect(decode(user, { email: 'a@b.org', role: 'admin', picture: null, extra: 1 })).toEqual({
      email: 'a@b.org',
      role: 'admin',
      picture: null,
    })
  })

  it('names the path of a nested mismatch', () => {
    const list = array(object({ user: object({ role: oneOf(['admin']) }) }))
    try {
      decode(list, [{ user: { role: 'admin' } }, { user: { role: 'boss' } }])
      throw new Error('expected a DecodeError')
    } catch (error) {
      expect(error).toBeInstanceOf(DecodeError)
      expect(error).toMatchObject({ path: '$[1].user.role', message: '$[1].user.role: expected one of admin' })
    }
  })

  it('treats a missing field as undefined, which fails unless the decoder allows it', () => {
    expect(() => decode(object({ name: string }), {})).toThrow('$.name: expected a string')
  })

  it('falls back for open-ended values instead of failing', () => {
    const userType = orElse(nullable(oneOf(['child', 'parent', 'both'])), null)
    expect(decode(userType, 'parent')).toBe('parent')
    expect(decode(userType, 'teacher')).toBeNull()
    expect(decode(userType, 42)).toBeNull()
  })

  it('normalizes unknown strings only: a missing value or another type is a malformed answer (FR-006)', () => {
    const orientation = knownOr(['portrait', 'landscape', 'auto'], 'portrait')
    expect(decode(orientation, 'landscape')).toBe('landscape')
    expect(decode(orientation, 'diagonal')).toBe('portrait')
    expect(() => decode(orientation, undefined)).toThrow(new DecodeError('$', 'a string'))
    expect(() => decode(orientation, 7)).toThrow(new DecodeError('$', 'a string'))
    expect(() => decode(orientation, null)).toThrow(new DecodeError('$', 'a string'))
  })

  it('does not swallow errors other than decode errors in a fallback', () => {
    const boom = orElse((): string => {
      throw new TypeError('boom')
    }, null)
    expect(() => decode(boom, 'x')).toThrow('boom')
  })
})
