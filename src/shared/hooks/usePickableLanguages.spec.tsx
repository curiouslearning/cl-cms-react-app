import { render, screen } from '@testing-library/react'

import { ApiProvider, useApi } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'


import { useAsync } from './useAsync'
import { loadPickableLanguages } from './usePickableLanguages'

function View() {
  const api = useApi()
  const result = useAsync(() => loadPickableLanguages(api), [api])
  return <p>{result.status === 'ready' ? result.data.map((l) => l.code).join(',') : result.status}</p>
}

describe('loadPickableLanguages', () => {
  it('lists the languages in the states the config marks pickable, asking with exactly those statuses', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const list = jest.spyOn(api.languages, 'list')
    render(
      <ApiProvider api={api}>
        <View />
      </ApiProvider>,
    )
    expect(await screen.findByText('en,haitian-creole,hi,sw,zu')).toBeInTheDocument()
    expect(list).toHaveBeenCalledWith({ status: ['draft', 'active'] })
  })

  it('follows the config, not a fixed list: a state that stops being pickable disappears', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    jest.spyOn(api.stateMachines, 'get').mockResolvedValue({
      initial: 'draft',
      states: [
        { value: 'draft', label: 'In setup', pickable: false },
        { value: 'active', label: 'Active', pickable: true },
        { value: 'retired', label: 'Retired', pickable: true },
      ],
      transitions: [],
    })
    render(
      <ApiProvider api={api}>
        <View />
      </ApiProvider>,
    )
    expect(await screen.findByText('bn,en,haitian-creole,hi,sw')).toBeInTheDocument()
  })

  it('shows the error when the config cannot be loaded', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    controls.failNext('Boom')
    render(
      <ApiProvider api={api}>
        <View />
      </ApiProvider>,
    )
    expect(await screen.findByText('error')).toBeInTheDocument()
  })
})
