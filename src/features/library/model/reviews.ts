import type { ReviewState } from '@/shared/api'
import type { StatusTone } from '@/shared/ui/status-tones'

/** Git Issue 40: each review state in the screens' words, with its chip's tone. */
export const REVIEW_LABELS: Readonly<Record<ReviewState, string>> = {
  notReviewed: 'Not reviewed',
  aiChecked: 'AI checked',
  nativeReviewed: 'Native reviewed',
  problemFound: 'Problem found',
}

export const REVIEW_TONES: Readonly<Record<ReviewState, StatusTone>> = {
  notReviewed: 'grey',
  aiChecked: 'blue',
  nativeReviewed: 'green',
  problemFound: 'red',
}
