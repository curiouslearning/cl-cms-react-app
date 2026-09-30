import { ApiError, errorMessage, isNotFound, NotImplementedError, SessionExpiredError } from './errors'

describe('API errors', () => {
  it('keeps the server message and status on ApiError', () => {
    const error = new ApiError('Language not found', 404)
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Language not found')
    expect(error.status).toBe(404)
  })

  it('treats a session expiry as a 401 ApiError', () => {
    const error = new SessionExpiredError()
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(401)
  })

  it('names the operation that is not implemented', () => {
    expect(new NotImplementedError('languages.list').message).toBe('languages.list is not implemented yet')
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
