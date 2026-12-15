import { ApiError } from '@/shared/api'

/**
 * Whether the pick in the address names nothing: a 404, or the API's 400 for a slug or code that isn't a valid one (a
 * GET has no body, so its 400 is about the address). Retrying either can't succeed. As `isMissing` in the apps feature.
 */
export const isMissing = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 400)
