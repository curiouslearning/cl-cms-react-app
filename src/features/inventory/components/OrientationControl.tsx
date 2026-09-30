import { ORIENTATIONS, type Orientation } from '@/shared/api'
import { NativeSelect } from '@/shared/ui/native-select'

interface OrientationControlProps {
  readonly engineTitle: string
  readonly value: Orientation
  /** Absent for read-only viewers, who see a plain tag. */
  readonly onChange?: (orientation: Orientation) => void
}

/** The per-engine screen orientation, shown in the engine's summary line (US3 scenario 8). */
export function OrientationControl({ engineTitle, value, onChange }: OrientationControlProps) {
  if (!onChange) {
    return <span className="text-muted-foreground rounded-md border px-1.5 py-0.5 text-xs">{value}</span>
  }
  // Keep clicks and keys on the select from toggling the surrounding <details>.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <NativeSelect
      aria-label={`Screen orientation for ${engineTitle}`}
      title="Screen orientation"
      className="h-7 w-auto px-1.5 text-xs"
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
