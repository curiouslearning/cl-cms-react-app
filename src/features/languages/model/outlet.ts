import { useOutletContext } from 'react-router'

import type { LanguageWithCounts } from '@/shared/api'

/** What LanguagesPage hands to its nested add/edit form routes. */
export interface LanguagesOutletContext {
  readonly languages: readonly LanguageWithCounts[]
  readonly reload: () => void
}

export function useLanguagesOutlet(): LanguagesOutletContext {
  return useOutletContext<LanguagesOutletContext>()
}
