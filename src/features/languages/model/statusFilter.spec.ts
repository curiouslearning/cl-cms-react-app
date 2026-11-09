import type { StateMachineConfig } from '@/shared/api'
import { aLanguage } from '@/test/languages'

import { ALL, filterByStatus, filterChips } from './statusFilter'

const config: StateMachineConfig = {
  initial: 'draft',
  states: [
    { value: 'draft', label: 'In setup', pickable: true },
    { value: 'active', label: 'Active', pickable: true },
    { value: 'retired', label: 'Retired', pickable: false },
  ],
  transitions: [],
}
const languages = [
  aLanguage('a', { status: 'active' }),
  aLanguage('b', { status: 'active' }),
  aLanguage('c', { status: 'draft' }),
  aLanguage('d', { status: 'retired' }),
]

describe('status filter', () => {
  it('has All and one chip per configured state, in the config order, with counts', () => {
    expect(filterChips(config, languages).map((c) => `${c.label} ${String(c.count)}`)).toEqual(['All 4', 'In setup 1', 'Active 2', 'Retired 1'])
  })

  it('counts zero for a state without languages and follows the config\'s labels', () => {
    const renamed = { ...config, states: [{ value: 'draft', label: 'Setting up', pickable: true }] }
    expect(filterChips(renamed, [])).toEqual([
      { value: ALL, label: 'All', count: 0 },
      { value: 'draft', label: 'Setting up', count: 0 },
    ])
  })

  it('keeps every language for All and only the matching ones for a state', () => {
    expect(filterByStatus(languages, ALL).map((l) => l.code)).toEqual(['a', 'b', 'c', 'd'])
    expect(filterByStatus(languages, 'active').map((l) => l.code)).toEqual(['a', 'b'])
    expect(filterByStatus(languages, 'retired').map((l) => l.code)).toEqual(['d'])
  })
})
