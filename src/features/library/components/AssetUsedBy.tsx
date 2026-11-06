import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { Ref } from 'react'

import type { LibraryAssetDetail } from '@/shared/api'
import { ContentText } from '@/shared/ui/content-text'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { StatusChip } from '@/shared/ui/status-chip'
import { contentHref } from '@/shared/ui/content-href'

import { PanelSection } from './PanelSection'

/**
 * Where the asset is used (spec 016, FR-018): per app, its contents (name, language, a link to the content, whether it
 * is on the active schema) and each content's references (JSON Pointer paths), or "Not used yet".
 */
export function AssetUsedBy({ asset, headingRef }: { readonly asset: LibraryAssetDetail; readonly headingRef?: Ref<HTMLHeadingElement> }) {
  return (
    <PanelSection title="Used by" {...(headingRef ? { headingRef } : {})}>
      {asset.usedBy.length === 0 ? (
        <Muted>Not used yet</Muted>
      ) : (
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.5 }}>
          {asset.usedBy.map((app) => (
            <li key={app.appId}>
              <Typography sx={{ fontWeight: 600 }}>{app.appName}</Typography>
              <Box component="ul" sx={{ m: 0, pl: 2, display: 'grid', gap: 0.75, mt: 0.5 }}>
                {app.contents.map((content) => (
                  <li key={content.contentId}>
                    <RouterLink to={contentHref(app.appId, content.contentId)}>
                      <ContentText lang={content.langCode}>{content.contentName}</ContentText>
                      {` (${content.langCode})`}
                    </RouterLink>{' '}
                    <StatusChip tone={content.active ? 'green' : 'grey'}>{content.active ? 'Active' : 'Not active'}</StatusChip>
                    <Box component="ul" sx={{ m: 0, pl: 2 }}>
                      {content.references.map((ref) => (
                        <Typography component="li" variant="body2" key={`${ref.path}:${ref.id}`} sx={{ typography: 'mono', overflowWrap: 'anywhere' }}>
                          {ref.path}
                        </Typography>
                      ))}
                    </Box>
                  </li>
                ))}
              </Box>
            </li>
          ))}
        </Box>
      )}
    </PanelSection>
  )
}
