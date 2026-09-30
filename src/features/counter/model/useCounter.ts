import { useReducer } from 'react'

import { counterReducer, createCounter, type CounterOptions, type CounterState } from './counter'

export interface UseCounterResult extends CounterState {
  readonly canIncrement: boolean
  readonly canDecrement: boolean
  readonly increment: () => void
  readonly decrement: () => void
  readonly reset: () => void
}

export function useCounter(options?: CounterOptions): UseCounterResult {
  const [state, dispatch] = useReducer(counterReducer, options, createCounter)

  return {
    ...state,
    canIncrement: state.value < state.max,
    canDecrement: state.value > state.min,
    increment: () => dispatch({ type: 'increment' }),
    decrement: () => dispatch({ type: 'decrement' }),
    reset: () => dispatch({ type: 'reset' }),
  }
}
