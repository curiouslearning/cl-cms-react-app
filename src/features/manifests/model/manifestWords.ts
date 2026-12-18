import type { GameManifestEntry, GameManifestPurpose, GameManifestSummary, ItemKind, ManifestCheck, ManifestPart, ManifestProblem } from '@/shared/api'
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

/** A part in words. */
export function partLabel(kind: ItemKind): string {
  switch (kind) {
    case 'engine':
      return 'Engine'
    case 'core':
      return 'Book'
    case 'lang':
      return 'Language pack'
    default: {
      const exhaustive: never = kind
      return exhaustive
    }
  }
}

/** Why a game can't ship, in plain words with what to do. An unknown code (the API's list is open) is named. */
export function problemText(problem: ManifestProblem, entry: Pick<GameManifestEntry, 'engine'>): string {
  switch (problem.code) {
    case 'pinned-version-missing':
      return `Its pinned ${partLabel(problem.kind).toLowerCase()} version no longer exists: pin another version`
    case 'missing-runtime':
      return problem.missing === 'engine-pack'
        ? `No engine version: upload the ${entry.engine} engine ZIP`
        : `The engine "${entry.engine}" is not set up in the CMS`
    case 'invalid-engine-settings':
      return `Engine settings need fixing: ${problem.field} ${problem.reason}`
    case 'missing-book-pack':
      return `No book version: upload the "${problem.bookSlug}" book ZIP`
    case 'missing-icon':
      return `Language pack v${String(problem.pack.version)} has no icon`
    case 'pack-not-ready':
      return `${partLabel(problem.pack.kind)} v${String(problem.pack.version)} is not ready yet: its files are still being prepared`
    case 'other':
      return `Can't be shipped (${problem.unknownCode})`
    default: {
      const exhaustive: never = problem
      return exhaustive
    }
  }
}

/** What a part shows when its pin was set but the version no longer exists (the API then answers no pin). */
export const PIN_GONE_TEXT = 'Pinned version is gone'

/** Whether the part's pinned version no longer exists: the API says so in the game's problems. */
export function pinIsGone(entry: Pick<GameManifestEntry, 'problems'>, part: Pick<ManifestPart, 'kind'>): boolean {
  return entry.problems.some((p) => p.code === 'pinned-version-missing' && p.kind === part.kind)
}

/** Whether a game ships, as a chip. */
export function shipChip(entry: Pick<GameManifestEntry, 'visible' | 'enabled'>): { readonly label: string; readonly tone: StatusTone } {
  if (entry.visible) return { label: 'Ships', tone: 'green' }
  if (!entry.enabled) return { label: 'Off', tone: 'grey' }
  return { label: 'Has problems', tone: 'red' }
}

/** What a switched-off game shows under its chip: it stays off, since this page has no on/off switch yet. */
export const SWITCHED_OFF_TEXT = "This game is switched off. It can't be switched on from this page yet."

/** A game's asset check, as a chip; null when the answer carries none. */
export function checkChip(check: ManifestCheck | null): { readonly label: string; readonly tone: StatusTone } {
  if (check === null) return { label: 'Not checked', tone: 'grey' }
  switch (check.status) {
    case 'complete':
      return { label: 'Complete', tone: 'green' }
    case 'warnings':
      return { label: 'Warnings', tone: 'amber' }
    case 'blocking':
      return { label: 'Short', tone: 'red' }
    case 'no-requirements':
      return { label: 'No requirements', tone: 'grey' }
    case 'check-failed':
      return { label: "Couldn't run", tone: 'amber' }
    default: {
      const exhaustive: never = check.status
      return exhaustive
    }
  }
}

/** How many games' checks are short or couldn't run (the cross-check notice). */
export function crossCheckCount(entries: readonly Pick<GameManifestEntry, 'check'>[]): number {
  return entries.filter((e) => e.check?.status === 'blocking' || e.check?.status === 'check-failed').length
}

/** The cross-check notice's sentence, or null when every check is fine. */
export function crossCheckText(count: number): string | null {
  if (count === 0) return null
  return count === 1
    ? "1 game needs library assets this language doesn't have, or couldn't be checked."
    : `${String(count)} games need library assets this language doesn't have, or couldn't be checked.`
}
