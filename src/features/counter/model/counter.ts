/**
 * Counter domain model. Pure, framework-agnostic logic — no React imports.
 */

export interface CounterState {
  readonly value: number
  readonly min: number
  readonly max: number
}

export type CounterAction = { readonly type: 'increment' } | { readonly type: 'decrement' } | { readonly type: 'reset' }

export interface CounterOptions {
  readonly initial?: number
  readonly min?: number
  readonly max?: number
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

export function createCounter({ initial = 0, min = 0, max = 10 }: CounterOptions = {}): CounterState {
  if (min > max) {
    throw new RangeError(`Counter min (${min}) must not exceed max (${max})`)
  }
  return { value: clamp(initial, min, max), min, max }
}

export function counterReducer(state: CounterState, action: CounterAction): CounterState {
  switch (action.type) {
    case 'increment':
      return { ...state, value: clamp(state.value + 1, state.min, state.max) }
    case 'decrement':
      return { ...state, value: clamp(state.value - 1, state.min, state.max) }
    case 'reset':
      return { ...state, value: state.min }
    default: {
      const exhaustive: never = action
      return exhaustive
    }
  }
}
