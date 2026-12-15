import { Navigate, useSearchParams } from 'react-router'

/** The parameters an old Asset requirements link may carry; the activity library reads the same names. */
const KEPT = ['engine', 'book', 'language'] as const

/**
 * An old `/inventory/requirements` link (the Asset requirements page, retired by Git Issue #75), replaced in history:
 * with a game, the activity library at the same game, book and language (so on the language's check); with a language
 * but no game, Language assets for that language (there is no game to check against). It imports nothing from a
 * feature, so the requirements and activity library code stay in their own chunks.
 */
export function RequirementsRedirect() {
  const [search] = useSearchParams()
  const engine = search.get('engine')
  const language = search.get('language')
  if (!engine && language) {
    return <Navigate to={`/inventory/requirements/language-assets?${new URLSearchParams({ language }).toString()}`} replace />
  }
  const query = new URLSearchParams()
  for (const key of KEPT) {
    const value = search.get(key)
    if (value) query.set(key, value)
  }
  const rest = query.toString()
  return <Navigate to={rest ? `/activity-library?${rest}` : '/activity-library'} replace />
}
