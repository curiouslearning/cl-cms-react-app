import type { RecordedType, ReviewAssignment, ReviewAssignmentItem, ReviewAssignmentItemDetail, ReviewAssignmentState, ReviewCheck, ReviewChecklist, ReviewVerdict } from '@/shared/api'
import type { StatusTone } from '@/shared/ui/status-tones'

/** Git Issue 62: a review assignment in the screens' words. */
export const STATE_LABELS: Readonly<Record<ReviewAssignmentState, string>> = { open: 'Open', overdue: 'Overdue', done: 'Done', cancelled: 'Cancelled' }

export const STATE_TONES: Readonly<Record<ReviewAssignmentState, StatusTone>> = { open: 'blue', overdue: 'red', done: 'green', cancelled: 'grey' }

export const CHECKLIST_LABELS: Readonly<Record<ReviewChecklist, string>> = { 'text-audio': 'Text and audio', audio: 'Audio only', text: 'Text only' }

export const KINDS: Readonly<Record<RecordedType, { readonly one: string; readonly many: string }>> = {
  grapheme: { one: 'letter', many: 'letters' },
  syllable: { one: 'syllable', many: 'syllables' },
  word: { one: 'word', many: 'words' },
  sentence: { one: 'sentence', many: 'sentences' },
}

export const VERDICT_LABELS: Readonly<Record<ReviewVerdict, string>> = { ok: 'Yes', problem: 'Problem', skipped: "I can't check this" }

export function progressText({ items, done, problems }: ReviewAssignment['progress']): string {
  return `${String(done)} of ${String(items)} done${problems === 0 ? '' : `, ${String(problems)} with a problem`}`
}

/** What a save says when every item has its answers; `changed` of them are still marked changed since their review. */
export function finishedText(changed: number): string {
  if (changed === 0) return 'Saved. No item is left to check.'
  return changed === 1 ? 'Saved. 1 item changed since its review.' : `Saved. ${String(changed)} items changed since their review.`
}

/** An item has work left until every check is answered. */
export const isOpen = ({ checks }: Pick<ReviewAssignmentItem, 'checks'>): boolean => checks.some((c) => c.verdict === null)

/** An item's place in the work: what is still open comes before what was found. */
export function itemText({ checks }: Pick<ReviewAssignmentItem, 'checks'>): 'To do' | 'Part done' | 'Problem' | 'Done' {
  if (isOpen({ checks })) return checks.some((c) => c.verdict !== null) ? 'Part done' : 'To do'
  return checks.some((c) => c.verdict === 'problem') ? 'Problem' : 'Done'
}

const joined = (parts: readonly string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1) ?? ''}`)

/** What a check asks, naming what is on the screen: a text goes with its meaning and its picture. */
export function questionOf({ subject, soundId }: ReviewCheck, item: Pick<ReviewAssignmentItemDetail, 'type' | 'gloss' | 'imageUrl' | 'recordings'>): string {
  if (subject === 'recording') {
    const label = item.recordings.find((r) => r.soundId === soundId)?.label ?? null
    return label === null ? 'Is the recording right?' : `Is the recording of ${label} right?`
  }
  const shown = [`the ${KINDS[item.type].one}`, ...(item.gloss === null ? [] : ['its meaning']), ...(item.imageUrl === null ? [] : ['its picture'])]
  return `${shown.length === 1 ? 'Is' : 'Are'} ${joined(shown)} right?`
}

/** The next item with an open check after `current`, from the start again at the end; `null` when none is left. */
export function nextOpenItem(items: readonly ReviewAssignmentItem[], current: string | null): ReviewAssignmentItem | null {
  const at = items.findIndex((i) => i.assetId === current)
  return [...items.slice(at + 1), ...items.slice(0, at + 1)].find((i) => i.assetId !== current && isOpen(i)) ?? null
}
