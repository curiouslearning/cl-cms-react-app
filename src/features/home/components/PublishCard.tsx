import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { RouterLink } from '@/shared/ui/link'
import { LocalTime } from '@/shared/ui/local-time'
import { SectionCard } from '@/shared/ui/section-card'

import type { PublishWords } from '../model/homeWords'

const NEXT_SX = {
  info: { bgcolor: 'selectedRow', color: 'text.primary' },
  muted: { bgcolor: 'action.hover', color: 'text.secondary' },
  error: { border: 1, borderColor: 'error.main', color: 'error.main' },
} as const

/** The Publish card (Git Issue 111, US3): what is live, a publish under way, and what a publish now would do. */
export function PublishCard({ words }: { readonly words: PublishWords }) {
  const { live, running, next } = words
  return (
    <SectionCard title="Publish" action={<RouterLink to="/publish">See the preview</RouterLink>}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {live ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Live now
            </Typography>
            <Typography component="p" variant="h3">
              {live.title}
            </Typography>
            {live.rollback ? <Typography variant="body2">{live.rollback}</Typography> : null}
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Published{' '}
              {live.publishedAt ? (
                <>
                  <LocalTime value={live.publishedAt} />{' '}
                </>
              ) : (
                "(the time wasn't recorded) "
              )}
              by {live.by}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {live.size}
            </Typography>
          </Box>
        ) : (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Nothing is live yet: no revision has been published.
          </Typography>
        )}
        {running ? (
          <Typography variant="body2">
            {running.text} at <LocalTime value={running.startedAt} />.
          </Typography>
        ) : null}
        <Box sx={{ ...NEXT_SX[next.tone], borderRadius: 1, px: 1.5, py: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {next.lines.map((line) => (
            <Typography key={line} variant="body2" sx={{ color: 'inherit', fontWeight: next.tone === 'info' && line === next.lines[0] ? 600 : 400 }}>
              {line}
            </Typography>
          ))}
        </Box>
      </Box>
    </SectionCard>
  )
}
