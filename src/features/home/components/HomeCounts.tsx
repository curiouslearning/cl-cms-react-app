import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import { Link } from 'react-router'

import type { CountCard } from '../model/homeWords'

/**
 * The four counts (Git Issue 111, US2): a list of cards, each named by its link. The link covers the whole card, so the
 * card opens the page, while its accessible name stays the short label.
 */
export function HomeCounts({ cards }: { readonly cards: readonly CountCard[] }) {
  const id = useId()
  return (
    <Box
      component="ul"
      aria-label="Counts"
      sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 2, listStyle: 'none', m: 0, mb: 2, p: 0 }}
    >
      {cards.map((card, index) => (
        <Paper
          key={card.label}
          component="li"
          variant="outlined"
          sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 0.5, p: '16px 20px', '&:hover': { borderColor: 'primary.main' } }}
        >
          <Typography
            component={Link}
            to={card.to}
            // The number and its note describe the link, so a screen reader announces the count with its label.
            aria-describedby={`${id}-value-${String(index)} ${id}-note-${String(index)}`}
            variant="body2"
            sx={{
              color: 'text.secondary',
              fontWeight: 600,
              textDecoration: 'none',
              '&:hover, &:focus-visible': { color: 'primary.main', textDecoration: 'underline' },
              '&::after': { content: '""', position: 'absolute', inset: 0, borderRadius: 'inherit' },
            }}
          >
            {card.label}
          </Typography>
          {/* The heading face (the h2 variant) at a larger size, but a paragraph: a number is not a heading. */}
          <Typography id={`${id}-value-${String(index)}`} component="p" variant="h2" sx={{ fontSize: '2rem', lineHeight: 1.2, color: 'text.primary' }}>
            {card.value}
          </Typography>
          <Typography id={`${id}-note-${String(index)}`} variant="caption" sx={{ color: 'text.secondary' }}>
            {card.note}
          </Typography>
        </Paper>
      ))}
    </Box>
  )
}
