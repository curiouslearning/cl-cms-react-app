import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'

import { Badge } from '@/shared/ui/badge'

const LABEL = 'Can be played offline'

interface CacheableControlProps {
  readonly engineTitle: string
  /** The engine's `cacheable` flag. */
  readonly value: boolean
  /** A save is running: the switch waits for it. */
  readonly busy?: boolean
  /** Absent for read-only viewers, who see a plain tag. */
  readonly onChange?: (cacheable: boolean) => void
}

/** Whether an engine's games may be cached on devices (spec 023, US3), next to the orientation control. */
export function CacheableControl({ engineTitle, value, busy = false, onChange }: CacheableControlProps) {
  if (!onChange) {
    return <Badge variant="outline">{value ? LABEL : 'Online only'}</Badge>
  }
  // Keep clicks and keys on the switch from toggling the surrounding <details>.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <FormControlLabel
      label={LABEL}
      onClick={stop}
      onKeyDown={stop}
      onKeyUp={stop}
      sx={{ m: 0, gap: 0.5, '& .MuiFormControlLabel-label': { typography: 'body2' } }}
      control={
        <Switch
          size="small"
          checked={value}
          disabled={busy}
          onChange={(e) => onChange(e.target.checked)}
          slotProps={{ input: { role: 'switch', 'aria-label': `${LABEL} for ${engineTitle}` } }}
        />
      }
    />
  )
}
