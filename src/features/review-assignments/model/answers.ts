import type { ReviewCheck, ReviewVerdict } from '@/shared/api'

import { VERDICT_LABELS } from './assignmentWords'

/** An answer being written, not sent yet; `verdict` is `null` until one is chosen. */
export interface AnswerDraft {
  readonly verdict: ReviewVerdict | null
  readonly comment: string
  /** The item changed under it: whatever is answered now is sent, also what was answered before, as that was about the old content. */
  readonly again?: boolean
  /** Names the content the reviewer saw while writing it. */
  readonly about?: string
}

/** The drafts of an assignment by check id, those of other items included, so changing the item loses nothing. */
export type AnswerDrafts = Readonly<Record<string, AnswerDraft>>

export const storedAnswer = ({ verdict, comment }: ReviewCheck): AnswerDraft => ({ verdict, comment: comment ?? '' })

/** What the form shows for a check: what is being written, else what was answered. */
export const answerOf = (check: ReviewCheck, drafts: AnswerDrafts): AnswerDraft => drafts[check.id] ?? storedAnswer(check)

export function isChanged(check: ReviewCheck, drafts: AnswerDrafts): boolean {
  const [now, before] = [answerOf(check, drafts), storedAnswer(check)]
  return (now.again === true && now.verdict !== null) || now.verdict !== before.verdict || now.comment.trim() !== before.comment
}

/** What was written for a check and is not saved, the answer and the comment, or null: shown once it can't be sent. */
export function unsavedText(check: ReviewCheck, drafts: AnswerDrafts): string | null {
  if (!isChanged(check, drafts)) return null
  const { verdict, comment } = answerOf(check, drafts)
  return [...(verdict === null ? [] : [VERDICT_LABELS[verdict]]), ...(comment.trim() === '' ? [] : [comment.trim()])].join('. ') || null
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
