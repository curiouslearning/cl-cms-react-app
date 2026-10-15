import type { ReactNode } from 'react'

import { errorMessage, type Language } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadState } from '@/shared/ui/page'

import { useCurrentLanguage } from './current-language-context'

/**
 * Renders `children` for the chosen language (spec 007), or what stands in for it: the loading state, the reason
 * the languages couldn't load, or a pointer to the Languages section when there are none.
 */
export function RequireLanguage({ children }: { readonly children: (language: Language) => ReactNode }) {
  const current = useCurrentLanguage()
  switch (current.status) {
    case 'loading':
      return <LoadState />
    case 'error':
      return <LoadState error={`Couldn't load the languages: ${errorMessage(current.error)}`} />
    case 'ready':
      if (!current.language) {
        return (
          <Card aria-labelledby="no-language-title">
            <CardTitle id="no-language-title">No languages yet</CardTitle>
            <Muted>Graphemes and words belong to a language. Add a language first.</Muted>
            <RouterLink to="/languages">Go to Languages</RouterLink>
          </Card>
        )
      }
      return <>{children(current.language)}</>
    default: {
      const exhaustive: never = current
      return exhaustive
    }
  }
}
