import type { ReactNode } from 'react'

import { RequireLanguage } from '@/features/current-language'
import type { Language, Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderSection } from '@/test/renderSection'

/** Renders a form for the chosen language inside the app providers (a test helper for the library's forms and dialogs). */
export function renderForm(form: (language: Language, editable: boolean) => ReactNode, { role = 'user', mock = createMockApi({ signedInAs: role }), language }: { role?: Role; mock?: ReturnType<typeof createMockApi>; language?: string } = {}) {
  return renderSection(
    [{ path: '/host', element: <RequireLanguage>{(l) => form(l, role !== 'contributor')}</RequireLanguage> }],
    { url: '/host', role, mock, ...(language ? { language } : {}) },
  )
}
