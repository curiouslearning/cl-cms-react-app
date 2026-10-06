import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { RouterLink } from '@/shared/ui/link'

export function NotFoundPage() {
  return (
    <Stack component="section" sx={{ alignItems: 'flex-start', gap: 1 }}>
      <Typography component="h1" variant="h6" sx={{ fontWeight: 600 }}>
        Page not found
      </Typography>
      <Typography variant="body2" color="text.secondary">
        There is no CMS page at this address.
      </Typography>
      <RouterLink to="/">Go to the CMS home</RouterLink>
    </Stack>
  )
}
