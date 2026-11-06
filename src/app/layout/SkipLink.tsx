import Box from '@mui/material/Box'
import type { MouseEvent } from 'react'

/**
 * "Skip to content" (WCAG 2.4.1): the first focusable element of the page. Off screen until it has focus; it moves focus
 * to `main#main-content` (focusable with `tabIndex={-1}`) instead of relying on the address-bar hash.
 */
export function SkipLink() {
  const skip = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    document.getElementById('main-content')?.focus()
  }
  return (
    <Box
      component="a"
      href="#main-content"
      onClick={skip}
      sx={(theme) => ({
        position: 'absolute',
        left: '-9999px',
        top: 12,
        zIndex: theme.zIndex.tooltip,
        px: 2,
        py: 1,
        borderRadius: '8px',
        bgcolor: 'background.paper',
        color: 'primary.main',
        border: 1,
        borderColor: 'divider',
        fontWeight: 600,
        '&:focus, &:focus-visible': { left: '12px' },
      })}
    >
      Skip to content
    </Box>
  )
}
