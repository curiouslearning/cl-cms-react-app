import type { StatusTone } from '@/shared/ui/status-chip'

/** How a status looks (colour only; the chip's text is the config's label, so state never rests on colour alone). */
const TONES: Readonly<Record<string, StatusTone>> = { draft: 'amber', active: 'green', retired: 'grey' }

/** A status without a tone of its own (a state the API adds later) is grey, not missing. */
export function statusTone(status: string): StatusTone {
  return TONES[status] ?? 'grey'
}
