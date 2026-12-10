import Box from '@mui/material/Box'

import { ContentText } from '@/shared/ui/content-text'

/** A UI text as the app shows it: spaces at the start or end are part of it (" of {goal} minutes"), so they are kept. */
export function ExactText({ lang, text }: { readonly lang: string; readonly text: string }) {
  return (
    <Box component="span" sx={{ whiteSpace: 'pre-wrap' }}>
      <ContentText lang={lang}>{text}</ContentText>
    </Box>
  )
}
