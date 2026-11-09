import type { LanguageStatus } from '../types'

/**
 * The API's language state machine (contract: CLT-122), mirrored here so the mock behaves like the server. It is a test
 * double: the UI never imports it and takes its actions from `allowedTransitions` (spec 017, FR-004, SC-003).
 */
const TRANSITIONS: Readonly<Record<LanguageStatus, readonly LanguageStatus[]>> = {
  draft: ['active', 'retired'],
  active: ['draft', 'retired'],
  retired: ['active'],
}

export function allowedTransitionsOf(status: LanguageStatus): readonly LanguageStatus[] {
  return TRANSITIONS[status]
}
