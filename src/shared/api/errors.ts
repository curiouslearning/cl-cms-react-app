/** A failed API call. `message` is the server's error text, suitable to show to the user. */
export class ApiError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** The session ended (HTTP 401). Handled centrally by `ApiProvider`; pages don't catch it themselves. */
export class SessionExpiredError extends ApiError {
  constructor(message = 'Your session has expired. Sign in again to continue.') {
    super(message, 401)
    this.name = 'SessionExpiredError'
  }
}

/** Thrown by API methods that an implementation does not provide yet. */
export class NotImplementedError extends ApiError {
  constructor(operation: string) {
    super(`${operation} is not implemented yet`)
    this.name = 'NotImplementedError'
  }
}

/** A user-facing message for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return 'Something went wrong'
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}
