import { ApiError, errorMessage, isNotFound, NetworkError, NotImplementedError, SessionExpiredError } from './errors'

describe('API errors', () => {
  it('keeps the server message and status on ApiError', () => {
    const error = new ApiError('Language not found', 404)
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Language not found')
    expect(error.status).toBe(404)
  })

  it('keeps the request id of a failure when the server sent one', () => {
    expect(new ApiError('Boom', 500, { requestId: 'req-1' }).requestId).toBe('req-1')
    expect(new ApiError('Boom', 500).requestId).toBeNull()
    expect(new ApiError('Busy', 409, { retryAfter: 2 }).retryAfter).toBe(2)
    expect(new ApiError('Busy', 409).retryAfter).toBeNull()
  })

  it('keeps the problems the server listed, none by default (spec 008)', () => {
    const issues = [{ path: '/Levels/0', message: 'must be object' }]
    expect(new ApiError('Invalid', 422, { issues }).issues).toEqual(issues)
    expect(new ApiError('Boom', 500).issues).toEqual([])
  })

  it('treats a session expiry as a 401 ApiError', () => {
    const error = new SessionExpiredError()
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(401)
  })

  it('names the operation that is not implemented', () => {
    expect(new NotImplementedError('languages.list').message).toBe('languages.list is not implemented yet')
  })

  it('reports an unreachable server as a NetworkError without a status (FR-003)', () => {
    const cause = new TypeError('Failed to fetch')
    const error = new NetworkError(undefined, { cause })
    expect(error).toBeInstanceOf(ApiError)
    expect(error).not.toBeInstanceOf(SessionExpiredError)
    expect(error.name).toBe('NetworkError')
    expect(error.status).toBeNull()
    expect(error.message).toBe("Can't reach the CMS server. Check your connection and try again.")
    expect(error.cause).toBe(cause)
    expect(new NetworkError('Offline').message).toBe('Offline')
  })

  it('derives a user-facing message from anything thrown', () => {
    expect(errorMessage(new ApiError('Boom'))).toBe('Boom')
    expect(errorMessage('plain text')).toBe('plain text')
    expect(errorMessage(undefined)).toBe('Something went wrong')
  })

  it('recognises not-found errors', () => {
    expect(isNotFound(new ApiError('x', 404))).toBe(true)
    expect(isNotFound(new ApiError('x', 400))).toBe(false)
    expect(isNotFound(new Error('x'))).toBe(false)
  })
})
