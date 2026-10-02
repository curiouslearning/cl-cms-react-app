import { describeRouteError, isChunkLoadError } from './routeError'

describe('describeRouteError (US2)', () => {
  it.each([
    ['Chromium', new TypeError('Failed to fetch dynamically imported module: https://cms.example/assets/inventory-a3Z.js')],
    ['Firefox', new TypeError('error loading dynamically imported module: https://cms.example/assets/inventory-a3Z.js')],
    ['Safari', new TypeError('Importing a module script failed.')],
    ['Vite CSS preload', new Error('Unable to preload CSS for /assets/index.css')],
    ['a webpack-style chunk', new Error('Loading chunk 42 failed.')],
  ])('recognises a failed code download from %s', (_, error) => {
    expect(isChunkLoadError(error)).toBe(true)
    expect(describeRouteError(error)).toEqual({ kind: 'chunk' })
  })

  it('recognises an error named ChunkLoadError', () => {
    const error = new Error('whatever')
    error.name = 'ChunkLoadError'
    expect(isChunkLoadError(error)).toBe(true)
  })

  it('treats any other error as a render failure with its message', () => {
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false)
    expect(describeRouteError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toEqual({
      kind: 'render',
      message: "Cannot read properties of undefined (reading 'map')",
    })
  })

  it('describes a router error response by its status', () => {
    const response = { status: 404, statusText: 'Not Found', internal: true, data: null }
    expect(describeRouteError(response)).toEqual({ kind: 'render', message: '404 Not Found' })
  })

  it('falls back to a generic message for values that are not errors', () => {
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false)
    expect(describeRouteError(undefined)).toEqual({ kind: 'render', message: 'Something went wrong' })
    expect(describeRouteError('oops')).toEqual({ kind: 'render', message: 'Something went wrong' })
    expect(describeRouteError({ message: 'not an Error' })).toEqual({ kind: 'render', message: 'Something went wrong' })
  })
})
