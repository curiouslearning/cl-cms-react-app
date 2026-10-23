import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

import type { SchemaVersionSummary } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'
import { Row } from '@/shared/ui/layout'

/** The Active and Latest badges of a version (contract v5 §8.1). */
export function VersionBadges({ version }: { readonly version: Pick<SchemaVersionSummary, 'active' | 'latest'> }) {
  return (
    <Row gap={0.5}>
      {version.active ? <Badge variant="success">Active</Badge> : null}
      {version.latest ? <Badge>Latest</Badge> : null}
    </Row>
  )
}

/** A term and its value in a facts list. */
export function Fact({ term, children }: { readonly term: string; readonly children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '12rem 1fr' }, gap: { xs: 0, sm: 1 } }}>
      <Typography component="dt" variant="body2" color="textSecondary">
        {term}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  )
}
