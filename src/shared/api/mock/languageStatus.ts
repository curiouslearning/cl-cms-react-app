import type { LanguageStatus, StateMachineConfig } from '../types'

const RETIRE_CONFIRM =
  'A language with content is retired, not deleted: its assets stay in the language library and it disappears from pickers and new manifests.'

/**
 * The API's language state machine and the config it serves at `GET /api/languages/_states` (contract: CLT-122 and
 * Addendum A), mirrored here so the mock behaves like the server. It is a test double: the UI never imports it; it reads
 * the served config and each language's `allowedTransitions` (spec 017, FR-004, FR-017, SC-003).
 */
export const LANGUAGE_STATE_CONFIG: StateMachineConfig = {
  initial: 'draft',
  states: [
    { value: 'draft', label: 'In setup', pickable: true },
    { value: 'active', label: 'Active', pickable: true },
    { value: 'retired', label: 'Retired', pickable: false },
  ],
  transitions: [
    { from: 'draft', to: 'active', label: 'Activate' },
    { from: 'active', to: 'draft', label: 'Move to setup' },
    { from: 'draft', to: 'retired', label: 'Retire', confirm: RETIRE_CONFIRM },
    { from: 'active', to: 'retired', label: 'Retire', confirm: RETIRE_CONFIRM },
    { from: 'retired', to: 'active', label: 'Reactivate' },
  ],
}

export function allowedTransitionsOf(status: LanguageStatus): LanguageStatus[] {
  return LANGUAGE_STATE_CONFIG.transitions
    .filter((t) => t.from === status)
    .flatMap((t) => LANGUAGE_STATUS_VALUES.filter((v) => v === t.to))
}

const LANGUAGE_STATUS_VALUES: readonly LanguageStatus[] = ['draft', 'active', 'retired']
