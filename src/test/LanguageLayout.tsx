import { Outlet } from 'react-router'

import { CurrentLanguageProvider, LanguageSelector } from '@/features/current-language'

/** The part of the signed-in shell a language-scoped section needs: the provider and the header's picker. */
export function LanguageLayout({ picker = true }: { readonly picker?: boolean }) {
  return (
    <CurrentLanguageProvider>
      {picker ? <LanguageSelector /> : null}
      <Outlet />
    </CurrentLanguageProvider>
  )
}
