import type { GameManifestPurpose, GameManifestSummary } from '@/shared/api'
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

/** "<shipping> of <games> ship", or that it has none, then how many have problems. */
export function gamesText(summary: Pick<GameManifestSummary, 'entryCount' | 'visibleCount' | 'problemCount'>): string {
  if (summary.entryCount === 0) return 'No games'
  const ship = `${String(summary.visibleCount)} of ${String(summary.entryCount)} ship`
  return summary.problemCount === 0 ? ship : `${ship} · ${String(summary.problemCount)} with problems`
}

/** Who changed it: an email, or "the CMS" for the manifests the CMS made itself (`system`). */
export function personText(who: string): string {
  return who === 'system' ? 'the CMS' : who
}
