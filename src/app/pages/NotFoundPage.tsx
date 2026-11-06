import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { PageHeader } from '@/shared/ui/page'
import { RouterLink } from '@/shared/ui/link'

export function NotFoundPage() {
  return (
    <Stack component="section" sx={{ alignItems: 'flex-start', gap: 1 }}>
      <PageHeader title="Not found" />
      <Typography variant="body2" color="textSecondary">
        There is no CMS page at this address.
      </Typography>
      <RouterLink to="/">Go to the CMS home</RouterLink>
    </Stack>
  )
}
