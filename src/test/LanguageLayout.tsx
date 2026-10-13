import { Outlet } from 'react-router'

import { CurrentLanguageProvider, LanguageSelector } from '@/features/current-language'

/** The part of the signed-in shell a language-scoped section needs: the provider and the header's picker. */
export function LanguageLayout() {
  return (
    <CurrentLanguageProvider>
      <LanguageSelector />
      <Outlet />
    </CurrentLanguageProvider>
  )
}
