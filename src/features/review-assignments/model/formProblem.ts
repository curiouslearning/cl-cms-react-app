import { errorMessage, invalidFieldOf } from '@/shared/api'

/** The API's limit for a title. */
export const TITLE_MAX = 200

/** What is wrong, at the field it is about; `field` null for the whole form. */
export interface FormProblem {
  readonly field: string | null
  readonly message: string
}

/** What the API refused, at its field when the form has that field. */
export function refusalOf(error: unknown, what: string, fields: readonly string[]): FormProblem {
  const invalid = invalidFieldOf(error)
  return invalid && fields.includes(invalid.field) ? invalid : { field: null, message: `Couldn't ${what}: ${errorMessage(error)}` }
}
