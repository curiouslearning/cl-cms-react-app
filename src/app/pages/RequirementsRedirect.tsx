import { Navigate, useSearchParams } from 'react-router'

/** The parameters an old Asset requirements link may carry; the activity library reads the same names. */
const KEPT = ['engine', 'book', 'language'] as const

/**
 * An old `/inventory/requirements` link (the Asset requirements page, retired by Git Issue #75): opens the activity
 * library at the same game, book and language. The old URL is replaced in history. It imports nothing from a feature,
 * so the requirements and activity library code stay in their own chunks.
 */
export function RequirementsRedirect() {
  const [search] = useSearchParams()
  const query = new URLSearchParams()
  for (const key of KEPT) {
    const value = search.get(key)
    if (value) query.set(key, value)
  }
  const rest = query.toString()
  return <Navigate to={rest ? `/activity-library?${rest}` : '/activity-library'} replace />
}
