import type { GameManifestPurpose, GameManifestState } from '@/shared/api'
import type { StatusTone } from '@/shared/ui/status-tones'

/** A purpose in words, with its chip's tone. */
export function purposeLabel(purpose: GameManifestPurpose): { readonly label: string; readonly tone: StatusTone } {
  switch (purpose) {
    case 'language':
      return { label: 'Language manifest', tone: 'blue' }
    case 'study':
      return { label: 'Study', tone: 'purple' }
    case 'pilot':
      return { label: 'Pilot', tone: 'amber' }
    case 'other':
      return { label: 'Other', tone: 'grey' }
    default: {
      const exhaustive: never = purpose
      return exhaustive
    }
  }
}

/** Who changed it: an email, or "the CMS" for the manifests the CMS made itself (`system`). */
export function personText(who: string): string {
  return who === 'system' ? 'the CMS' : who
}

/** Git Issue 122 (R-55): a state in words, with its chip's tone. The word is always shown, never the colour alone. */
export function stateLabel(state: GameManifestState): { readonly label: string; readonly tone: StatusTone } {
  switch (state) {
    case 'development':
      return { label: 'Development', tone: 'grey' }
    case 'qa':
      return { label: 'QA', tone: 'amber' }
    case 'production':
      return { label: 'Production', tone: 'green' }
    default: {
      const exhaustive: never = state
      return exhaustive
    }
  }
}
