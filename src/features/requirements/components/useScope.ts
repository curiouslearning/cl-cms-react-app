import { useParams, useSearchParams } from 'react-router'

import type { RequirementScope } from '@/shared/api'

/** The engine (path) and book (`?book=`) a builder or versions page is about. */
export function useScope(): RequirementScope {
  const { engine = '' } = useParams()
  const [search] = useSearchParams()
  return { engineSlug: engine, coreSlug: search.get('book') || null }
}
