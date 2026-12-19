import type { GameManifestState } from '@/shared/api'
import type { StatusTone } from '@/shared/ui/status-tones'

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
