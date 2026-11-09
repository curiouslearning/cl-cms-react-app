import { fakeFetch } from '@/test/fakeFetch'

import { LANGUAGE_STATES_PATH } from '../types'
import { httpStateMachines } from './stateMachines'
import { createTransport } from './transport'

const body = {
  initial: 'draft',
  states: [
    { value: 'draft', label: 'In setup', pickable: true },
    { value: 'retired', label: 'Retired', pickable: false },
  ],
  transitions: [
    { from: 'draft', to: 'retired', label: 'Retire', confirm: 'Sure?' },
    { from: 'retired', to: 'draft', label: 'Reopen' },
  ],
}

describe('HTTP state machines', () => {
  it('reads the config from the given path, with the confirm text only where the API sends it', async () => {
    const fake = fakeFetch({ [`GET ${LANGUAGE_STATES_PATH}`]: { json: body } })
    const api = httpStateMachines(createTransport({ baseUrl: '', fetch: fake.fetch }))
    await expect(api.get(LANGUAGE_STATES_PATH)).resolves.toEqual({
      initial: 'draft',
      states: body.states,
      transitions: [
        { from: 'draft', to: 'retired', label: 'Retire', confirm: 'Sure?' },
        { from: 'retired', to: 'draft', label: 'Reopen' },
      ],
    })
    expect(fake.only()).toMatchObject({ method: 'GET', path: LANGUAGE_STATES_PATH })
  })

  it('reports a config of the wrong shape as an unexpected answer', async () => {
    const fake = fakeFetch({ [`GET ${LANGUAGE_STATES_PATH}`]: { json: { initial: 'draft' } } })
    const api = httpStateMachines(createTransport({ baseUrl: '', fetch: fake.fetch }))
    await expect(api.get(LANGUAGE_STATES_PATH)).rejects.toThrow('unexpected answer')
  })
})
