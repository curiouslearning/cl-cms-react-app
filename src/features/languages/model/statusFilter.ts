import type { Language, StateMachineConfig } from '@/shared/api'

/** The status filter: every language, or the languages in one state (a state `value` of the config). */
export type StatusFilter = 'all' | (string & {})

export const ALL: StatusFilter = 'all'

export interface FilterChip {
  readonly value: StatusFilter
  readonly label: string
  readonly count: number
}

/** The chips "All N" and one per state of the config, in its order, each with how many languages it holds. */
export function filterChips(config: StateMachineConfig, languages: readonly Language[]): FilterChip[] {
  return [
    { value: ALL, label: 'All', count: languages.length },
    ...config.states.map((s) => ({ value: s.value, label: s.label, count: languages.filter((l) => l.status === s.value).length })),
  ]
}

export function filterByStatus<T extends Pick<Language, 'status'>>(languages: readonly T[], filter: StatusFilter): T[] {
  return filter === ALL ? [...languages] : languages.filter((l) => l.status === filter)
}
