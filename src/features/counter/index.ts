// Public API of the counter feature. Other features/app code must import only from here.
export { Counter, type CounterProps } from './components/Counter'
export { useCounter, type UseCounterResult } from './model/useCounter'
export type { CounterOptions, CounterState } from './model/counter'
