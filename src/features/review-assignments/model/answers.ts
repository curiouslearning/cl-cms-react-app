import type { ReviewCheck, ReviewVerdict } from '@/shared/api'

/** An answer being written, not sent yet; `verdict` is `null` until one is chosen. */
export interface AnswerDraft {
  readonly verdict: ReviewVerdict | null
  readonly comment: string
}

/** The drafts of an assignment by check id, those of other items included, so changing the item loses nothing. */
export type AnswerDrafts = Readonly<Record<string, AnswerDraft>>

export const storedAnswer = ({ verdict, comment }: ReviewCheck): AnswerDraft => ({ verdict, comment: comment ?? '' })

/** What the form shows for a check: what is being written, else what was answered. */
export const answerOf = (check: ReviewCheck, drafts: AnswerDrafts): AnswerDraft => drafts[check.id] ?? storedAnswer(check)

export function isChanged(check: ReviewCheck, drafts: AnswerDrafts): boolean {
  const [now, before] = [answerOf(check, drafts), storedAnswer(check)]
  return now.verdict !== before.verdict || now.comment.trim() !== before.comment
}

/** Why an answer cannot be sent as it is, or null. */
export function answerProblem({ verdict, comment }: AnswerDraft): string | null {
  if (verdict === null) return 'Choose an answer'
  if (verdict === 'ok' || comment.trim() !== '') return null
  return verdict === 'problem' ? 'Say what the problem is' : "Say why you can't check it"
}

/**
 * The answers a check still takes. One that set a review state is not skipped any more, and a deleted item or a recording
 * that is gone (`present` false) can only be skipped, which leaves nothing for one that was answered.
 */
export function verdictsFor({ verdict }: ReviewCheck, present: boolean): readonly ReviewVerdict[] {
  const settled = verdict === 'ok' || verdict === 'problem'
  return [...(present ? (['ok', 'problem'] as const) : []), ...(settled ? [] : (['skipped'] as const))]
}
