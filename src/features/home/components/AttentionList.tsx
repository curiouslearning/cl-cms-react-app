import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { SectionCard } from '@/shared/ui/section-card'
import { StatusChip } from '@/shared/ui/status-chip'

import type { AttentionItem } from '../model/homeWords'

/** "Needs attention" (Git Issue 111, US1): each item with its tag, what is wrong, and a link to the page that fixes it. */
export function AttentionList({ items }: { readonly items: readonly AttentionItem[] }) {
  return (
    <SectionCard title="Needs attention">
      {items.length === 0 ? (
        <Muted>Nothing needs attention right now.</Muted>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {items.map((item) => (
            <Box
              component="li"
              key={item.key}
              sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5, py: 1.5, '& + &': { borderTop: 1, borderColor: 'divider' } }}
            >
              <StatusChip tone={item.tone}>{item.tag}</StatusChip>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {item.title}
              </Typography>
              {item.lines.map((line, index) => (
                // Two problems may read the same (two packs of one kind and version), so the place is in the key.
                <Typography key={`${String(index)}:${line}`} variant="body2" sx={{ color: 'text.secondary' }}>
                  {line}
                </Typography>
              ))}
              <RouterLink to={item.link.to} aria-label={item.link.name}>
                {item.link.text}
              </RouterLink>
            </Box>
          ))}
        </Box>
      )}
    </SectionCard>
  )
}
