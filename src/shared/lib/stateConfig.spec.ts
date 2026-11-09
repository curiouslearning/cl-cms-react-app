import type { StateMachineConfig } from '@/shared/api'

import { pickableValues, stateLabel, transitionOf } from './stateConfig'

const config: StateMachineConfig = {
  initial: 'a',
  states: [
    { value: 'a', label: 'Alpha', pickable: true },
    { value: 'b', label: 'Beta', pickable: false },
  ],
  transitions: [{ from: 'a', to: 'b', label: 'Go', confirm: 'Sure?' }],
}

describe('state config readers', () => {
  it('labels a state, falling back to its value', () => {
    expect(stateLabel(config, 'a')).toBe('Alpha')
    expect(stateLabel(config, 'z')).toBe('z')
  })

  it('finds a transition by its two ends only', () => {
    expect(transitionOf(config, 'a', 'b')).toEqual({ from: 'a', to: 'b', label: 'Go', confirm: 'Sure?' })
    expect(transitionOf(config, 'b', 'a')).toBeUndefined()
  })

  it('lists the pickable values', () => {
    expect(pickableValues(config)).toEqual(['a'])
  })
})
