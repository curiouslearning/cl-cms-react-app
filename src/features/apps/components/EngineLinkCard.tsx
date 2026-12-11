import Typography from '@mui/material/Typography'
import { useId } from 'react'

import { isAdmin, useCurrentUser } from '@/features/auth'
import type { App } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'

/** The app's engine link (spec 053): which engine's gameplay data schema the app holds (API spec 040). */
export function EngineLinkCard({ app }: { readonly app: App }) {
  const user = useCurrentUser()
  const id = useId()
  const admin = isAdmin(user.role)

  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Engine</CardTitle>
      {app.engineSlug === null ? (
        <>
          <Typography variant="body2">This app is not linked to an engine.</Typography>
          <Muted>{admin ? 'Link it to the engine whose gameplay data it describes.' : 'An admin links it to its engine.'}</Muted>
        </>
      ) : (
        <Typography variant="body2">
          This app&apos;s active schema version is the gameplay data schema of the engine &quot;{app.engineSlug}&quot;.
        </Typography>
      )}
    </Card>
  )
}
