import type { StateMachineConfig, TransitionConfig } from '@/shared/api'

/**
 * Readers for a state machine's served config (`GET /api/<model>/_states`). The UI shows what the config says and never
 * keeps its own labels or transition rules (CLT-122, Addendum A2).
 */

/** The state's label; the raw value when the config does not list it (so the UI still shows something true). */
export function stateLabel(config: StateMachineConfig, value: string): string {
  return config.states.find((s) => s.value === value)?.label ?? value
}

/** The transition from `from` to `to`, if the config lists it. */
export function transitionOf(config: StateMachineConfig, from: string, to: string): TransitionConfig | undefined {
  return config.transitions.find((t) => t.from === from && t.to === to)
}

/** The values of the states that pickers offer. */
export function pickableValues(config: StateMachineConfig): string[] {
  return config.states.filter((s) => s.pickable).map((s) => s.value)
}
