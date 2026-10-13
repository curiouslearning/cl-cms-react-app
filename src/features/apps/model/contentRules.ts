import type { ValidationIssue } from '@/shared/api'

export const CONTENT_NAME_MAX = 100

/** Why a content name can't be saved, or `null` when it can (it is trimmed). */
export function contentNameProblem(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Name is required.'
  if (trimmed.length > CONTENT_NAME_MAX) return `Name must be at most ${String(CONTENT_NAME_MAX)} characters.`
  return null
}

export type ParsedDocument = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly problem: string }

/** The document typed in the JSON editor, or the parser's reason it isn't JSON (US4 scenario 9). */
export function parseDocument(text: string): ParsedDocument {
  try {
    const value: unknown = JSON.parse(text)
    return { ok: true, value }
  } catch (error) {
    return { ok: false, problem: `The document isn't valid JSON: ${error instanceof Error ? error.message : String(error)}` }
  }
}

/** One problem as a `path: message` line; the root (`''` or `/`) is `(document)`. */
export function formatIssue(issue: ValidationIssue): string {
  const where = issue.path === '' || issue.path === '/' ? '(document)' : issue.path
  return `${where}: ${issue.message}`
}
