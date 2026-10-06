import { ORIENTATIONS, type Orientation } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'
import { NativeSelect } from '@/shared/ui/native-select'

interface OrientationControlProps {
  readonly engineTitle: string
  readonly value: Orientation
  /** Absent for read-only viewers, who see a plain tag. */
  readonly onChange?: (orientation: Orientation) => void
}

/** The per-engine screen orientation, shown at the top of the engine's content (US3 scenario 8). */
export function OrientationControl({ engineTitle, value, onChange }: OrientationControlProps) {
  if (!onChange) {
    return <Badge variant="outline">{value}</Badge>
  }
  // Keep clicks and keys on the select from toggling the surrounding <details>.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <NativeSelect
      aria-label={`Screen orientation for ${engineTitle}`}
      title="Screen orientation"
      compact
      value={value}
      onClick={stop}
      onKeyDown={stop}
      onKeyUp={stop}
      onChange={(e) => {
        const next = ORIENTATIONS.find((o) => o === e.target.value)
        if (next) onChange(next)
      }}
    >
      {ORIENTATIONS.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </NativeSelect>
  )
}
