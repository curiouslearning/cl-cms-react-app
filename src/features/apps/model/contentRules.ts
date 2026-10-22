import type { ValidationIssue } from '@/shared/api'

import { issueText } from './referenceIssues'

export { issueText }

export const CONTENT_NAME_MAX = 100

/** Why a content name can't be saved, or `null` when it can (it is trimmed). */
export function contentNameProblem(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Name is required.'
  if (trimmed.length > CONTENT_NAME_MAX) return `Name must be at most ${String(CONTENT_NAME_MAX)} characters.`
  return null
}

/** One problem as a `path: message` line; the root (`''` or `/`) is `(document)`. */
export function formatIssue(issue: ValidationIssue): string {
  const where = issue.path === '' || issue.path === '/' ? '(document)' : issue.path
  return `${where}: ${issueText(issue)}`
}

