import { ApiError, errorMessage, type GameManifestEntry, type GameManifestPurpose, type GameManifestState } from '@/shared/api'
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

/** What a confirmation asks: its title, what will happen, and the confirming button. */
export interface StateChangeConfirm {
  readonly title: string
  readonly description: string
  readonly confirmLabel: string
}

type Named = { readonly name: string; readonly purpose: GameManifestPurpose }

/** Git Issue 122: the confirmation of "Promote to QA". Only a language manifest is published (R-32). */
export function promoteConfirm(manifest: Named, language: string): StateChangeConfirm {
  const after =
    manifest.purpose === 'language' ? `The next Publish ships it to ${language}'s apps once the language is Active, and makes it Production.` : 'It is not published.'
  return {
    title: `Promote ${manifest.name} to QA?`,
    description: `Its games that ship must pass their asset check. In QA it can't be changed, and it is ready for QA testing. ${after}`,
    confirmLabel: 'Promote to QA',
  }
}

/** Git Issue 122: the confirmation of "Move back to Development". */
export function moveBackConfirm(manifest: Named, language: string): StateChangeConfirm {
  const after = manifest.purpose === 'language' ? ` The next Publish skips ${language} until it is promoted again.` : ''
  return {
    title: `Move ${manifest.name} back to Development?`,
    description: `It can be changed again, and it is no longer in QA testing.${after}`,
    confirmLabel: 'Move back',
  }
}

/** A refused promote or move back, as the panel shows it: the sentence, the failing games, and whether to link the language assets. */
export interface StateRefusal {
  readonly text: string
  readonly games: readonly string[]
  readonly assetsLink: boolean
}

/** The games of a `CROSS_CHECK_FAILED` (`details.games`), each read on its own; a malformed one is left out. */
function failingGames(details: unknown): { readonly appKey: string; readonly status: unknown; readonly message: unknown }[] {
  if (typeof details !== 'object' || details === null || !('games' in details) || !Array.isArray(details.games)) return []
  return (details.games as unknown[]).flatMap((game) =>
    typeof game === 'object' && game !== null && 'appKey' in game && typeof game.appKey === 'string'
      ? [{ appKey: game.appKey, status: 'status' in game ? game.status : null, message: 'message' in game ? game.message : null }]
      : [],
  )
}

function failingText(status: unknown): string {
  if (status === 'blocking') return 'short of library assets'
  if (status === 'check-failed') return "its asset check couldn't run"
  return typeof status === 'string' ? status : 'fails its asset check'
}

/**
 * Git Issue 122: why a promote or move back was refused, in plain words. The cross-check refusal lists each game that
 * fails, by its title in this manifest (its key when the manifest no longer lists it).
 */
export function stateRefusal(
  action: 'promote' | 'move-back',
  error: unknown,
  entries: readonly Pick<GameManifestEntry, 'appKey' | 'title'>[],
): StateRefusal {
  const code = error instanceof ApiError ? error.code : null
  if (action === 'promote' && code === 'CROSS_CHECK_FAILED') {
    const games = failingGames(error instanceof ApiError ? error.details : undefined).map((game) => {
      const title = entries.find((e) => e.appKey === game.appKey)?.title ?? game.appKey
      const message = typeof game.message === 'string' && game.message !== '' ? ` (${game.message})` : ''
      return `${title}: ${failingText(game.status)}${message}`
    })
    return {
      text: "Couldn't promote it to QA: these games that ship fail their asset check. Add the library assets they need, or switch them off, then try again.",
      games,
      assetsLink: true,
    }
  }
  if (action === 'promote' && code === 'NOTHING_TO_PROMOTE') {
    return { text: "Couldn't promote it to QA: no game of this manifest ships. Switch on a game that has no problems, then try again.", games: [], assetsLink: false }
  }
  return { text: `Couldn't ${action === 'promote' ? 'promote it to QA' : 'move it back'}: ${errorMessage(error)}`, games: [], assetsLink: false }
}

/** Git Issue 122 (R-32, R-55): what the next Publish does with a language manifest in this state. */
export function publishNote(state: GameManifestState, language: string): string {
  switch (state) {
    case 'production':
      return `This is ${language}'s language manifest: the next Publish ships its games that ship, with the versions pinned here, once the language is Active.`
    case 'qa':
      return `This is ${language}'s language manifest, in QA: the next Publish ships its games that ship, with the versions pinned here, once the language is Active, and makes it Production.`
    case 'development':
      return `This is ${language}'s language manifest, in Development: the next Publish skips ${language}. Promote it to QA so that the next Publish ships it once the language is Active.`
    default: {
      const exhaustive: never = state
      return exhaustive
    }
  }
}

/** Git Issue 122: why a manifest in QA offers no change (the API refuses every one, 409 `MANIFEST_IN_QA`). */
export const QA_LOCKED = "This manifest is in QA, so it can't be changed: QA keeps exactly what was promoted. Move it back to Development to change it."
