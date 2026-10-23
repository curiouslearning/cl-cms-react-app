import type { ValidationIssue } from '@/shared/api'

/** Plain words for the reference codes of a `CONTENT_INVALID` (spec 013, US5 scenario 6; contract §6.5). */
const REFERENCE_CODES: Readonly<Record<string, string>> = {
  REFERENCE_NOT_FOUND: 'The chosen item no longer exists in the CMS. Choose another.',
  REFERENCE_WRONG_LANGUAGE: 'The chosen item belongs to another language. Choose one of the content’s language.',
}

/** What a problem says on its field: the code explained when it is a reference problem, else the server's message. */
export function issueText(issue: ValidationIssue): string {
  const explained = issue.code === undefined ? undefined : REFERENCE_CODES[issue.code]
  return explained === undefined ? issue.message : `${explained} (${issue.message})`
}
