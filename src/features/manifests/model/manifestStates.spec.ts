import { GAME_MANIFEST_STATES } from '@/shared/api'

import { stateLabel } from './manifestStates'

describe('manifest states in words (Git Issue 122)', () => {
  it('names every state with its tone', () => {
    expect(GAME_MANIFEST_STATES.map((s) => [stateLabel(s).label, stateLabel(s).tone])).toEqual([
      ['Development', 'grey'],
      ['QA', 'amber'],
      ['Production', 'green'],
    ])
  })
})
